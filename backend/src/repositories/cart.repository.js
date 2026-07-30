const { Cart, CartItem, Product, ProductVariant, Category } = require("../models");

/**
 * Tìm giỏ hàng của user (kèm các item và sản phẩm).
 * @param {number} userId
 */
const findCartByUserId = async (userId) => {
  return Cart.findOne({
    where: { user_id: userId },
    include: [
      {
        model: CartItem,
        include: [
          {
            model: Product,
            include: [{ model: Category, attributes: ["id", "name", "slug"] }],
          },
          { model: ProductVariant },
        ],
      },
    ],
    order: [[CartItem, "created_at", "ASC"]],
  });
};

/**
 * Lấy hoặc tạo mới giỏ hàng cho user.
 * @param {number} userId
 */
const getOrCreateCart = async (userId) => {
  const [cart] = await Cart.findOrCreate({
    where: { user_id: userId },
    defaults: { user_id: userId },
  });
  return cart;
};

/**
 * Tìm một CartItem theo cartId + productId.
 */
const findCartItem = async (cartId, productId, productVariantId = null) => {
  return CartItem.findOne({ where: { cart_id: cartId, product_id: productId, product_variant_id: productVariantId } });
};

/**
 * Tìm CartItem theo id (chú ý kiểm tra cartId để bảo mật).
 */
const findCartItemById = async (id, cartId) => {
  return CartItem.findOne({ where: { id, cart_id: cartId } });
};

/**
 * Thêm item mới vào CartItem.
 */
const createCartItem = async ({ cartId, productId, productVariantId = null, quantity }) => {
  return CartItem.create({ cart_id: cartId, product_id: productId, product_variant_id: productVariantId, quantity });
};

/**
 * Cập nhật số lượng item.
 */
const updateCartItemQuantity = async (id, quantity) => {
  return CartItem.update({ quantity }, { where: { id } });
};

/**
 * Xóa CartItem.
 */
const removeCartItem = async (id) => {
  return CartItem.destroy({ where: { id } });
};

/**
 * Xóa toàn bộ CartItem của một Cart.
 */
const clearCartItems = async (cartId) => {
  return CartItem.destroy({ where: { cart_id: cartId } });
};

module.exports = {
  findCartByUserId,
  getOrCreateCart,
  findCartItem,
  findCartItemById,
  createCartItem,
  updateCartItemQuantity,
  removeCartItem,
  clearCartItems,
};
