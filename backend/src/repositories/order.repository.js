const { Op } = require("sequelize");
const { Cart, CartItem, Product, Order, OrderItem, User, Discount, Profile } = require("../models");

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
        include: [{ model: Product }],
      },
    ],
    ...options,
  });
};

const upsertCartItem = async (cartId, productId, quantity, transaction) => {
  const existing = await CartItem.findOne({
    where: { cart_id: cartId, product_id: productId },
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });

  if (existing) {
    const nextQty = existing.quantity + quantity;
    await existing.update({ quantity: nextQty }, { transaction });
    return existing;
  }

  return CartItem.create(
    { cart_id: cartId, product_id: productId, quantity },
    { transaction }
  );
};

const updateCartItemQuantity = async (cartId, productId, quantity, transaction) => {
  await CartItem.update(
    { quantity },
    { where: { cart_id: cartId, product_id: productId }, transaction }
  );
  return CartItem.findOne({ where: { cart_id: cartId, product_id: productId }, transaction });
};

const removeCartItem = async (cartId, productId, transaction) => {
  return CartItem.destroy({ where: { cart_id: cartId, product_id: productId }, transaction });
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

const listOrdersForAdmin = async () => {
  return Order.findAll({
    include: [
      { model: User },
      { model: OrderItem, include: [{ model: Product }] },
      { model: Discount },
    ],
    order: [["id", "DESC"]],
  });
};

const listOrdersForUser = async (userId) => {
  return Order.findAll({
    where: { user_id: userId },
    include: [
      { model: OrderItem, include: [{ model: Product }] },
      { model: Discount },
    ],
    order: [["id", "DESC"]],
  });
};

const findOrderById = async (id) => {
  return Order.findByPk(id, {
    include: [
      { model: User, include: [{ model: Profile }] },
      { model: OrderItem, include: [{ model: Product }] },
      { model: Discount },
    ],
  });
};

const updateOrderStatus = async (orderId, status, transaction = null) => {
  return Order.update({ status }, { where: { id: orderId }, transaction });
};

const getRecentOrders = async (limit = 5) => {
  return Order.findAll({
    include: [
      { model: User, include: [{ model: Profile }] },
      { model: OrderItem, include: [{ model: Product }] }
    ],
    order: [["createdAt", "DESC"]],
    limit
  });
};

const getOrdersSince = async (date) => {
  return Order.findAll({
    where: {
      createdAt: {
        [Op.gte]: date
      }
    },
    include: [
      { model: OrderItem, include: [{ model: Product }] }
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
  findOrderById,
  updateOrderStatus,
  getRecentOrders,
  getOrdersSince,
};


