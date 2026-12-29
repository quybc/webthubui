const { Op } = require("sequelize");
const { Product, ProductVariant, Category, Brand } = require("../models");
const logger = require("../utils/logger");
let dbConnectionVerified = false;

const ensureDatabaseConnection = async () => {
  if (dbConnectionVerified) return;
  await Product.sequelize.authenticate();
  dbConnectionVerified = true;
};

const list = async ({
  page = 1,
  limit = 20,
  search = "",
  category_id,
  category_ids,
  brand_id,
  brand_ids,
  min_price,
  max_price,
  includeInactive = false,
  is_active,
  is_flash_sale,
  apply_for_retail,
  apply_for_wholesale,
  sort_by,
} = {}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {};
  if (!includeInactive) where.is_active = true;
  if (is_active === 0 || is_active === 1) where.is_active = Boolean(is_active);
  if (is_flash_sale !== undefined && is_flash_sale !== "") {
    where.is_flash_sale = Boolean(Number(is_flash_sale));
    if (where.is_flash_sale) {
      where.flash_sale_percent = { [Op.gt]: 0 };
    }
  }
  if (apply_for_retail !== undefined) where.apply_for_retail = Boolean(apply_for_retail);
  if (apply_for_wholesale !== undefined) where.apply_for_wholesale = Boolean(apply_for_wholesale);
  
  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { sku: { [Op.iLike]: `%${search}%` } },
    ];
  }
  // Ưu tiên category_ids (mảng) nếu có, fallback sang category_id (đơn)
  if (Array.isArray(category_ids) && category_ids.length > 0) {
    where.category_id = { [Op.in]: category_ids.map(Number) };
  } else if (category_id) {
    where.category_id = Number(category_id);
  }

  if (Array.isArray(brand_ids) && brand_ids.length > 0) {
    where.brand_id = { [Op.in]: brand_ids.map(Number) };
  } else if (brand_id) {
    where.brand_id = Number(brand_id);
  }

  if (min_price !== undefined && min_price !== "") {
    where.price_retail = { ...(where.price_retail || {}), [Op.gte]: Number(min_price) };
  }
  if (max_price !== undefined && max_price !== "") {
    where.price_retail = { ...(where.price_retail || {}), [Op.lte]: Number(max_price) };
  }

  let order = [["id", "DESC"]];
  if (sort_by === "price_asc") {
    order = [["price_retail", "ASC"]];
  } else if (sort_by === "price_desc") {
    order = [["price_retail", "DESC"]];
  } else if (sort_by === "newest") {
    order = [["createdAt", "DESC"]];
  } else if (sort_by === "bestseller") {
    order = [["id", "ASC"]];
  }

  const { rows, count } = await Product.findAndCountAll({
    where,
    include: [{ model: Category }, { model: Brand }, { model: ProductVariant, as: "ProductVariants" }],
    order,
    offset: (safePage - 1) * safeLimit,
    limit: safeLimit,
  });
  return {
    rows,
    count,
    page: safePage,
    limit: safeLimit,
  };
};

const findById = async (id) => {
  logger.info("product.repository.findById.start", { id });
  try {
    await ensureDatabaseConnection();
    logger.info("product.repository.findById.query", {
      query: "Product.findByPk",
      where: { id },
      include: ["Category"],
    });
    const product = await Product.findByPk(id, { include: [{ model: Category }, { model: Brand }, { model: ProductVariant, as: "ProductVariants" }] });
    logger.info("product.repository.findById.result", {
      id,
      found: Boolean(product),
    });
    return product;
  } catch (err) {
    logger.error("product.repository.findById.error", {
      id,
      error: err.message,
    });
    throw err;
  }
};

const findBySlug = async (slug) => {
  logger.info("product.repository.findBySlug.start", { slug });
  try {
    await ensureDatabaseConnection();
    logger.info("product.repository.findBySlug.query", {
      query: "Product.findOne",
      where: { slug },
    });
    const product = await Product.findOne({
      where: { slug },
      include: [{ model: Category }, { model: Brand }, { model: ProductVariant, as: "ProductVariants" }],
    });
    logger.info("product.repository.findBySlug.result", {
      slug,
      found: Boolean(product),
    });
    return product;
  } catch (err) {
    logger.error("product.repository.findBySlug.error", {
      slug,
      error: err.message,
    });
    throw err;
  }
};

const create = async (payload) => {
  return Product.create(payload);
};

const updateById = async (id, payload) => {
  await Product.update(payload, { where: { id } });
  return findById(id);
};

const deleteById = async (id) => {
  const { OrderItem, Order, CartItem } = require("../models");
  const AppError = require("../utils/appError");

  return Product.sequelize.transaction(async (t) => {
    const existing = await Product.findByPk(id, { transaction: t });
    if (!existing) return 0;

    const orderItems = await OrderItem.findAll({
      where: { product_id: id },
      attributes: ["id", "order_id"],
      include: [{ model: Order, attributes: ["id", "deleted_at"], required: false }],
      transaction: t,
    });

    const activeOrderItems = orderItems.filter((item) => item.Order && !item.Order.deleted_at);
    if (activeOrderItems.length > 0) {
      if (!existing.is_active) {
        throw new AppError(
          "Sản phẩm này đang nằm trong đơn hàng chưa xóa nên chỉ có thể ẩn, không thể xóa vĩnh viễn",
          400
        );
      }
      await existing.update({ is_active: false }, { transaction: t });
      return 1;
    }

    const deletedOrderItemIds = orderItems.map((item) => item.id);
    if (deletedOrderItemIds.length > 0) {
      await OrderItem.destroy({ where: { id: { [Op.in]: deletedOrderItemIds } }, transaction: t });
    }

    await CartItem.destroy({ where: { product_id: id }, transaction: t });
    await ProductVariant.destroy({ where: { product_id: id }, transaction: t });
    await Product.destroy({ where: { id }, transaction: t });
    return 1;
  });
};

const getProductOrderStats = async (productIds) => {
  if (!productIds || !productIds.length) return [];
  const sequelize = require("../config/database");
  const results = await sequelize.query(
    `SELECT 
       product_id,
       COALESCE(SUM(CASE WHEN o.status = 'completed' THEN oi.quantity ELSE 0 END), 0)::integer as sold_quantity,
       COALESCE(SUM(CASE WHEN o.status IN ('pending', 'confirmed', 'shipping') THEN oi.quantity ELSE 0 END), 0)::integer as reserved_quantity,
       COALESCE(SUM(CASE WHEN o.status = 'completed' THEN oi.subtotal ELSE 0 END), 0)::numeric as revenue
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     WHERE oi.product_id IN (:productIds)
     GROUP BY product_id`,
    {
      replacements: { productIds },
      type: sequelize.QueryTypes.SELECT
    }
  );
  return results;
};

const getProductWishlistCounts = async (productIds) => {
  if (!productIds || !productIds.length) return [];
  const sequelize = require("../config/database");
  return sequelize.query(
    `SELECT product_id, COUNT(*)::integer as wishlist_count
     FROM wishlists
     WHERE product_id IN (:productIds)
     GROUP BY product_id`,
    {
      replacements: { productIds },
      type: sequelize.QueryTypes.SELECT,
    }
  );
};

const getProductStats = async () => {
  const totalProducts = await Product.count();
  const activeProducts = await Product.count({ where: { is_active: true } });
  const hiddenProducts = await Product.count({ where: { is_active: false } });
  const outOfStock = await Product.count({ where: { stock: 0 } });
  const lowStock = await Product.count({
    where: {
      stock: {
        [Op.gt]: 0,
        [Op.lte]: 10
      }
    }
  });
  const flashSaleProducts = await Product.count({ where: { is_flash_sale: true } });

  return {
    totalProducts,
    activeProducts,
    hiddenProducts,
    outOfStock,
    lowStock,
    flashSaleProducts
  };
};

const getLowStockProducts = async (limit = 5) => {
  return Product.findAll({
    where: {
      stock: {
        [Op.lte]: 10
      },
      is_active: true
    },
    order: [["stock", "ASC"]],
    limit
  });
};

module.exports = {
  list,
  findById,
  findBySlug,
  create,
  updateById,
  deleteById,
  getProductOrderStats,
  getProductWishlistCounts,
  getProductStats,
  getLowStockProducts,
};


