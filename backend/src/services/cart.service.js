const cartRepository = require("../repositories/cart.repository");
const productRepository = require("../repositories/product.repository");
const AppError = require("../utils/appError");
const { ROLES } = require("../utils/constants");
const { resolvePrice } = require("./product.service");

/**
 * Chuyển dữ liệu CartItem từ DB sang shape trả về API.
 */
const toCartItemResponse = (cartItem, requester) => {
  const product = cartItem.Product;
  const variant = cartItem.ProductVariant || null;
  const quantity = cartItem.quantity;
  const itemPrice = resolvePrice(product, requester, variant, quantity);

  const isWholesale =
    requester?.role === ROLES.WHOLESALE_CUSTOMER && Boolean(requester?.wholesaleApproved);
  const priceRetail = variant && Number(variant.retail_price) > 0
    ? Number(variant.retail_price)
    : Number(product.price_retail);
  const priceWholesale = Number(product.price_wholesale);

  return {
    id: cartItem.id,
    product_id: product.id,
    product_variant_id: cartItem.product_variant_id || null,
    name: product.name,
    sku: variant?.sku || product.sku || null,
    variant_options: variant ? parseJson(variant.option_values, []) : [],
    brand: product.brand || "",
    image: variant?.image_url || product.cover_image || null,
    price_retail: priceRetail,
    price_wholesale: priceWholesale,
    item_price: itemPrice,
    is_flash_sale: Boolean(product.is_flash_sale),
    flash_sale_percent: product.flash_sale_percent || null,
    apply_for_wholesale: product.apply_for_wholesale !== false,
    apply_for_retail: product.apply_for_retail !== false,
    quantity,
    subtotal: itemPrice * quantity,
    is_wholesale_price: isWholesale,
    stock: variant ? Number(variant.stock || 0) : Number(product.stock || 0),
    category: product.Category
      ? { id: product.Category.id, name: product.Category.name }
      : null,
  };
};

/**
 * Lấy giỏ hàng của user hiện tại.
 */
const getCart = async (userId, requester) => {
  const cart = await cartRepository.findCartByUserId(userId);
  if (!cart || !cart.CartItems || cart.CartItems.length === 0) {
    return { items: [], total_amount: 0, item_count: 0 };
  }
  const items = cart.CartItems.map((ci) => toCartItemResponse(ci, requester));
  const totalAmount = items.reduce((sum, i) => sum + i.subtotal, 0);
  return {
    items,
    total_amount: totalAmount,
    item_count: items.reduce((sum, i) => sum + i.quantity, 0),
  };
};

/**
 * Thêm sản phẩm vào giỏ, cộng dồn nếu đã có.
 */
const parseJson = (value, fallback) => {
  try {
    return JSON.parse(String(value || ""));
  } catch (_err) {
    return fallback;
  }
};

const addToCart = async (userId, productId, quantity, requester, productVariantId = null) => {
  const parsedQty = Number(quantity);
  if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
    throw new AppError("Số lượng không hợp lệ", 400);
  }

  const product = await productRepository.findById(productId);
  if (!product || !product.is_active) {
    throw new AppError("Sản phẩm không tồn tại hoặc đã ngừng bán", 404);
  }
  let variant = null;
  const { ProductVariant } = require("../models");
  if (productVariantId) {
    variant = await ProductVariant.findOne({ where: { id: Number(productVariantId), product_id: product.id } });
    if (!variant || !variant.is_active) throw new AppError("Biến thể sản phẩm không tồn tại hoặc đã ngừng bán", 404);
  } else {
    const activeVariantCount = await ProductVariant.count({
      where: { product_id: product.id, is_active: true },
    });
    if (activeVariantCount > 0) {
      throw new AppError("Vui lòng chọn đầy đủ phân loại sản phẩm (Màu sắc, Size...)", 400);
    }
  }
  const availableStock = variant ? Number(variant.stock || 0) : Number(product.stock || 0);

  const cart = await cartRepository.getOrCreateCart(userId);
  const existingItem = await cartRepository.findCartItem(cart.id, productId, productVariantId ? Number(productVariantId) : null);

  if (existingItem) {
    const newQty = existingItem.quantity + parsedQty;
    if (newQty > availableStock) {
      throw new AppError(`Vượt quá số lượng tồn kho (${availableStock})`, 400);
    }
    await cartRepository.updateCartItemQuantity(existingItem.id, newQty);
  } else {
    if (parsedQty > availableStock) {
      throw new AppError(`Vượt quá số lượng tồn kho (${availableStock})`, 400);
    }
    await cartRepository.createCartItem({ cartId: cart.id, productId, productVariantId: productVariantId ? Number(productVariantId) : null, quantity: parsedQty });
  }

  return getCart(userId, requester);
};

/**
 * Cập nhật số lượng của một item trong giỏ.
 */
const updateCartItem = async (userId, itemId, quantity, requester) => {
  const parsedQty = Number(quantity);
  if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
    throw new AppError("Số lượng phải lớn hơn 0", 400);
  }

  const cart = await cartRepository.getOrCreateCart(userId);
  const item = await cartRepository.findCartItemById(itemId, cart.id);
  if (!item) throw new AppError("Không tìm thấy sản phẩm trong giỏ hàng", 404);

  const product = await productRepository.findById(item.product_id);
  const availableStock = item.ProductVariant ? Number(item.ProductVariant.stock || 0) : Number(product.stock || 0);
  if (parsedQty > availableStock) {
    throw new AppError(`Vượt quá số lượng tồn kho (${availableStock})`, 400);
  }

  await cartRepository.updateCartItemQuantity(item.id, parsedQty);
  return getCart(userId, requester);
};

/**
 * Xóa một sản phẩm khỏi giỏ hàng.
 */
const removeFromCart = async (userId, itemId, requester) => {
  const cart = await cartRepository.getOrCreateCart(userId);
  const item = await cartRepository.findCartItemById(itemId, cart.id);
  if (!item) throw new AppError("Không tìm thấy sản phẩm trong giỏ hàng", 404);

  await cartRepository.removeCartItem(item.id);
  return getCart(userId, requester);
};

/**
 * Xóa toàn bộ giỏ hàng.
 */
const clearCart = async (userId) => {
  const cart = await cartRepository.getOrCreateCart(userId);
  await cartRepository.clearCartItems(cart.id);
  return { items: [], total_amount: 0, item_count: 0 };
};

/**
 * Thêm một lô sản phẩm vào giỏ hàng (Transaction).
 */
const addBatchToCart = async (userId, items, requester) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError("Danh sách sản phẩm không hợp lệ hoặc rỗng", 400);
  }

  const sequelize = require("../config/database");
  const { CartItem, Product } = require("../models");
  
  const transaction = await sequelize.transaction();
  try {
    const cart = await cartRepository.getOrCreateCart(userId);

    for (const item of items) {
      const productId = Number(item.product_id);
      const parsedQty = Number(item.quantity || 1);

      if (!productId || parsedQty <= 0) {
        throw new AppError("Thông tin sản phẩm hoặc số lượng không hợp lệ", 400);
      }

      const product = await Product.findByPk(productId, { transaction });
      if (!product || !product.is_active) {
        throw new AppError(`Sản phẩm với ID ${productId} không tồn tại hoặc đã ngừng bán`, 404);
      }

      const existingItem = await CartItem.findOne({
        where: { cart_id: cart.id, product_id: productId },
        transaction
      });

      if (existingItem) {
        const newQty = existingItem.quantity + parsedQty;
        if (newQty > product.stock) {
          throw new AppError(`Sản phẩm '${product.name}' vượt quá số lượng tồn kho (${product.stock})`, 400);
        }
        await existingItem.update({ quantity: newQty }, { transaction });
      } else {
        if (parsedQty > product.stock) {
          throw new AppError(`Sản phẩm '${product.name}' vượt quá số lượng tồn kho (${product.stock})`, 400);
        }
        await CartItem.create(
          { cart_id: cart.id, product_id: productId, quantity: parsedQty },
          { transaction }
        );
      }
    }

    await transaction.commit();
    return getCart(userId, requester);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

module.exports = {
  getCart,
  addToCart,
  addBatchToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
};
