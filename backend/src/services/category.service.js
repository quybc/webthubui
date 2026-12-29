const categoryRepository = require("../repositories/category.repository");
const AppError = require("../utils/appError");
const { buildCategoryTree } = require("../utils/categoryTree");
const { ROLES } = require("../utils/constants");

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

const listCategories = async (query, requester) => {
  const page = Number(query?.page || 1);
  const limit = Number(query?.limit || 20);
  const search = String(query?.search || "").trim();
  const parsedActive =
    query?.is_active === undefined || query?.is_active === ""
      ? undefined
      : Number(query?.is_active);
  const includeInactive =
    (requester?.role === ROLES.ADMIN || requester?.role === "admin") &&
    (query?.include_inactive === "1" || parsedActive !== undefined);

  const result = await categoryRepository.list({
    page,
    limit,
    search,
    includeInactive,
    is_active: parsedActive,
  });

  return {
    items: result.rows,
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.count,
      totalPages: Math.max(1, Math.ceil(result.count / result.limit)),
    },
  };
};

const getCategoryTree = async () => {
  const categories = await categoryRepository.findAll({ includeInactive: false });
  return buildCategoryTree(categories.map((c) => c.toJSON()));
};

const getCategory = async (id) => {
  const category = await categoryRepository.findById(id);
  if (!category) throw new AppError("Category not found", 404);
  return category;
};

const createCategory = async (payload) => {
  if (!payload?.name || String(payload.name).trim().length < 2) {
    throw new AppError("name is required and must be at least 2 characters", 400);
  }

  const slug = toSlug(payload.name);
  if (!slug) throw new AppError("name is invalid for slug generation", 400);

  const existingBySlug = await categoryRepository.findBySlug(slug, { includeInactive: true });
  if (existingBySlug) {
    if (!existingBySlug.is_active) {
      return categoryRepository.updateById(existingBySlug.id, {
        is_active: true,
        name: String(payload.name).trim(),
      });
    }
    throw new AppError(`Danh mục "${existingBySlug.name}" đã tồn tại`, 400);
  }

  let level = 1;
  let parent_id = payload.parent_id || null;

  if (parent_id) {
    const parent = await categoryRepository.findById(parent_id, { includeInactive: false });
    if (!parent) throw new AppError("Parent category not found", 404);
    level = parent.level + 1;
    if (level > 3) throw new AppError("Category level cannot exceed 3", 400);
  }

  return categoryRepository.create({
    name: payload.name,
    slug,
    parent_id,
    level,
    description: payload.description || null,
    is_active: true,
  });
};

const updateCategoryAndDescendantsStatus = async (categoryId, is_active) => {
  const { Product } = require("../models");
  // 1. Cập nhật trạng thái cho tất cả sản phẩm thuộc danh mục hiện tại
  await Product.update({ is_active }, { where: { category_id: categoryId } });

  // 2. Tìm tất cả danh mục con (bao gồm cả danh mục con đang bị ẩn)
  const children = await categoryRepository.findChildren(categoryId, { includeInactive: true });
  for (const child of children) {
    // Cập nhật trạng thái của danh mục con
    await categoryRepository.updateById(child.id, { is_active });
    // Cập nhật đệ quy cho danh mục con và các sản phẩm của nó
    await updateCategoryAndDescendantsStatus(child.id, is_active);
  }
};

const updateCategory = async (id, payload) => {
  const existing = await categoryRepository.findById(id, { includeInactive: true });
  if (!existing) throw new AppError("Category not found", 404);

  const next = {
    name: payload?.name ?? existing.name,
    slug: payload?.name ? toSlug(payload.name) : existing.slug,
    description: payload?.description ?? existing.description,
    parent_id: payload?.parent_id !== undefined ? payload.parent_id : existing.parent_id,
    is_active: payload?.is_active !== undefined ? payload.is_active : existing.is_active,
  };
  if (!next.slug) throw new AppError("name is invalid for slug generation", 400);

  // Handle parent change logic
  if (next.parent_id !== existing.parent_id) {
    if (Number(next.parent_id) === Number(id)) {
      throw new AppError("Category cannot be its own parent", 400);
    }

    if (next.parent_id) {
      const parent = await categoryRepository.findById(next.parent_id, { includeInactive: false });
      if (!parent) throw new AppError("Parent category not found", 404);

      // Check circular reference: Parent cannot be a child of current category
      // Simple check: traverse up from new parent, if we hit current id -> circular
      let current = parent;
      while (current.parent_id) {
        if (Number(current.parent_id) === Number(id)) {
          throw new AppError("Circular reference detected", 400);
        }
        current = await categoryRepository.findById(current.parent_id, { includeInactive: false });
      }

      next.level = parent.level + 1;
    } else {
      next.level = 1;
    }

    if (next.level > 3) throw new AppError("Category level cannot exceed 3", 400);
  } else {
    next.level = existing.level;
  }

  const updated = await categoryRepository.updateById(id, next);

  if (existing.is_active !== next.is_active) {
    await updateCategoryAndDescendantsStatus(id, next.is_active);
  }

  if (existing.level !== next.level) {
    await updateChildrenLevels(id, next.level);
  }

  return updated;
};

const updateChildrenLevels = async (parentId, parentLevel) => {
  const children = await categoryRepository.findChildren(parentId);
  for (const child of children) {
    const nextLevel = parentLevel + 1;
    if (nextLevel > 3) throw new AppError("Category level cannot exceed 3", 400);
    await categoryRepository.updateById(child.id, { level: nextLevel });
    await updateChildrenLevels(child.id, nextLevel);
  }
};

const deleteCategory = async (id) => {
  const existing = await categoryRepository.findById(id, { includeInactive: true });
  if (!existing) throw new AppError("Không tìm thấy danh mục", 404);

  const children = await categoryRepository.findChildren(id, { includeInactive: true });
  if (children.length > 0) {
    throw new AppError("Không thể xóa danh mục đang có danh mục con", 400);
  }

  const { Product } = require("../models");
  const productCount = await Product.count({ where: { category_id: id } });
  if (productCount > 0) {
    throw new AppError(
      `Danh mục đang có ${productCount} sản phẩm, vui lòng xóa hoặc chuyển sản phẩm trước khi xóa danh mục`,
      400
    );
  }

  const deleted = await categoryRepository.deleteById(id);
  if (!deleted) throw new AppError("Không tìm thấy danh mục", 404);

  return true;
};

const getCategoryStats = async () => {
  return categoryRepository.getCategoryStats();
};

module.exports = {
  listCategories,
  getCategoryTree,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryStats,
};
