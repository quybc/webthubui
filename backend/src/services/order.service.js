const { sequelize, SystemSetting } = require("../models");
const orderRepository = require("../repositories/order.repository");
const productRepository = require("../repositories/product.repository");
const userRepository = require("../repositories/user.repository");
const discountService = require("./discount.service");
const AppError = require("../utils/appError");
const { ROLES, PERMISSIONS } = require("../utils/constants");
const { resolvePrice } = require("./product.service");

const hasPermission = (requester, permission) =>
  requester?.isSuperAdmin ||
  requester?.role === ROLES.ADMIN ||
  (Array.isArray(requester?.permissions) && requester.permissions.includes(permission));

const isAdminRequester = (requester) =>
  Boolean(requester?.isSuperAdmin || requester?.role === ROLES.ADMIN);

const QR_PAYMENT_TTL_MS = 5 * 60 * 1000;

const restoreOrderItemsStock = async (orderItems, transaction) => {
  const { Product, ProductVariant } = require("../models");
  for (const item of orderItems || []) {
    const qty = Number(item?.quantity || 0);
    if (!qty || !item?.product_id) continue;
    await Product.increment("stock", {
      by: qty,
      where: { id: item.product_id },
      transaction,
    });
    if (item.product_variant_id) {
      await ProductVariant.increment("stock", {
        by: qty,
        where: { id: item.product_variant_id },
        transaction,
      });
    }
  }
};

const cancelExpiredBankOrderById = async (orderId) => {
  const { Order, OrderItem } = require("../models");
  return sequelize.transaction(async (t) => {
    const order = await Order.findByPk(orderId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (
      !order ||
      order.deleted_at ||
      order.payment_method !== "BANK" ||
      order.payment_status === "paid" ||
      order.status !== "pending" ||
      !order.payment_expires_at ||
      new Date(order.payment_expires_at).getTime() > Date.now()
    ) {
      return order;
    }

    const items = await OrderItem.findAll({ where: { order_id: order.id }, transaction: t });
    await restoreOrderItemsStock(items, t);
    await order.update({ status: "cancelled" }, { transaction: t });
    return order;
  });
};

const cancelExpiredBankOrders = async () => {
  const { Op } = require("sequelize");
  const { Order } = require("../models");
  const expiredOrders = await Order.findAll({
    where: {
      deleted_at: null,
      payment_method: "BANK",
      payment_status: { [Op.ne]: "paid" },
      status: "pending",
      payment_expires_at: { [Op.lte]: new Date() },
    },
    attributes: ["id"],
  });

  for (const row of expiredOrders) {
    await cancelExpiredBankOrderById(row.id);
  }
};

const calculateShippingFee = async (subtotal, shippingAddress) => {
  try {
    const settings = await SystemSetting.findAll({
      where: {
        key: [
          "shipping_rule_type",
          "shipping_fee_flat",
          "shipping_fee_inner",
          "shipping_fee_outer",
          "shipping_free_enabled",
          "shipping_free_threshold",
        ],
      },
    });

    const config = {};
    for (const s of settings) {
      config[s.key] = s.value;
    }

    const ruleType = config.shipping_rule_type || "tiered";
    const flatFee = Number(config.shipping_fee_flat || 30000);
    const innerFee = Number(config.shipping_fee_inner || 20000);
    const outerFee = Number(config.shipping_fee_outer || 35000);
    const freeEnabled = config.shipping_free_enabled === "true";
    const freeThreshold = Number(config.shipping_free_threshold || 500000);

    if (freeEnabled && subtotal >= freeThreshold) {
      return 0;
    }

    if (ruleType === "flat") {
      return flatFee;
    }

    const addrNormalized = String(shippingAddress || "").toLowerCase();
    const isInnerProvince =
      addrNormalized.includes("hồ chí minh") ||
      addrNormalized.includes("ho chi minh") ||
      addrNormalized.includes("hcm") ||
      addrNormalized.includes("sài gòn") ||
      addrNormalized.includes("sai gon");

    if (isInnerProvince) {
      return innerFee;
    }

    return outerFee;
  } catch (err) {
    console.error("[SHIPPING] Error calculating shipping fee, falling back to 30000:", err);
    return 30000;
  }
};

const getCart = async (userId) => {
  await orderRepository.getOrCreateCart(userId);
  const cart = await orderRepository.getCartByUserId(userId);

  return {
    id: cart.id,
    user_id: cart.user_id,
    items: (cart.CartItems || []).map((i) => ({
      id: i.id,
      product_id: i.product_id,
      product_variant_id: i.product_variant_id || null,
      quantity: i.quantity,
      product: i.Product
        ? {
            id: i.Product.id,
            name: i.Product.name,
            stock: i.Product.stock,
            price_retail: i.Product.price_retail,
            price_wholesale: i.Product.price_wholesale,
          }
        : null,
    })),
  };
};

const addToCart = async (userId, payload) => {
  const product_id = Number(payload?.product_id);
  const product_variant_id = payload?.product_variant_id ? Number(payload.product_variant_id) : null;
  const quantity = Number(payload?.quantity || 1);
  if (!product_id || quantity <= 0) throw new AppError("Invalid product_id or quantity", 400);

  const product = await productRepository.findById(product_id);
  if (!product || !product.is_active) throw new AppError("Product not found", 404);
  if (product_variant_id) {
    const { ProductVariant } = require("../models");
    const variant = await ProductVariant.findOne({ where: { id: product_variant_id, product_id } });
    if (!variant || !variant.is_active) throw new AppError("Product variant not found", 404);
  }

  await sequelize.transaction(async (t) => {
    const cart = await orderRepository.getOrCreateCart(userId, { transaction: t });
    await orderRepository.upsertCartItem(cart.id, product_id, quantity, t, product_variant_id);
  });

  return getCart(userId);
};

const updateCartItem = async (userId, payload) => {
  const product_id = Number(payload?.product_id);
  const product_variant_id = payload?.product_variant_id ? Number(payload.product_variant_id) : null;
  const quantity = Number(payload?.quantity);
  if (!product_id || !Number.isFinite(quantity) || quantity <= 0) {
    throw new AppError("Invalid product_id or quantity", 400);
  }

  await sequelize.transaction(async (t) => {
    const cart = await orderRepository.getOrCreateCart(userId, { transaction: t });
    const updated = await orderRepository.updateCartItemQuantity(cart.id, product_id, quantity, t, product_variant_id);
    if (!updated) throw new AppError("Cart item not found", 404);
  });

  return getCart(userId);
};

const removeCartItem = async (userId, payload) => {
  const product_id = Number(payload?.product_id);
  const product_variant_id = payload?.product_variant_id ? Number(payload.product_variant_id) : null;
  if (!product_id) throw new AppError("Invalid product_id", 400);

  await sequelize.transaction(async (t) => {
    const cart = await orderRepository.getOrCreateCart(userId, { transaction: t });
    const removed = await orderRepository.removeCartItem(cart.id, product_id, t, product_variant_id);
    if (!removed) throw new AppError("Cart item not found", 404);
  });

  return getCart(userId);
};

const normalizeItems = (items) => {
  if (!Array.isArray(items) || !items.length) return [];
  return items
    .map((it) => ({
      product_id: Number(it.product_id),
      product_variant_id: it.product_variant_id ? Number(it.product_variant_id) : null,
      quantity: Number(it.quantity),
    }))
    .filter((it) => it.product_id && it.quantity > 0);
};

const formatPrefixedCode = (prefix, raw) => {
  const value = String(raw || "").trim();
  if (!value) return "";
  return /^\d+$/.test(value) ? `${prefix}${value.padStart(6, "0")}` : value;
};

const estimateCustomerCode = (order) =>
  formatPrefixedCode(
    "KH",
    order?.User?.id ||
      order?.user_id ||
      order?.User?.Profile?.user_id ||
      order?.User?.Profile?.phone ||
      "",
  );

const createOrder = async (requester, payload) => {
  const userId = requester.id;
  const shipping_address = payload?.shipping_address || null;
  const useCart = Boolean(payload?.use_cart);
  const bodyItems = normalizeItems(payload?.items);

  if (!useCart && bodyItems.length === 0) {
    throw new AppError("items are required", 400);
  }

  const createdOrder = await sequelize.transaction(async (t) => {
    let items = bodyItems;
    let cartId = null;

    if (useCart) {
      const cart = await orderRepository.getOrCreateCart(userId, { transaction: t, lock: t.LOCK.UPDATE });
      cartId = cart.id;
      const cartWithItems = await orderRepository.getCartByUserId(userId, {
        transaction: t,
      });
      const cartItems = cartWithItems?.CartItems || [];
      items = cartItems.map((i) => ({ product_id: i.product_id, product_variant_id: i.product_variant_id || null, quantity: i.quantity }));
      if (!items.length) throw new AppError("Cart is empty", 400);
    }

    const productIds = [...new Set(items.map((i) => i.product_id))];
    const products = await orderRepository.findProductsForUpdate(productIds, t);
    const map = new Map(products.map((p) => [p.id, p]));
    const { ProductVariant } = require("../models");
    const variantIds = [...new Set(items.map((i) => i.product_variant_id).filter(Boolean))];
    const variants = variantIds.length
      ? await ProductVariant.findAll({ where: { id: variantIds }, transaction: t, lock: t.LOCK.UPDATE })
      : [];
    const variantMap = new Map(variants.map((v) => [v.id, v]));

    let total = 0;
    const orderItemsPayload = [];

    for (const item of items) {
      const product = map.get(item.product_id);
      if (!product || !product.is_active) throw new AppError("Product not found", 404);
      const variant = item.product_variant_id ? variantMap.get(item.product_variant_id) : null;
      if (item.product_variant_id && (!variant || variant.product_id !== product.id || !variant.is_active)) {
        throw new AppError("Product variant not found", 404);
      }
      const availableStock = variant ? Number(variant.stock || 0) : Number(product.stock || 0);
      if (availableStock < item.quantity) throw new AppError("Insufficient stock", 409);

      const price_unit = variant ? Number(variant.retail_price || 0) : resolvePrice(product, requester);
      const subtotal = Number(price_unit) * item.quantity;
      total += subtotal;

      orderItemsPayload.push({
        product_id: product.id,
        product_variant_id: variant?.id || null,
        sku_snapshot: variant?.sku || product.sku || null,
        variant_snapshot: variant ? variant.option_values : null,
        quantity: item.quantity,
        price_unit,
        subtotal,
      });

      if (variant) {
        await variant.update({ stock: availableStock - item.quantity }, { transaction: t });
      }
      await orderRepository.updateProductStock(product.id, Math.max(0, Number(product.stock || 0) - item.quantity), t);
    }

    // Xử lý giảm giá
    let discount_amount = 0;
    let discount_id = null;

    if (payload?.discount_code) {
      const discount = await discountService.validateDiscount(payload.discount_code, total, requester, orderItemsPayload);
      discount_id = discount.id;

      if (discount.discount_type === "percentage") {
        discount_amount = (total * Number(discount.discount_value)) / 100;
        if (discount.max_discount_amount && discount_amount > discount.max_discount_amount) {
          discount_amount = Number(discount.max_discount_amount);
        }
      } else {
        discount_amount = Number(discount.discount_value);
      }

      discount_amount = Math.min(discount_amount, total);
      // Tăng lượt sử dụng
      await discount.increment("usage_count", { by: 1, transaction: t });
    }

    const shipping_fee = await calculateShippingFee(total, shipping_address);
    const final_total = total - discount_amount + shipping_fee;
    const rawMethod = String(payload?.payment_method || "COD").trim().toUpperCase();
    const payment_method = rawMethod === "BANK" ? "BANK" : "COD";
    const payment_expires_at =
      payment_method === "BANK" ? new Date(Date.now() + QR_PAYMENT_TTL_MS) : null;

    const order = await orderRepository.createOrder(
      {
        user_id: userId,
        status: "pending",
        sub_total: total.toFixed(2),
        discount_amount: discount_amount.toFixed(2),
        discount_id: discount_id,
        shipping_fee: shipping_fee.toFixed(2),
        total_amount: final_total.toFixed(2),
        shipping_address,
        payment_method,
        payment_status: "unpaid",
        payment_expires_at,
      },
      t
    );

    const rows = orderItemsPayload.map((it) => ({ ...it, order_id: order.id }));
    await orderRepository.createOrderItems(rows, t);

    if (useCart && cartId) {
      await orderRepository.clearCart(cartId, t);
    }

    return order;
  });

  const order = await orderRepository.findOrderById(createdOrder.id);
  
  // Gửi thông báo đơn hàng thành công qua Zalo ZNS (chạy ngầm)
  const zaloService = require("./zalo.service");
  zaloService.sendOrderNotification(order).catch((err) => {
    console.error("[ZALO] Failed to send order success notification:", err);
  });
  
  // Tính lại hạng VIP cho người dùng (chạy ngầm)
  const loyaltyService = require("./loyalty.service");
  loyaltyService.recalculateUserLevel(userId).catch(() => {});
  const customerMasterService = require("./customerMaster.service");
  customerMasterService.syncFromWebUserId(userId).catch(() => {});

  return order;
};

const listOrders = async (requester) => {
  await cancelExpiredBankOrders();
  if (requester.role === ROLES.ADMIN || hasPermission(requester, PERMISSIONS.ORDERS_VIEW)) {
    return orderRepository.listOrdersForAdmin();
  }
  return orderRepository.listOrdersForUser(requester.id);
};

const getOrder = async (id, requester) => {
  await cancelExpiredBankOrderById(id);
  const order = await orderRepository.findOrderById(id);
  if (!order || order.deleted_at) throw new AppError("Order not found", 404);

  if (requester.role !== ROLES.ADMIN && !hasPermission(requester, PERMISSIONS.ORDERS_VIEW) && order.user_id !== requester.id) {
    throw new AppError("Forbidden", 403);
  }

  return order;
};

const deleteOrderByAdmin = async (orderId, reason, requester) => {
  if (!isAdminRequester(requester)) {
    throw new AppError("Chỉ tài khoản Admin mới có quyền xóa đơn hàng", 403);
  }
  const trimmedReason = String(reason || "").trim();
  if (!trimmedReason) {
    throw new AppError("Vui lòng nhập lý do xóa đơn hàng", 400);
  }

  const { Order, OrderItem } = require("../models");
  const deletedOrder = await sequelize.transaction(async (t) => {
    const order = await Order.findByPk(orderId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!order || order.deleted_at) {
      throw new AppError("Không tìm thấy đơn hàng", 404);
    }

    if (["pending", "confirmed", "shipping"].includes(order.status)) {
      const items = await OrderItem.findAll({ where: { order_id: order.id }, transaction: t });
      await restoreOrderItemsStock(items, t);
    }

    const deletedByName =
      requester.full_name || requester.email || requester.phone || `Admin #${requester.id}`;

    await order.update(
      {
        deleted_at: new Date(),
        deleted_by: requester.id || null,
        deleted_by_name: deletedByName,
        delete_reason: trimmedReason,
      },
      { transaction: t }
    );
    return order;
  });

  return {
    id: deletedOrder.id,
    deleted_at: deletedOrder.deleted_at,
    deleted_by_name: deletedOrder.deleted_by_name,
    delete_reason: deletedOrder.delete_reason,
  };
};

const listDeletedOrders = async (requester) => {
  if (!isAdminRequester(requester)) {
    throw new AppError("Chỉ tài khoản Admin mới có quyền xem lịch sử xóa đơn hàng", 403);
  }
  return orderRepository.listDeletedOrders();
};

const updateOrderStatus = async (orderId, status, requester) => {
  if (!hasPermission(requester, PERMISSIONS.ORDERS_MANAGE)) throw new AppError("Forbidden", 403);
  
  const order = await orderRepository.findOrderById(orderId);
  if (!order) throw new AppError("Order not found", 404);

  const validStatuses = ["pending", "confirmed", "shipping", "completed", "cancelled"];
  if (!validStatuses.includes(status)) throw new AppError("Invalid status", 400);

  await orderRepository.updateOrderStatus(orderId, status);

  // Tính lại hạng VIP cho người dùng (chạy ngầm)
  const loyaltyService = require("./loyalty.service");
  const customerMasterService = require("./customerMaster.service");
  const zaloService = require("./zalo.service");
  let loyaltySnapshot = null;
  try {
    loyaltySnapshot = await loyaltyService.recalculateUserLevel(order.user_id);
  } catch (_err) {}
  customerMasterService.syncFromWebUserId(order.user_id).catch(() => {});

  if (status === "completed" && order.status !== "completed") {
    const updatedOrder = await orderRepository.findOrderById(orderId);
    const loyaltyCfg = await loyaltyService.getLoyaltyConfig();
    const orderPrice = Number(updatedOrder?.total_amount || 0);
    const earnedPoint = Math.floor(orderPrice / loyaltyCfg.vndPerPoint) * loyaltyCfg.pointsPerUnit;
    const totalPoint = loyaltySnapshot
      ? loyaltySnapshot.points
      : Number(updatedOrder?.User?.Profile?.points || 0);

    zaloService.sendDeliveryCompletedMessage({
      source: "WEB",
      source_event_key: `WEB:${orderId}:delivery_completed_points`,
      order_code: formatPrefixedCode("DH", orderId),
      phone: updatedOrder?.User?.Profile?.phone,
      customer_name: updatedOrder?.User?.Profile?.full_name || "Quý khách",
      customer_code: estimateCustomerCode(updatedOrder),
      order_date: new Date(updatedOrder?.updatedAt || updatedOrder?.createdAt || Date.now()).toLocaleDateString("vi-VN"),
      price: orderPrice,
      point: earnedPoint,
      total_point: totalPoint,
      note: "Cảm ơn quý khách!",
    }).catch((err) => {
      console.error("[ZALO] Failed to send delivery completed notification:", err);
    });
  }

  return { id: orderId, status, loyalty: loyaltySnapshot };
};

const cancelMyOrder = async (orderId, requester) => {
  const order = await orderRepository.findOrderById(orderId);
  if (!order) throw new AppError("Không tìm thấy đơn hàng", 404);
  if (order.user_id !== requester.id) throw new AppError("Forbidden", 403);
  if (order.status !== "pending") {
    throw new AppError(
      "Đơn hàng đã được xác nhận, không thể tự hủy. Quý khách vui lòng liên hệ nhân viên để được hỗ trợ.",
      400,
    );
  }
  await orderRepository.updateOrderStatus(orderId, "cancelled");
  return { id: Number(orderId), status: "cancelled" };
};

const getDashboardStats = async () => {
  await cancelExpiredBankOrders();
  const { Op } = require("sequelize");
  const { Order, OrderItem, Product, Category, Brand, Discount, User, Role } = require("../models");

  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [
    allOrders,
    userStats,
    newUsersThisMonth,
    recentOrdersRaw,
    lowStockProductsRaw,
    productStats,
    totalCategories,
    totalBrands,
    activePromotions,
    validOrderItems,
  ] = await Promise.all([
    Order.findAll({
      where: orderRepository.ADMIN_VISIBLE_ORDER_WHERE,
      attributes: ["id", "status", "total_amount", "createdAt"],
    }),
    userRepository.getUserStats(),
    User.count({
      where: { createdAt: { [Op.gte]: monthStart } },
      include: [
        {
          model: Role,
          where: { name: { [Op.in]: [ROLES.RETAIL_CUSTOMER, ROLES.WHOLESALE_CUSTOMER] } },
          required: true,
        },
      ],
    }),
    orderRepository.getRecentOrders(6),
    Product.findAll({
      where: { stock: { [Op.lte]: 15 } },
      attributes: ["id", "name", "stock", "is_active"],
      order: [["stock", "ASC"]],
      limit: 6,
    }),
    productRepository.getProductStats(),
    Category.count(),
    Brand.count(),
    Discount.count({
      where: {
        is_active: true,
        status: "active",
        end_date: { [Op.gte]: now },
      },
    }),
    OrderItem.findAll({
      attributes: ["product_id", "quantity", "subtotal"],
      include: [
        {
          model: Order,
          attributes: [],
          where: { ...orderRepository.ADMIN_VISIBLE_ORDER_WHERE, status: { [Op.ne]: "cancelled" } },
          required: true,
        },
        {
          model: Product,
          attributes: ["id", "name", "price_retail", "stock"],
          required: false,
        },
      ],
    }),
  ]);

  const orderStatusCounts = {
    pending: 0,
    confirmed: 0,
    shipping: 0,
    completed: 0,
    cancelled: 0,
  };

  let totalRevenue = 0;
  let monthRevenue = 0;
  let weekRevenue = 0;
  let todayRevenue = 0;
  let todayOrders = 0;

  for (const o of allOrders) {
    const st = o.status;
    if (Object.prototype.hasOwnProperty.call(orderStatusCounts, st)) {
      orderStatusCounts[st] += 1;
    }
    const amt = Number(o.total_amount || 0);
    const created = new Date(o.createdAt);

    if (st === "completed") {
      totalRevenue += amt;
    }
    if (created >= monthStart && st !== "cancelled") {
      monthRevenue += amt;
    }
    if (created >= sevenDaysAgo && st !== "cancelled") {
      weekRevenue += amt;
    }
    if (created >= today) {
      todayOrders += 1;
      if (st !== "cancelled") {
        todayRevenue += amt;
      }
    }
  }

  // Doanh thu 7 ngày gần nhất
  const dailyRevenue = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);

    const nextDay = new Date(d);
    nextDay.setDate(nextDay.getDate() + 1);

    const dayOrders = allOrders.filter(
      (o) => new Date(o.createdAt) >= d && new Date(o.createdAt) < nextDay && o.status !== "cancelled"
    );
    const revenue = dayOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
    const dayIndex = d.getDay();
    const dayLabel = dayIndex === 0 ? "CN" : `T${dayIndex + 1}`;
    const shortDate = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;

    dailyRevenue.push({
      date: d.toISOString().split("T")[0],
      shortDate,
      dayLabel: `${dayLabel} (${shortDate})`,
      revenue,
      ordersCount: dayOrders.length,
    });
  }

  // Top 5 sản phẩm bán chạy (tính từ đơn không hủy)
  const productSalesMap = new Map();
  for (const item of validOrderItems) {
    const pid = item.product_id;
    if (!pid) continue;
    const prev = productSalesMap.get(pid) || {
      id: pid,
      name: item.Product?.name || `Sản phẩm #${pid}`,
      sold: 0,
      revenue: 0,
      stock: item.Product?.stock ?? 0,
    };
    prev.sold += Number(item.quantity || 0);
    prev.revenue += Number(item.subtotal || 0);
    productSalesMap.set(pid, prev);
  }
  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.sold - a.sold || b.revenue - a.revenue)
    .slice(0, 5);

  const STATUS_TEXT = {
    pending: "Chờ xác nhận",
    confirmed: "Đã xác nhận",
    shipping: "Đang giao",
    completed: "Hoàn thành",
    cancelled: "Đã hủy",
  };

  const recentOrders = recentOrdersRaw.map((o) => {
    const items = o.OrderItems || [];
    const productsSummary = items
      .map((it) => `${it.Product?.name || "Sản phẩm"} (x${it.quantity})`)
      .join(", ");
    const addrParts = String(o.shipping_address || "").split(" - ");
    const customerName =
      o.User?.Profile?.full_name || (addrParts[0] || "").trim() || o.User?.email || "Khách hàng";

    return {
      id: o.id,
      code: formatPrefixedCode("DH", o.id),
      customer: customerName,
      product: productsSummary || "Không có chi tiết",
      amount: Number(o.total_amount || 0),
      status: STATUS_TEXT[o.status] || o.status,
      rawStatus: o.status,
      createdAt: o.createdAt,
    };
  });

  const lowStockProducts = lowStockProductsRaw.map((p) => ({
    id: p.id,
    name: p.name,
    stock: Number(p.stock || 0),
  }));

  return {
    totalRevenue,
    monthRevenue,
    weekRevenue,
    todayRevenue,
    totalOrders: allOrders.length,
    todayOrders,
    pendingOrders: orderStatusCounts.pending,
    orderStatusCounts,
    totalUsers: userStats.totalUsers,
    newUsersThisMonth,
    pendingWholesaleApplications: userStats.pendingWholesaleApplications,
    productSummary: productStats,
    totalCategories,
    totalBrands,
    activePromotions,
    topProducts,
    dailyRevenue,
    recentOrders,
    lowStockProducts,
    totalLowStockProductsCount: productStats.lowStock + productStats.outOfStock,
  };
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  createOrder,
  listOrders,
  getOrder,
  updateOrderStatus,
  cancelMyOrder,
  deleteOrderByAdmin,
  listDeletedOrders,
  cancelExpiredBankOrderById,
  cancelExpiredBankOrders,
  getDashboardStats,
};
