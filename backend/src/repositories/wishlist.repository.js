const { Wishlist, Product, Category } = require("../models");

/**
 * Tìm danh sách yêu thích của người dùng kèm thông tin sản phẩm và danh mục.
 * @param {number} userId
 */
const findUserWishlist = async (userId) => {
  return Wishlist.findAll({
    where: { user_id: userId },
    include: [
      {
        model: Product,
        include: [{ model: Category, attributes: ["id", "name", "slug"] }],
      },
    ],
    order: [["created_at", "DESC"]],
  });
};

/**
 * Tìm một bản ghi yêu thích cụ thể.
 * @param {number} userId
 * @param {number} productId
 */
const findWishlistItem = async (userId, productId) => {
  return Wishlist.findOne({
    where: { user_id: userId, product_id: productId },
  });
};

/**
 * Tạo bản ghi yêu thích mới.
 * @param {number} userId
 * @param {number} productId
 */
const createWishlistItem = async (userId, productId) => {
  return Wishlist.create({ user_id: userId, product_id: productId });
};

/**
 * Xóa một bản ghi yêu thích.
 * @param {number} userId
 * @param {number} productId
 */
const deleteWishlistItem = async (userId, productId) => {
  return Wishlist.destroy({
    where: { user_id: userId, product_id: productId },
  });
};

/**
 * Lấy danh sách các product_id đã yêu thích của user.
 * @param {number} userId
 */
const findUserWishlistItemIds = async (userId) => {
  const items = await Wishlist.findAll({
    where: { user_id: userId },
    attributes: ["product_id"],
  });
  return items.map((item) => item.product_id);
};

module.exports = {
  findUserWishlist,
  findWishlistItem,
  createWishlistItem,
  deleteWishlistItem,
  findUserWishlistItemIds,
};
