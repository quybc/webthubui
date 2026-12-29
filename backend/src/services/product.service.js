const productRepository = require("../repositories/product.repository");
const categoryRepository = require("../repositories/category.repository");
const AppError = require("../utils/appError");
const { ROLES } = require("../utils/constants");
const logger = require("../utils/logger");
const MAX_PRODUCT_IMAGES = 5;

const toSlug = (text) => {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
};

const parseImages = (imagesText) => {
  if (!imagesText) return [];
  try {
    const parsed = JSON.parse(imagesText);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const parseJsonArray = (value) => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const parseBoolean = (value, fallback = false) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
};

const parseNullableNumber = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
};

const parseOptionalId = (value) => {
  const parsed = parseNullableNumber(value);
  return parsed !== null && parsed > 0 ? parsed : null;
};

const parseCoverImageIndex = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return null;
  return parsed;
};

const pick = (payload, snakeKey, camelKey) =>
  payload?.[snakeKey] !== undefined ? payload[snakeKey] : payload?.[camelKey];

const parseProductId = (id) => {
  const raw = String(id ?? "").trim();
  if (!raw) throw new AppError("Product id is required", 400);
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError("Product id is invalid", 400);
  }
  return parsed;
};

const resolveFlashSalePrice = (basePrice, product, requester) => {
  const isFlashSale = parseBoolean(product?.is_flash_sale, false);
  const percent = Number(product?.flash_sale_percent || 0);
  const applyForWholesale = parseBoolean(product?.apply_for_wholesale, true);
  const applyForRetail = parseBoolean(product?.apply_for_retail, true);
  const isWholesaleApproved =
    requester?.role === ROLES.WHOLESALE_CUSTOMER && requester?.wholesaleApproved;
  const isTargetMatched = isWholesaleApproved ? applyForWholesale : applyForRetail;
  if (!isFlashSale || !isTargetMatched || !Number.isFinite(percent) || percent <= 0) return Number(basePrice);
  const discounted = Number(basePrice) * (1 - percent / 100);
  return Math.max(0, Number(discounted.toFixed(2)));
};

const resolvePrice = (product, requester) => {
  const isWholesaleApproved =
    requester?.role === ROLES.WHOLESALE_CUSTOMER && requester?.wholesaleApproved;
  const basePrice = isWholesaleApproved ? product.price_wholesale : product.price_retail;
  return resolveFlashSalePrice(basePrice, product, requester);
};

const toProductResponse = (product, requester) => {
  const isAdmin = requester?.role === ROLES.ADMIN;
  const isWholesaleApproved =
    requester?.role === ROLES.WHOLESALE_CUSTOMER && requester?.wholesaleApproved;
  const basePrice = isWholesaleApproved ? Number(product.price_wholesale) : Number(product.price_retail);
  const resolved = resolvePrice(product, requester);
  const isFlashSale = parseBoolean(product.is_flash_sale, false);
  const flashSalePercent = parseNullableNumber(product.flash_sale_percent);
  return {
    id: product.id,
    name: product.name,
    slug: product.slug || toSlug(product.name),
    sku: product.sku || null,
    variants: product.variants || null,
    product_variants: Array.isArray(product.ProductVariants)
      ? product.ProductVariants.map((variant) => ({
          id: variant.id,
          product_id: variant.product_id,
          sku: variant.sku,
          barcode: variant.barcode,
          option_values: parseJsonArray(variant.option_values),
          retail_price: Number(variant.retail_price || 0),
          stock: Number(variant.stock || 0),
          is_active: Boolean(variant.is_active),
        }))
      : [],
    description: product.description,
    content: product.content,
    brand_id: product.brand_id,
    brand: product.Brand ? product.Brand.name : product.brand || "Không",
    category_id: product.category_id,
    category: product.Category
      ? { id: product.Category.id, name: product.Category.name, slug: product.Category.slug }
      : null,
    stock: product.stock,
    original_price: Number(product.original_price ?? product.price_retail ?? 0),
    price: resolved,
    base_price: basePrice,
    is_flash_sale: isFlashSale,
    apply_for_wholesale: parseBoolean(product.apply_for_wholesale, true),
    apply_for_retail: parseBoolean(product.apply_for_retail, true),
    flash_sale_percent: isFlashSale ? flashSalePercent : null,
    price_retail: Number(product.price_retail),
    price_wholesale: Number(product.price_wholesale),
    images: parseImages(product.images),
    cover_image: product.cover_image || null,
    is_active: Boolean(product.is_active),
    created_at: product.createdAt,
    sold_quantity: product.sold_quantity !== undefined ? Number(product.sold_quantity) : 0,
    reserved_stock: product.reserved_stock !== undefined ? Number(product.reserved_stock) : 0,
    revenue: product.revenue !== undefined ? Number(product.revenue) : 0,
    wishlist_count: product.wishlist_count !== undefined ? Number(product.wishlist_count) : 0,
  };
};

const listProducts = async (query, requester) => {
  const page = Number(query?.page || 1);
  const limit = Number(query?.limit || 20);
  const search = String(query?.search || "").trim();
  const category_id = query?.category_id ? Number(query.category_id) : undefined;
  // Hỗ trợ lọc nhiều category: param có thể là category_ids hoặc category_ids[]
  const rawCategoryIds = query?.category_ids || query?.["category_ids[]"];
  let category_ids = undefined;
  if (rawCategoryIds) {
    if (Array.isArray(rawCategoryIds)) {
      category_ids = rawCategoryIds.map(Number).filter((v) => Number.isInteger(v) && v > 0);
    } else {
      category_ids = String(rawCategoryIds)
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((v) => Number.isInteger(v) && v > 0);
    }
    // Nếu mảng rỗng thì bỏ điều kiện lọc
    if (category_ids.length === 0) category_ids = undefined;
  }
  const brand_id = query?.brand_id ? Number(query.brand_id) : undefined;
  const rawBrandIds = query?.brand_ids || query?.["brand_ids[]"];
  let brand_ids = undefined;
  if (rawBrandIds) {
    if (Array.isArray(rawBrandIds)) {
      brand_ids = rawBrandIds.map(Number).filter((v) => Number.isInteger(v));
    } else {
      brand_ids = String(rawBrandIds).split(",").map((v) => Number(v.trim())).filter((v) => Number.isInteger(v));
    }
    if (brand_ids.length === 0) brand_ids = undefined;
  }
  const min_price = query?.min_price !== undefined && query.min_price !== "" ? Number(query.min_price) : undefined;
  const max_price = query?.max_price !== undefined && query.max_price !== "" ? Number(query.max_price) : undefined;

  const parsedActive =
    query?.is_active === undefined || query?.is_active === ""
      ? undefined
      : Number(query?.is_active);
  const parsedFlashSale =
    query?.is_flash_sale === undefined || query?.is_flash_sale === ""
      ? undefined
      : Number(query?.is_flash_sale);
  const includeInactive = requester?.role === ROLES.ADMIN;
  
  const isWholesaleApproved =
    requester?.role === ROLES.WHOLESALE_CUSTOMER && requester?.wholesaleApproved;

  const result = await productRepository.list({
    page,
    limit,
    search,
    category_id,
    category_ids,
    brand_id,
    brand_ids,
    min_price,
    max_price,
    includeInactive,
    is_active: parsedActive,
    is_flash_sale: parsedFlashSale,
    sort_by: query?.sort_by,
    apply_for_retail: parsedFlashSale ? (!isWholesaleApproved ? true : undefined) : undefined,
    apply_for_wholesale: parsedFlashSale ? (isWholesaleApproved ? true : undefined) : undefined,
  });

  const productIds = result.rows.map((p) => p.id);
  const [orderStats, wishlistStats] = await Promise.all([
    productRepository.getProductOrderStats(productIds),
    productRepository.getProductWishlistCounts(productIds),
  ]);
  const statsByProductId = new Map(orderStats.map((s) => [Number(s.product_id), s]));
  const wishlistByProductId = new Map(wishlistStats.map((w) => [Number(w.product_id), Number(w.wishlist_count || 0)]));

  const items = result.rows.map((p) => {
    const stat = statsByProductId.get(p.id);
    p.sold_quantity = stat ? Number(stat.sold_quantity) : 0;
    p.reserved_stock = stat ? Number(stat.reserved_quantity) : 0;
    p.revenue = stat ? Number(stat.revenue) : 0;
    p.wishlist_count = wishlistByProductId.get(p.id) || 0;
    return toProductResponse(p, requester);
  });

  return {
    items,
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.count,
      totalPages: Math.max(1, Math.ceil(result.count / result.limit)),
    },
  };
};

const getProduct = async (slugOrId, requester) => {
  logger.info("product.service.getProduct.start", {
    slugOrId,
    requesterRole: requester?.role || null,
  });

  const raw = String(slugOrId ?? "").trim();
  if (!raw) throw new AppError("Product id is required", 400);

  let product;
  const isInteger = /^\d+$/.test(raw);
  if (isInteger) {
    const parsedId = Number(raw);
    product = await productRepository.findById(parsedId);
  }

  if (!product) {
    product = await productRepository.findBySlug(raw);
  }

  if (!product) {
    logger.info("product.service.getProduct.notFound", { slugOrId });
    throw new AppError("Product not found", 404);
  }

  if (!product.is_active && requester?.role !== ROLES.ADMIN) {
    logger.info("product.service.getProduct.hidden", { id: product.id });
    throw new AppError("Product not found", 404);
  }

  const orderStats = await productRepository.getProductOrderStats([product.id]);
  const stat = orderStats[0];
  product.sold_quantity = stat ? Number(stat.sold_quantity) : 0;
  product.reserved_stock = stat ? Number(stat.reserved_quantity) : 0;
  product.revenue = stat ? Number(stat.revenue) : 0;

  const response = toProductResponse(product, requester);
  logger.info("product.service.getProduct.success", {
    id: product.id,
    hasCategory: Boolean(response.category),
  });
  return response;
};

const createProduct = async (payload) => {
  const required = ["name", "original_price", "price_retail", "price_wholesale", "stock", "category_id"];
  for (const key of required) {
    if (payload?.[key] === undefined || payload?.[key] === null || payload?.[key] === "") {
      throw new AppError(`${key} is required`, 400);
    }
  }

  const category = await categoryRepository.findById(payload.category_id, { includeInactive: false });
  if (!category) throw new AppError("Invalid category_id", 400);

  if (Number(payload.original_price) < 0 || Number(payload.price_retail) < 0 || Number(payload.price_wholesale) < 0) {
    throw new AppError("price must be greater than or equal to 0", 400);
  }
  if (Number(payload.price_retail) < Number(payload.original_price)) {
    throw new AppError("price_retail must be greater than or equal to original_price", 400);
  }
  if (Number(payload.price_wholesale) < Number(payload.original_price)) {
    throw new AppError("price_wholesale must be greater than or equal to original_price", 400);
  }
  if (Number(payload.price_wholesale) > Number(payload.price_retail)) {
    throw new AppError("price_wholesale must be less than or equal to price_retail", 400);
  }
  if (Number(payload.stock) < 0) throw new AppError("stock must be greater than or equal to 0", 400);

  const isFlashSale = parseBoolean(pick(payload, "is_flash_sale", "isFlashSale"), false);
  const applyForWholesale = parseBoolean(pick(payload, "apply_for_wholesale", "applyForWholesale"), false);
  const applyForRetail = parseBoolean(pick(payload, "apply_for_retail", "applyForRetail"), false);
  const flashSalePercent = parseNullableNumber(pick(payload, "flash_sale_percent", "discountPercent"));
  if (isFlashSale && !applyForWholesale && !applyForRetail) {
    throw new AppError("Vui lòng chọn đối tượng áp dụng flash sale", 400);
  }
  if (isFlashSale && (flashSalePercent === null || flashSalePercent <= 0 || flashSalePercent > 100)) {
    throw new AppError("flash_sale_percent must be between 1 and 100", 400);
  }

  const images = Array.isArray(payload.images) ? payload.images : [];
  if (images.length > MAX_PRODUCT_IMAGES) {
    throw new AppError(`Tối đa ${MAX_PRODUCT_IMAGES} ảnh cho mỗi sản phẩm`, 400);
  }
  const coverImageIndex = parseCoverImageIndex(payload.cover_image_index);
  if (coverImageIndex !== null && (coverImageIndex < 0 || coverImageIndex >= images.length)) {
    throw new AppError("cover_image_index is invalid", 400);
  }
  const coverImage = images.length
    ? images[coverImageIndex !== null ? coverImageIndex : 0]
    : null;

  const slug = toSlug(payload.name);

  return productRepository.create({
    name: payload.name,
    slug,
    sku: payload.sku || null,
    variants: payload.variants || null,
    description: payload.description || null,
    content: payload.content || null,
    original_price: payload.original_price,
    price_retail: payload.price_retail,
    price_wholesale: payload.price_wholesale,
    is_flash_sale: isFlashSale,
    apply_for_wholesale: isFlashSale ? applyForWholesale : true,
    apply_for_retail: isFlashSale ? applyForRetail : true,
    flash_sale_percent: isFlashSale ? flashSalePercent : null,
    stock: payload.stock,
    category_id: payload.category_id,
    brand_id: parseOptionalId(payload.brand_id),
    brand: payload.brand || null,
    images: images.length ? JSON.stringify(images) : null,
    cover_image: coverImage,
    is_active: payload.is_active ?? true,
  });
};

const updateProduct = async (id, payload) => {
  const existing = await productRepository.findById(id);
  if (!existing) throw new AppError("Product not found", 404);

  if (payload?.category_id) {
    const category = await categoryRepository.findById(payload.category_id, { includeInactive: false });
    if (!category) throw new AppError("Invalid category_id", 400);
  }

  const nextImages =
    payload?.images !== undefined
      ? Array.isArray(payload.images)
        ? payload.images
        : []
      : parseImages(existing.images);
  if (nextImages.length > MAX_PRODUCT_IMAGES) {
    throw new AppError(`Tối đa ${MAX_PRODUCT_IMAGES} ảnh cho mỗi sản phẩm`, 400);
  }
  const coverImageIndex = parseCoverImageIndex(payload.cover_image_index);
  const existingCoverImage = existing.cover_image || null;
  const requestedCoverImage =
    payload?.cover_image !== undefined && payload.cover_image !== null && payload.cover_image !== ""
      ? String(payload.cover_image)
      : null;
  if (coverImageIndex !== null && (coverImageIndex < 0 || coverImageIndex >= nextImages.length)) {
    throw new AppError("cover_image_index is invalid", 400);
  }

  let nextCoverImage = existingCoverImage;
  if (payload?.images !== undefined) {
    nextCoverImage = nextImages.length ? nextImages[coverImageIndex !== null ? coverImageIndex : 0] : null;
  } else if (requestedCoverImage && nextImages.includes(requestedCoverImage)) {
    nextCoverImage = requestedCoverImage;
  } else if (nextCoverImage && !nextImages.includes(nextCoverImage)) {
    nextCoverImage = nextImages[0] || null;
  } else if (!nextCoverImage && nextImages.length) {
    nextCoverImage = nextImages[0];
  }

  const nextOriginalPrice = Number(
    payload?.original_price ?? existing.original_price ?? Math.min(existing.price_retail, existing.price_wholesale),
  );
  const nextRetailPrice = Number(payload?.price_retail ?? existing.price_retail);
  const nextWholesalePrice = Number(payload?.price_wholesale ?? existing.price_wholesale);
  if (nextOriginalPrice < 0 || nextRetailPrice < 0 || nextWholesalePrice < 0) {
    throw new AppError("price must be greater than or equal to 0", 400);
  }
  if (nextRetailPrice < nextOriginalPrice) {
    throw new AppError("price_retail must be greater than or equal to original_price", 400);
  }
  if (nextWholesalePrice < nextOriginalPrice) {
    throw new AppError("price_wholesale must be greater than or equal to original_price", 400);
  }
  if (nextWholesalePrice > nextRetailPrice) {
    throw new AppError("price_wholesale must be less than or equal to price_retail", 400);
  }

  const nextFlashSale =
    pick(payload, "is_flash_sale", "isFlashSale") !== undefined
      ? parseBoolean(pick(payload, "is_flash_sale", "isFlashSale"), false)
      : parseBoolean(existing.is_flash_sale, false);
  const nextApplyForWholesale =
    pick(payload, "apply_for_wholesale", "applyForWholesale") !== undefined
      ? parseBoolean(pick(payload, "apply_for_wholesale", "applyForWholesale"), false)
      : parseBoolean(existing.apply_for_wholesale, true);
  const nextApplyForRetail =
    pick(payload, "apply_for_retail", "applyForRetail") !== undefined
      ? parseBoolean(pick(payload, "apply_for_retail", "applyForRetail"), false)
      : parseBoolean(existing.apply_for_retail, true);
  const nextFlashSalePercent =
    pick(payload, "flash_sale_percent", "discountPercent") !== undefined
      ? parseNullableNumber(pick(payload, "flash_sale_percent", "discountPercent"))
      : parseNullableNumber(existing.flash_sale_percent);
  if (nextFlashSale && !nextApplyForWholesale && !nextApplyForRetail) {
    throw new AppError("Vui lòng chọn đối tượng áp dụng flash sale", 400);
  }
  if (nextFlashSale && (nextFlashSalePercent === null || nextFlashSalePercent <= 0 || nextFlashSalePercent > 100)) {
    throw new AppError("flash_sale_percent must be between 1 and 100", 400);
  }

  const nextName = payload?.name ?? existing.name;
  const nextSlug = payload?.name ? toSlug(payload.name) : existing.slug;

  const updated = await productRepository.updateById(id, {
    name: nextName,
    slug: nextSlug,
    sku: payload?.sku !== undefined ? (payload.sku || null) : existing.sku,
    variants: payload?.variants !== undefined ? (payload.variants || null) : existing.variants,
    description: payload?.description ?? existing.description,
    content: payload?.content ?? existing.content,
    original_price: nextOriginalPrice,
    price_retail: payload?.price_retail ?? existing.price_retail,
    price_wholesale: payload?.price_wholesale ?? existing.price_wholesale,
    is_flash_sale: nextFlashSale,
    apply_for_wholesale: nextFlashSale ? nextApplyForWholesale : true,
    apply_for_retail: nextFlashSale ? nextApplyForRetail : true,
    flash_sale_percent: nextFlashSale ? nextFlashSalePercent : null,
    stock: payload?.stock ?? existing.stock,
    category_id: payload?.category_id ?? existing.category_id,
    brand_id: payload?.brand_id !== undefined ? parseOptionalId(payload.brand_id) : existing.brand_id,
    brand: payload?.brand ?? existing.brand,
    images: nextImages.length ? JSON.stringify(nextImages) : null,
    cover_image: nextCoverImage,
    is_active: payload?.is_active ?? existing.is_active,
  });

  return updated;
};

const deleteProduct = async (id) => {
  const deleted = await productRepository.deleteById(id);
  if (!deleted) throw new AppError("Không tìm thấy sản phẩm", 404);
  return true;
};

const getProductStats = async () => {
  return productRepository.getProductStats();
};

module.exports = {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  toProductResponse,
  resolvePrice,
  getProductStats,
};
