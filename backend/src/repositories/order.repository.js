const { Op } = require("sequelize");
const { Cart, CartItem, Product, ProductVariant, Order, OrderItem, User, Discount, Profile } = require("../models");

const getOrCreateCart = async (userId, options = {}) => {
  const existing = await Cart.findOne({ where: { user_id: userId }, ...options });
  if (existing) return existing;
  return Cart.create({ user_id: userId }, options);
};

const getCartByUserId = async (userId, options = {}) => {
  return Cart.findOne({
    where: { user_id: userId },
    include: [
      {
        model: CartItem,
        include: [{ model: Product }, { model: ProductVariant }],
      },
    ],
    ...options,
  });
};

const upsertCartItem = async (cartId, productId, quantity, transaction, productVariantId = null) => {
  const existing = await CartItem.findOne({
    where: { cart_id: cartId, product_id: productId, product_variant_id: productVariantId },
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });

  if (existing) {
    const nextQty = existing.quantity + quantity;
    await existing.update({ quantity: nextQty }, { transaction });
    return existing;
  }

  return CartItem.create(
    { cart_id: cartId, product_id: productId, product_variant_id: productVariantId, quantity },
    { transaction }
  );
};

const updateCartItemQuantity = async (cartId, productId, quantity, transaction, productVariantId = null) => {
  await CartItem.update(
    { quantity },
    { where: { cart_id: cartId, product_id: productId, product_variant_id: productVariantId }, transaction }
  );
  return CartItem.findOne({ where: { cart_id: cartId, product_id: productId, product_variant_id: productVariantId }, transaction });
};

const removeCartItem = async (cartId, productId, transaction, productVariantId = null) => {
  return CartItem.destroy({ where: { cart_id: cartId, product_id: productId, product_variant_id: productVariantId }, transaction });
};

const clearCart = async (cartId, transaction) => {
  return CartItem.destroy({ where: { cart_id: cartId }, transaction });
};

const createOrder = async (payload, transaction) => {
  return Order.create(payload, { transaction });
};

const createOrderItems = async (items, transaction) => {
  return OrderItem.bulkCreate(items, { transaction });
};

const findProductsForUpdate = async (productIds, transaction) => {
  return Product.findAll({
    where: { id: { [Op.in]: productIds } },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
};

const updateProductStock = async (productId, nextStock, transaction) => {
  return Product.update(
    { stock: nextStock },
    { where: { id: productId }, transaction }
  );
};

// Exclude deleted orders and unpaid bank-transfer orders still awaiting SePay confirmation.
const ADMIN_VISIBLE_ORDER_WHERE = {
  deleted_at: null,
  [Op.or]: [
    { payment_method: { [Op.ne]: "BANK" } },
    { payment_method: null },
    { payment_status: "paid" },
    { status: { [Op.ne]: "pending" } },
  ],
};

const listOrdersForAdmin = async () => {
  return Order.findAll({
    where: ADMIN_VISIBLE_ORDER_WHERE,
    include: [
      { model: User },
      { model: OrderItem, include: [{ model: Product }, { model: ProductVariant }] },
      { model: Discount },
    ],
    order: [["id", "DESC"]],
  });
};

const listOrdersForUser = async (userId) => {
  return Order.findAll({
    where: { user_id: userId, deleted_at: null },
    include: [
      { model: OrderItem, include: [{ model: Product }, { model: ProductVariant }] },
      { model: Discount },
    ],
    order: [["id", "DESC"]],
  });
};

const listDeletedOrders = async () => {
  return Order.findAll({
    where: { deleted_at: { [Op.ne]: null } },
    include: [
      { model: User, include: [{ model: Profile }] },
      { model: OrderItem, include: [{ model: Product }, { model: ProductVariant }] },
      { model: Discount },
    ],
    order: [["deleted_at", "DESC"], ["id", "DESC"]],
  });
};

const findOrderById = async (id) => {
  return Order.findByPk(id, {
    include: [
      { model: User, include: [{ model: Profile }] },
      { model: OrderItem, include: [{ model: Product }, { model: ProductVariant }] },
      { model: Discount },
    ],
  });
};

const updateOrderStatus = async (orderId, status, transaction = null) => {
  return Order.update({ status }, { where: { id: orderId }, transaction });
};

const getRecentOrders = async (limit = 5) => {
  return Order.findAll({
    where: ADMIN_VISIBLE_ORDER_WHERE,
    include: [
      { model: User, include: [{ model: Profile }] },
      { model: OrderItem, include: [{ model: Product }, { model: ProductVariant }] }
    ],
    order: [["createdAt", "DESC"]],
    limit
  });
};

const getOrdersSince = async (date) => {
  return Order.findAll({
    where: {
      deleted_at: null,
      createdAt: {
        [Op.gte]: date
      }
    },
    include: [
      { model: OrderItem, include: [{ model: Product }, { model: ProductVariant }] }
    ],
    order: [["createdAt", "ASC"]]
  });
};

module.exports = {
  getOrCreateCart,
  getCartByUserId,
  upsertCartItem,
  updateCartItemQuantity,
  removeCartItem,
  clearCart,
  createOrder,
  createOrderItems,
  findProductsForUpdate,
  updateProductStock,
  listOrdersForAdmin,
  listOrdersForUser,
  listDeletedOrders,
  findOrderById,
  updateOrderStatus,
  getRecentOrders,
  getOrdersSince,
  ADMIN_VISIBLE_ORDER_WHERE,
};


