const { Op } = require("sequelize");
const { sequelize, PancakeProductStaging, PancakeProductCategoryMapping, Product, ProductVariant, Category, PancakeSyncTask } = require("../models");
const pancakeConfigRepository = require("../repositories/pancakeConfig.repository");
const pancakeSyncTaskRepository = require("../repositories/pancakeSyncTask.repository");
const AppError = require("../utils/appError");

const PAGE_LIMIT = 30;
const PRODUCT_TASK_TYPE = "products";

const parseJson = (value, fallback) => {
  try {
    return JSON.parse(String(value || ""));
  } catch (_err) {
    return fallback;
  }
};

const toSlug = (text) => String(text || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/đ/g, "d")
  .replace(/Đ/g, "D")
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9\s-]/g, "")
  .replace(/\s+/g, "-")
  .replace(/-+/g, "-")
  .replace(/^-|-$/g, "");

const buildUrl = ({ apiUrl, shopId, path, params = {} }) => {
  const base = String(apiUrl || "https://pos.pages.fm/api/v1").trim().replace(/\/+$/, "");
  const url = new URL(`${base}/shops/${shopId}/${path}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
};

const getConfigOrThrow = async (override = null) => {
  if (override?.shop_id && override?.api_key) {
    return {
      shop_id: override.shop_id,
      api_key: override.api_key,
      api_url: override.api_url || "https://pos.pages.fm/api/v1",
    };
  }
  const config = await pancakeConfigRepository.getConfig();
  if (!config || !config.shop_id || !config.api_key) {
    throw new AppError("Pancake chua duoc cau hinh. Vui long cau hinh truoc khi dong bo san pham.", 400);
  }
  return config;
};

const fetchPancakeProductsPage = async ({ page = 1, limit = PAGE_LIMIT, configOverride = null }) => {
  const config = await getConfigOrThrow(configOverride);
  const response = await fetch(buildUrl({
    apiUrl: config.api_url,
    shopId: config.shop_id,
    path: "products",
    params: { api_key: config.api_key, page, page_size: limit },
  }));
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) {
    throw new Error(result.message || `Pancake products API tra ve HTTP ${response.status}`);
  }
  return {
    products: Array.isArray(result.data) ? result.data : [],
    page: Number(result.page_number || page),
    page_size: Number(result.page_size || limit),
    total_pages: Number(result.total_pages || 1),
    total_entries: Number(result.total_entries || result.total || 0),
  };
};

const fetchPancakeWarehouses = async (configOverride = null) => {
  const config = await getConfigOrThrow(configOverride);
  const response = await fetch(buildUrl({
    apiUrl: config.api_url,
    shopId: config.shop_id,
    path: "warehouses",
    params: { api_key: config.api_key },
  }));
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) return [];
  return Array.isArray(result.data) ? result.data : [];
};

const pickSourceCategory = (product) => {
  const categories = Array.isArray(product.categories) ? product.categories : [];
  const category = categories[0] || product.category || product.product_category || null;
  const id = category?.id ?? product.category_id ?? product.product_category_id ?? null;
  const name = category?.name ?? product.category_name ?? "";
  return {
    id: id !== null && id !== undefined ? String(id) : null,
    name: String(name || "").trim() || null,
  };
};

const extractImages = (product, variations) => {
  const urls = [];
  const push = (value) => {
    if (!value) return;
    if (Array.isArray(value)) value.forEach(push);
    else if (typeof value === "string" && /^https?:\/\//i.test(value) && !urls.includes(value)) urls.push(value);
    else if (typeof value === "object") push(value.url || value.image_url || value.src);
  };
  push(product.images);
  push(product.image);
  push(product.image_url);
  variations.forEach((variation) => {
    push(variation.images);
    push(variation.image);
    push(variation.image_url);
  });
  return urls.slice(0, 5);
};

const stockFromVariation = (variation) => {
  const warehouses = Array.isArray(variation.variations_warehouses) ? variation.variations_warehouses : [];
  const warehouseStock = warehouses.reduce((sum, row) => {
    const value = row.actual_remain_quantity ?? row.remain_quantity ?? row.quantity ?? 0;
    return sum + Math.max(0, Number(value) || 0);
  }, 0);
  if (warehouses.length) return warehouseStock;
  return Math.max(0, Number(variation.remain_quantity ?? variation.quantity ?? 0) || 0);
};

const normalizeVariation = (product, variation, index) => {
  const fields = Array.isArray(variation.fields) ? variation.fields : [];
  const optionValues = fields.map((field) => ({
    name: String(field.name || field.key || "").trim(),
    value: String(field.value || field.keyValue || "").trim(),
  })).filter((item) => item.name || item.value);
  const retail = Number(variation.retail_price ?? product.retail_price ?? product.price ?? 0) || 0;
  const hidden = Boolean(variation.is_hidden || variation.hidden || variation.is_removed || variation.removed || variation.is_locked || variation.locked);
  return {
    pancake_variation_id: String(variation.id || variation.variation_id || `${product.id}:${index}`),
    sku: String(variation.display_id || variation.sku || variation.barcode || variation.id || "").trim() || null,
    barcode: String(variation.barcode || "").trim() || null,
    option_values: optionValues,
    retail_price: Math.max(0, retail),
    stock: stockFromVariation(variation),
    is_active: !hidden,
  };
};

const normalizeProduct = (product) => {
  const variationsRaw = Array.isArray(product.variations) && product.variations.length
    ? product.variations
    : [{ ...product, id: product.id || product.product_id }];
  const variations = variationsRaw.map((variation, index) => normalizeVariation(product, variation, index));
  const activeVariations = variations.filter((variation) => variation.is_active);
  const sourceCategory = pickSourceCategory(product);
  const retailPrices = activeVariations.map((variation) => variation.retail_price).filter((price) => price > 0);
  const images = extractImages(product, variationsRaw);
  return {
    pancake_product_id: String(product.id || product.product_id || "").trim(),
    name: String(product.name || product.display_name || "San pham Pancake").trim(),
    source_category_id: sourceCategory.id,
    source_category_name: sourceCategory.name,
    variation_count: variations.length,
    active_variation_count: activeVariations.length,
    retail_price_min: retailPrices.length ? Math.min(...retailPrices) : 0,
    stock_total: activeVariations.reduce((sum, variation) => sum + variation.stock, 0),
    images,
    variations,
    raw: product,
  };
};

const resolveStagingStatus = async (normalized) => {
  if (!normalized.source_category_id) return { status: "error", note: "San pham Pancake chua co danh muc nguon" };
  const mapping = await PancakeProductCategoryMapping.findOne({
    where: { source_category_id: normalized.source_category_id, is_active: true },
  });
  if (!mapping) return { status: "pending_mapping", note: "Chua map danh muc Pancake sang danh muc web" };
  if (!normalized.active_variation_count) return { status: "error", note: "Khong co bien the dang ban" };
  if (normalized.retail_price_min <= 0) return { status: "error", note: "Gia ban le khong hop le" };
  return { status: "ready", note: null };
};

const upsertStagingProduct = async (rawProduct) => {
  const normalized = normalizeProduct(rawProduct);
  if (!normalized.pancake_product_id) return { skipped: true, reason: "missing_pancake_product_id" };
  const status = await resolveStagingStatus(normalized);
  const existing = await PancakeProductStaging.findOne({
    where: { pancake_product_id: normalized.pancake_product_id },
  });
  const payload = {
    pancake_product_id: normalized.pancake_product_id,
    name: normalized.name,
    source_category_id: normalized.source_category_id,
    source_category_name: normalized.source_category_name,
    variation_count: normalized.variation_count,
    active_variation_count: normalized.active_variation_count,
    retail_price_min: normalized.retail_price_min,
    stock_total: normalized.stock_total,
    status: existing?.status === "published" ? "published" : status.status,
    sync_note: status.note,
    raw_payload: JSON.stringify({ ...normalized.raw, __normalized: { variations: normalized.variations, images: normalized.images } }),
    last_fetched_at: new Date(),
  };
  if (existing) {
    await existing.update(payload);
    return { inserted: false, row: existing };
  }
  const row = await PancakeProductStaging.create(payload);
  return { inserted: true, row };
};

const listStagedProducts = async ({ page = 1, limit = 20, status = "all", search = "" }) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {};
  if (status && status !== "all") where.status = status;
  if (search) where.name = { [Op.iLike]: `%${search}%` };
  const result = await PancakeProductStaging.findAndCountAll({
    where,
    include: [{ model: Product }],
    order: [["updated_at", "DESC"]],
    offset: (safePage - 1) * safeLimit,
    limit: safeLimit,
  });
  const stats = await getProductSyncStats();
  return {
    items: result.rows.map((row) => {
      const raw = parseJson(row.raw_payload, {});
      return {
        id: row.id,
        pancake_product_id: row.pancake_product_id,
        mapped_product_id: row.mapped_product_id,
        name: row.name,
        source_category_id: row.source_category_id,
        source_category_name: row.source_category_name,
        variation_count: row.variation_count,
        active_variation_count: row.active_variation_count,
        retail_price_min: Number(row.retail_price_min || 0),
        stock_total: row.stock_total,
        status: row.status,
        sync_note: row.sync_note,
        images: raw.__normalized?.images || [],
        updated_at: row.updatedAt,
      };
    }),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: result.count,
      totalPages: Math.max(1, Math.ceil(result.count / safeLimit)),
    },
    stats,
  };
};

const getProductSyncStats = async () => {
  const rows = await PancakeProductStaging.findAll({
    attributes: ["status", [sequelize.fn("COUNT", sequelize.col("id")), "count"]],
    group: ["status"],
    raw: true,
  });
  const stats = { total: 0, ready: 0, pending_mapping: 0, published: 0, error: 0 };
  rows.forEach((row) => {
    const count = Number(row.count || 0);
    stats.total += count;
    stats[row.status] = count;
  });
  return stats;
};

const listCategoryMappings = async () => {
  const mappings = await PancakeProductCategoryMapping.findAll({
    include: [{ model: Category, attributes: ["id", "name", "slug"] }],
    order: [["source_category_name", "ASC"]],
  });
  const sourceCategories = await PancakeProductStaging.findAll({
    attributes: ["source_category_id", "source_category_name"],
    where: { source_category_id: { [Op.ne]: null } },
    group: ["source_category_id", "source_category_name"],
    raw: true,
  });
  return {
    mappings,
    source_categories: sourceCategories,
  };
};

const saveCategoryMappings = async (items) => {
  if (!Array.isArray(items)) throw new AppError("Danh sach mapping khong hop le", 400);
  const saved = [];
  for (const item of items) {
    const sourceCategoryId = String(item.source_category_id || "").trim();
    const categoryId = Number(item.category_id);
    if (!sourceCategoryId || !categoryId) continue;
    const category = await Category.findByPk(categoryId);
    if (!category) throw new AppError(`Danh muc web ${categoryId} khong ton tai`, 400);
    if (category.parent_id || Number(category.level || 1) !== 1) {
      throw new AppError("Chi duoc map danh muc Pancake vao danh muc cha cap 1 cua web", 400);
    }
    const [mapping] = await PancakeProductCategoryMapping.findOrCreate({
      where: { source_category_id: sourceCategoryId },
      defaults: {
        source_category_id: sourceCategoryId,
        source_category_name: item.source_category_name || null,
        category_id: categoryId,
        is_active: item.is_active !== false,
      },
    });
    await mapping.update({
      source_category_name: item.source_category_name || mapping.source_category_name,
      category_id: categoryId,
      is_active: item.is_active !== false,
    });
    saved.push(mapping);
  }
  return { saved_count: saved.length, mappings: saved };
};

const approveProduct = async (stagingId) => {
  const staging = await PancakeProductStaging.findByPk(stagingId);
  if (!staging) throw new AppError("Khong tim thay san pham staging", 404);
  const raw = parseJson(staging.raw_payload, {});
  const normalized = normalizeProduct(raw);
  const mapping = staging.source_category_id
    ? await PancakeProductCategoryMapping.findOne({ where: { source_category_id: staging.source_category_id, is_active: true } })
    : null;
  if (!mapping) throw new AppError("San pham chua duoc map danh muc", 400);
  if (!normalized.active_variation_count) throw new AppError("San pham khong co bien the dang ban", 400);
  if (normalized.retail_price_min <= 0) throw new AppError("Gia ban le khong hop le", 400);

  const images = normalized.images;
  const stockTotal = normalized.variations.filter((item) => item.is_active).reduce((sum, item) => sum + item.stock, 0);
  const product = await sequelize.transaction(async (transaction) => {
    let row = staging.mapped_product_id ? await Product.findByPk(staging.mapped_product_id, { transaction }) : null;
    if (!row) {
      row = await Product.findOne({ where: { pancake_product_id: staging.pancake_product_id }, transaction });
    }
    const payload = {
      source: "PANCAKE",
      pancake_product_id: staging.pancake_product_id,
      pancake_last_synced_at: new Date(),
      sku: normalized.variations[0]?.sku || null,
      original_price: 0,
      price_retail: normalized.retail_price_min,
      price_wholesale: row ? row.price_wholesale : normalized.retail_price_min,
      stock: stockTotal,
      category_id: mapping.category_id,
      images: images.length ? JSON.stringify(images) : row?.images || null,
      cover_image: images[0] || row?.cover_image || null,
      is_active: normalized.active_variation_count > 0,
    };
    if (row) {
      await row.update(payload, { transaction });
    } else {
      row = await Product.create({
        ...payload,
        name: normalized.name,
        slug: `${toSlug(normalized.name) || "pancake-product"}-${staging.pancake_product_id}`,
        variants: null,
        description: null,
        content: null,
        brand: null,
        brand_id: null,
        is_flash_sale: false,
        apply_for_wholesale: true,
        apply_for_retail: true,
        flash_sale_percent: null,
      }, { transaction });
    }

    const activeVariationIds = [];
    for (const variation of normalized.variations) {
      activeVariationIds.push(variation.pancake_variation_id);
      const existing = await ProductVariant.findOne({
        where: { pancake_variation_id: variation.pancake_variation_id },
        transaction,
      });
      const variantPayload = {
        product_id: row.id,
        pancake_variation_id: variation.pancake_variation_id,
        sku: variation.sku,
        barcode: variation.barcode,
        option_values: JSON.stringify(variation.option_values),
        retail_price: variation.retail_price,
        stock: variation.stock,
        is_active: variation.is_active,
        last_synced_at: new Date(),
      };
      if (existing) await existing.update(variantPayload, { transaction });
      else await ProductVariant.create(variantPayload, { transaction });
    }
    await ProductVariant.update(
      { is_active: false, stock: 0, last_synced_at: new Date() },
      {
        where: {
          product_id: row.id,
          pancake_variation_id: { [Op.notIn]: activeVariationIds },
        },
        transaction,
      },
    );
    await staging.update({
      mapped_product_id: row.id,
      status: "published",
      sync_note: null,
      last_approved_at: new Date(),
    }, { transaction });
    return row;
  });
  return product;
};

const bulkApproveProducts = async (ids) => {
  if (!Array.isArray(ids) || !ids.length) throw new AppError("Vui long chon san pham can duyet", 400);
  const result = { success_count: 0, fail_count: 0, errors: [] };
  for (const id of ids) {
    try {
      await approveProduct(id);
      result.success_count += 1;
    } catch (err) {
      result.fail_count += 1;
      result.errors.push({ id, message: err.message });
    }
  }
  return result;
};

const buildTaskResponse = (task) => {
  if (!task) return null;
  const summary = typeof task.summary_stats === "string" ? parseJson(task.summary_stats, {}) : task.summary_stats || {};
  const errors = typeof task.error_log === "string" ? parseJson(task.error_log, []) : task.error_log || [];
  return {
    taskId: task.task_id,
    task_type: task.task_type,
    status: task.status,
    total_pages: task.total_pages,
    current_page: task.current_page,
    processed: task.processed,
    inserted: task.inserted,
    updated: task.updated,
    skipped: task.skipped,
    has_more: task.has_more,
    errors,
    summary_stats: summary,
    last_checkpoint_at: task.last_checkpoint_at,
  };
};

const runProductSyncTask = async (taskId) => {
  let task = await pancakeSyncTaskRepository.findByTaskId(taskId);
  if (!task || task.status !== "running") return;
  try {
    let page = Math.max(1, Number(task.current_page || 0) + 1);
    let totalPages = Number(task.total_pages || 0) || 1;
    while (page <= totalPages) {
      task = await pancakeSyncTaskRepository.findByTaskId(taskId);
      if (!task || task.status !== "running") return;
      const result = await fetchPancakeProductsPage({ page, limit: PAGE_LIMIT });
      totalPages = result.total_pages || totalPages;
      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      const errors = Array.isArray(task.error_log) ? task.error_log : [];
      for (const rawProduct of result.products) {
        try {
          const saved = await upsertStagingProduct(rawProduct);
          if (saved.skipped) skipped += 1;
          else if (saved.inserted) inserted += 1;
          else updated += 1;
        } catch (err) {
          skipped += 1;
          errors.push(err.message);
        }
      }
      await pancakeSyncTaskRepository.updateByTaskId(taskId, {
        current_page: page,
        total_pages: totalPages,
        processed: Number(task.processed || 0) + result.products.length,
        inserted: Number(task.inserted || 0) + inserted,
        updated: Number(task.updated || 0) + updated,
        skipped: Number(task.skipped || 0) + skipped,
        has_more: page < totalPages,
        error_log: errors.slice(-100),
        summary_stats: await getProductSyncStats(),
        last_checkpoint_at: new Date(),
      });
      page += 1;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    task = await pancakeSyncTaskRepository.findByTaskId(taskId);
    if (task?.status === "running") {
      await pancakeSyncTaskRepository.updateByTaskId(taskId, {
        status: "completed",
        has_more: false,
        summary_stats: await getProductSyncStats(),
        last_checkpoint_at: new Date(),
      });
    }
  } catch (err) {
    task = await pancakeSyncTaskRepository.findByTaskId(taskId);
    await pancakeSyncTaskRepository.updateByTaskId(taskId, {
      status: "failed",
      has_more: false,
      error_log: [...(Array.isArray(task?.error_log) ? task.error_log : []), err.message].slice(-100),
      last_checkpoint_at: new Date(),
    }).catch(() => {});
  }
};

const startProductSync = async () => {
  await getConfigOrThrow();
  const activeTask = await pancakeSyncTaskRepository.findLatestActive(PRODUCT_TASK_TYPE);
  if (activeTask) return { task_id: activeTask.task_id };
  const taskId = `pancake-products-${Date.now()}`;
  await pancakeSyncTaskRepository.create({
    task_id: taskId,
    task_type: PRODUCT_TASK_TYPE,
    status: "running",
    current_page: 0,
    total_pages: 0,
    processed: 0,
    inserted: 0,
    updated: 0,
    skipped: 0,
    has_more: true,
    summary_stats: {},
    error_log: [],
  });
  runProductSyncTask(taskId).catch(() => {});
  return { task_id: taskId };
};

const initIntervalJobs = () => {
  setInterval(() => {
    startProductSync().catch(() => {});
  }, 3600 * 1000);
};

const getProductSyncTask = async (taskId) => {
  const task = await pancakeSyncTaskRepository.findByTaskId(taskId);
  if (!task || task.task_type !== PRODUCT_TASK_TYPE) throw new AppError("Khong tim thay tac vu dong bo san pham", 404);
  return buildTaskResponse(task);
};

const getActiveProductSyncTask = async () => {
  const task = await pancakeSyncTaskRepository.findLatestActive(PRODUCT_TASK_TYPE);
  return buildTaskResponse(task);
};

const testProductConnection = async (configOverride = null) => {
  const firstPage = await fetchPancakeProductsPage({ page: 1, limit: PAGE_LIMIT, configOverride });
  const warehouses = await fetchPancakeWarehouses(configOverride);
  return {
    connected: true,
    products_ok: true,
    warehouses_ok: warehouses.length > 0,
    product_total: firstPage.total_entries,
    total_pages: firstPage.total_pages,
    warehouse_count: warehouses.length,
  };
};

module.exports = {
  listStagedProducts,
  startProductSync,
  getProductSyncTask,
  getActiveProductSyncTask,
  approveProduct,
  bulkApproveProducts,
  listCategoryMappings,
  saveCategoryMappings,
  testProductConnection,
  initIntervalJobs,
  PRODUCT_TASK_TYPE,
};
