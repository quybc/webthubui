const wishlistService = require("../services/wishlist.service");
const AppError = require("../utils/appError");

/**
 * POST /api/wishlist/toggle
 * Body: { product_id }
 */
const toggleWishlist = async (req, res, next) => {
  try {
    const { product_id } = req.body;
    if (!product_id) {
      return next(new AppError("product_id là bắt buộc", 400));
    }
    const data = await wishlistService.toggleWishlist(req.user.id, Number(product_id));
    res.json({
      success: true,
      message: data.wishlisted ? "Đã thêm vào mục yêu thích" : "Đã xóa khỏi mục yêu thích",
      data,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/wishlist
 * Lấy danh sách sản phẩm yêu thích của user.
 */
const getWishlist = async (req, res, next) => {
  try {
    const data = await wishlistService.getWishlist(req.user.id, req.user);
    res.json({ success: true, message: "success", data });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/wishlist/ids
 * Lấy danh sách ID sản phẩm đã thích để check nhanh ở frontend.
 */
const getWishlistItemIds = async (req, res, next) => {
  try {
    const data = await wishlistService.getWishlistItemIds(req.user.id);
    res.json({ success: true, message: "success", data });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  toggleWishlist,
  getWishlist,
  getWishlistItemIds,
};
