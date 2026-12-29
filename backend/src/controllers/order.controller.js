const orderService = require("../services/order.service");
const { sendSuccess } = require("../utils/response");

const getCart = async (req, res, next) => {
  try {
    const cart = await orderService.getCart(req.user.id);
    return sendSuccess(res, cart, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const addToCart = async (req, res, next) => {
  try {
    const cart = await orderService.addToCart(req.user.id, req.body);
    return sendSuccess(res, cart, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const updateCartItem = async (req, res, next) => {
  try {
    const cart = await orderService.updateCartItem(req.user.id, req.body);
    return sendSuccess(res, cart, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const removeCartItem = async (req, res, next) => {
  try {
    const cart = await orderService.removeCartItem(req.user.id, req.body);
    return sendSuccess(res, cart, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const createOrder = async (req, res, next) => {
  try {
    const order = await orderService.createOrder(req.user, req.body);
    return sendSuccess(res, order, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const getOrders = async (req, res, next) => {
  try {
    const orders = await orderService.listOrders(req.user);
    return sendSuccess(res, orders, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getOrderById = async (req, res, next) => {
  try {
    const order = await orderService.getOrder(req.params.id, req.user);
    return sendSuccess(res, order, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const updateOrderStatus = async (req, res, next) => {
  try {
    const result = await orderService.updateOrderStatus(req.params.id, req.body.status, req.user);
    return sendSuccess(res, result, "Cập nhật trạng thái thành công", 200);
  } catch (err) {
    return next(err);
  }
};

const cancelOrder = async (req, res, next) => {
  try {
    const result = await orderService.cancelMyOrder(req.params.id, req.user);
    return sendSuccess(res, result, "Đã hủy đơn hàng thành công", 200);
  } catch (err) {
    return next(err);
  }
};

const getDashboardStats = async (req, res, next) => {
  try {
    const stats = await orderService.getDashboardStats();
    return sendSuccess(res, stats, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const deleteOrder = async (req, res, next) => {
  try {
    const result = await orderService.deleteOrderByAdmin(req.params.id, req.body?.reason, req.user);
    return sendSuccess(res, result, "Đã xóa đơn hàng thành công", 200);
  } catch (err) {
    return next(err);
  }
};

const getDeletedOrders = async (req, res, next) => {
  try {
    const items = await orderService.listDeletedOrders(req.user);
    return sendSuccess(res, items, "success", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  createOrder,
  getOrders,
  getOrderById,
  cancelOrder,
  updateOrderStatus,
  deleteOrder,
  getDeletedOrders,
  getDashboardStats,
};


