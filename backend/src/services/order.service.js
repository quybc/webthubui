const { sequelize } = require("../models");
const orderRepository = require("../repositories/order.repository");
const productRepository = require("../repositories/product.repository");
const userRepository = require("../repositories/user.repository");
const discountService = require("./discount.service");
const AppError = require("../utils/appError");
const { ROLES } = require("../utils/constants");
const { resolvePrice } = require("./product.service");

const getCart = async (userId) => {
  await orderRepository.getOrCreateCart(userId);
  const cart = await orderRepository.getCartByUserId(userId);

  return {
    id: cart.id,
    user_id: cart.user_id,
    items: (cart.CartItems || []).map((i) => ({
      id: i.id,
      product_id: i.product_id,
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
  const quantity = Number(payload?.quantity || 1);
  if (!product_id || quantity <= 0) throw new AppError("Invalid product_id or quantity", 400);

  const product = await productRepository.findById(product_id);
  if (!product || !product.is_active) throw new AppError("Product not found", 404);

  await sequelize.transaction(async (t) => {
    const cart = await orderRepository.getOrCreateCart(userId, { transaction: t });
    await orderRepository.upsertCartItem(cart.id, product_id, quantity, t);
  });

  return getCart(userId);
};

const updateCartItem = async (userId, payload) => {
  const product_id = Number(payload?.product_id);
  const quantity = Number(payload?.quantity);
  if (!product_id || !Number.isFinite(quantity) || quantity <= 0) {
    throw new AppError("Invalid product_id or quantity", 400);
  }

  await sequelize.transaction(async (t) => {
    const cart = await orderRepository.getOrCreateCart(userId, { transaction: t });
    const updated = await orderRepository.updateCartItemQuantity(cart.id, product_id, quantity, t);
    if (!updated) throw new AppError("Cart item not found", 404);
  });

  return getCart(userId);
};

const removeCartItem = async (userId, payload) => {
  const product_id = Number(payload?.product_id);
  if (!product_id) throw new AppError("Invalid product_id", 400);

  await sequelize.transaction(async (t) => {
    const cart = await orderRepository.getOrCreateCart(userId, { transaction: t });
    const removed = await orderRepository.removeCartItem(cart.id, product_id, t);
    if (!removed) throw new AppError("Cart item not found", 404);
  });

  return getCart(userId);
};

const normalizeItems = (items) => {
  if (!Array.isArray(items) || !items.length) return [];
  return items
    .map((it) => ({
      product_id: Number(it.product_id),
      quantity: Number(it.quantity),
    }))
    .filter((it) => it.product_id && it.quantity > 0);
};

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
      items = cartItems.map((i) => ({ product_id: i.product_id, quantity: i.quantity }));
      if (!items.length) throw new AppError("Cart is empty", 400);
    }

    const productIds = [...new Set(items.map((i) => i.product_id))];
    const products = await orderRepository.findProductsForUpdate(productIds, t);
    const map = new Map(products.map((p) => [p.id, p]));

    let total = 0;
    const orderItemsPayload = [];

    for (const item of items) {
      const product = map.get(item.product_id);
      if (!product || !product.is_active) throw new AppError("Product not found", 404);
      if (product.stock < item.quantity) throw new AppError("Insufficient stock", 409);

      const price_unit = resolvePrice(product, requester);
      const subtotal = Number(price_unit) * item.quantity;
      total += subtotal;

      orderItemsPayload.push({
        product_id: product.id,
        quantity: item.quantity,
        price_unit,
        subtotal,
      });

      await orderRepository.updateProductStock(product.id, product.stock - item.quantity, t);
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

    const final_total = total - discount_amount;

    const order = await orderRepository.createOrder(
      {
        user_id: userId,
        status: "pending",
        sub_total: total.toFixed(2),
        discount_amount: discount_amount.toFixed(2),
        discount_id: discount_id,
        total_amount: final_total.toFixed(2),
        shipping_address,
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
  if (requester.role === ROLES.ADMIN) {
    return orderRepository.listOrdersForAdmin();
  }
  return orderRepository.listOrdersForUser(requester.id);
};

const getOrder = async (id, requester) => {
  const order = await orderRepository.findOrderById(id);
  if (!order) throw new AppError("Order not found", 404);

  if (requester.role !== ROLES.ADMIN && order.user_id !== requester.id) {
    throw new AppError("Forbidden", 403);
  }

  return order;
};

const updateOrderStatus = async (orderId, status, requester) => {
  if (requester.role !== ROLES.ADMIN) throw new AppError("Forbidden", 403);
  
  const order = await orderRepository.findOrderById(orderId);
  if (!order) throw new AppError("Order not found", 404);

  const validStatuses = ["pending", "confirmed", "shipping", "completed", "cancelled"];
  if (!validStatuses.includes(status)) throw new AppError("Invalid status", 400);

  await orderRepository.updateOrderStatus(orderId, status);

  // Tính lại hạng VIP cho người dùng (chạy ngầm)
  const loyaltyService = require("./loyalty.service");
  loyaltyService.recalculateUserLevel(order.user_id).catch(() => {});
  const customerMasterService = require("./customerMaster.service");
  customerMasterService.syncFromWebUserId(order.user_id).catch(() => {});

  return { id: orderId, status };
};

const getDashboardStats = async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  // 1. Get orders since 7 days ago
  const orders = await orderRepository.getOrdersSince(sevenDaysAgo);

  // 2. Today stats
  const ordersToday = orders.filter(o => new Date(o.createdAt) >= today);
  const todayRevenue = ordersToday
    .filter(o => o.status !== "cancelled")
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const todayOrders = ordersToday.length;

  // 3. Weekly revenue growth (last 7 days breakdown)
  const dailyRevenue = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    
    const nextDay = new Date(d);
    nextDay.setDate(nextDay.getDate() + 1);

    const dayOrders = orders.filter(
      (o) => new Date(o.createdAt) >= d && new Date(o.createdAt) < nextDay && o.status !== "cancelled"
    );
    const revenue = dayOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    const dayIndex = d.getDay();
    const dayLabel = dayIndex === 0 ? "Chủ nhật" : `Thứ ${dayIndex + 1}`;

    dailyRevenue.push({
      date: d.toISOString().split("T")[0],
      dayLabel,
      revenue
    });
  }

  // 4. User stats (Khách mới, total users, pending applications)
  const userStats = await userRepository.getUserStats();
  
  // 5. Recent orders
  const recentOrdersRaw = await orderRepository.getRecentOrders(5);
  const recentOrders = recentOrdersRaw.map((o) => {
    const items = o.OrderItems || [];
    const productsSummary = items
      .map((it) => `${it.Product?.name || "Sản phẩm"} (x${it.quantity})`)
      .join(", ");
    
    let statusText = o.status;
    if (o.status === "completed") statusText = "Đã giao";
    else if (o.status === "cancelled") statusText = "Đã hủy";
    else if (o.status === "pending") statusText = "Chờ duyệt";
    else if (o.status === "confirmed") statusText = "Đang xử lý";
    else if (o.status === "shipping") statusText = "Chờ giao";

    return {
      code: `#ORD-${o.id}`,
      customer: o.User?.Profile?.full_name || o.User?.email || "Khách hàng",
      product: productsSummary || "Không có chi tiết",
      amount: Number(o.total_amount || 0),
      status: statusText
    };
  });

  // 6. Low stock products (Kiểm soát kho)
  const lowStockProductsRaw = await productRepository.getLowStockProducts(4);
  const lowStockProducts = lowStockProductsRaw.map((p) => ({
    id: p.id,
    name: p.name,
    stock: p.stock
  }));

  // 7. General product stats (to get count of low stock, etc.)
  const productStats = await productRepository.getProductStats();

  return {
    todayRevenue,
    todayOrders,
    totalUsers: userStats.totalUsers,
    pendingWholesaleApplications: userStats.pendingWholesaleApplications,
    dailyRevenue,
    recentOrders,
    lowStockProducts,
    totalLowStockProductsCount: productStats.lowStock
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
  getDashboardStats,
};
