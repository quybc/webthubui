const cartService = require("../services/cart.service");

/**
 * GET /api/cart
 * Lấy giỏ hàng của user đang đăng nhập.
 */
const getCart = async (req, res, next) => {
  try {
    const data = await cartService.getCart(req.user.id, req.user);
    res.json({ success: true, message: "success", data });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/cart/items
 * Thêm sản phẩm vào giỏ.
 * Body: { product_id, quantity }
 */
const addToCart = async (req, res, next) => {
  try {
    const { product_id, product_variant_id = null, quantity = 1 } = req.body;
    if (!product_id) {
      const AppError = require("../utils/appError");
      return next(new AppError("product_id là bắt buộc", 400));
    }
    const data = await cartService.addToCart(req.user.id, Number(product_id), quantity, req.user, product_variant_id ? Number(product_variant_id) : null);
    res.status(201).json({ success: true, message: "Đã thêm vào giỏ hàng", data });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/cart/items/:id
 * Cập nhật số lượng của một item.
 * Body: { quantity }
 */
const updateCartItem = async (req, res, next) => {
  try {
    const itemId = Number(req.params.id);
    const { quantity } = req.body;
    const data = await cartService.updateCartItem(req.user.id, itemId, quantity, req.user);
    res.json({ success: true, message: "Đã cập nhật giỏ hàng", data });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/cart/items/:id
 * Xóa một sản phẩm khỏi giỏ.
 */
const removeFromCart = async (req, res, next) => {
  try {
    const itemId = Number(req.params.id);
    const data = await cartService.removeFromCart(req.user.id, itemId, req.user);
    res.json({ success: true, message: "Đã xóa khỏi giỏ hàng", data });
  } catch (err) {
    next(err);
  }
};

const addBatchToCart = async (req, res, next) => {
  try {
    const { items } = req.body;
    if (!items || !Array.isArray(items)) {
      const AppError = require("../utils/appError");
      return next(new AppError("items phải là một danh sách", 400));
    }
    const data = await cartService.addBatchToCart(req.user.id, items, req.user);
    res.status(201).json({ success: true, message: "Đã thêm combo vào giỏ hàng", data });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/cart
 * Xóa toàn bộ giỏ hàng.
 */
const clearCart = async (req, res, next) => {
  try {
    const data = await cartService.clearCart(req.user.id);
    res.json({ success: true, message: "Đã xóa toàn bộ giỏ hàng", data });
  } catch (err) {
    next(err);
  }
};

module.exports = { getCart, addToCart, addBatchToCart, updateCartItem, removeFromCart, clearCart };
