const wishlistRepository = require("../repositories/wishlist.repository");
const productRepository = require("../repositories/product.repository");
const AppError = require("../utils/appError");
const { ROLES } = require("../utils/constants");

/**
 * Tính giá đúng cho sản phẩm dựa trên role của requester (sỉ/lẻ + flash sale).
 */
const resolveItemPrice = (product, requester) => {
  const isWholesale =
    requester?.role === ROLES.WHOLESALE_CUSTOMER && Boolean(requester?.wholesaleApproved);
  const basePrice = isWholesale
    ? Number(product.price_wholesale)
    : Number(product.price_retail);

  const isFlashSale = Boolean(product.is_flash_sale);
  const percent = Number(product.flash_sale_percent || 0);
  const applyForWholesale = product.apply_for_wholesale !== false;
  const applyForRetail = product.apply_for_retail !== false;
  const targetMatched = isWholesale ? applyForWholesale : applyForRetail;

  if (isFlashSale && percent > 0 && targetMatched) {
    return Math.max(0, Math.round(basePrice * (1 - percent / 100)));
  }
  return basePrice;
};

/**
 * Thêm hoặc xóa sản phẩm khỏi danh sách yêu thích.
 */
const toggleWishlist = async (userId, productId) => {
  const product = await productRepository.findById(productId);
  if (!product) {
    throw new AppError("Sản phẩm không tồn tại", 404);
  }

  const existing = await wishlistRepository.findWishlistItem(userId, productId);
  if (existing) {
    await wishlistRepository.deleteWishlistItem(userId, productId);
    return { wishlisted: false };
  } else {
    await wishlistRepository.createWishlistItem(userId, productId);
    return { wishlisted: true };
  }
};

/**
 * Lấy danh sách sản phẩm yêu thích của người dùng.
 */
const getWishlist = async (userId, requester) => {
  const items = await wishlistRepository.findUserWishlist(userId);
  
  return items
    .filter((item) => item.Product !== null)
    .map((item) => {
      const product = item.Product;
      const finalPrice = resolveItemPrice(product, requester);
      const isWholesale = requester?.role === ROLES.WHOLESALE_CUSTOMER && Boolean(requester?.wholesaleApproved);

      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        brand: product.brand || "",
        image: product.cover_image || null,
        price_retail: Number(product.price_retail),
        price_wholesale: Number(product.price_wholesale),
        final_price: finalPrice,
        is_flash_sale: Boolean(product.is_flash_sale),
        flash_sale_percent: product.flash_sale_percent || null,
        apply_for_wholesale: product.apply_for_wholesale !== false,
        apply_for_retail: product.apply_for_retail !== false,
        is_wholesale_price: isWholesale,
        rating: Number(product.rating || 5.0),
        sold: Number(product.sold || 0),
        stock: Number(product.stock || 0),
      };
    });
};

/**
 * Lấy danh sách ID sản phẩm đã yêu thích của user.
 */
const getWishlistItemIds = async (userId) => {
  return wishlistRepository.findUserWishlistItemIds(userId);
};

module.exports = {
  toggleWishlist,
  getWishlist,
  getWishlistItemIds,
};
