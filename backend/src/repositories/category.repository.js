const { Op } = require("sequelize");
const { Category } = require("../models");

const buildWhere = ({ includeInactive = false, search = "", is_active } = {}) => {
  const where = {};
  if (!includeInactive) where.is_active = true;
  if (is_active === 0 || is_active === 1) where.is_active = Boolean(is_active);
  if (search) where.name = { [Op.like]: `%${search}%` };
  return where;
};

const list = async ({ includeInactive = false, search = "", page = 1, limit = 20, is_active } = {}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(1000, Math.max(1, Number(limit) || 20));
  const where = buildWhere({ includeInactive, search, is_active });
  const sequelize = require("../config/database");
  const { rows, count } = await Category.findAndCountAll({
    where,
    attributes: {
      include: [
        [
          sequelize.literal(`(
            SELECT COUNT(*)
            FROM products AS p
            WHERE p.category_id = "Category".id
          )`),
          "product_count"
        ],
        [
          sequelize.literal(`(
            SELECT COUNT(*)
            FROM categories AS c
            WHERE c.parent_id = "Category".id AND c.is_active = true
          )`),
          "child_count"
        ]
      ]
    },
    order: [["id", "DESC"]],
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

const findAll = async ({ includeInactive = false } = {}) => {
  const sequelize = require("../config/database");
  return Category.findAll({
    where: includeInactive ? {} : { is_active: true },
    attributes: {
      include: [
        [
          sequelize.literal(`(
            SELECT COUNT(*)
            FROM products AS p
            WHERE p.category_id = "Category".id
          )`),
          "product_count"
        ],
        [
          sequelize.literal(`(
            SELECT COUNT(*)
            FROM categories AS c
            WHERE c.parent_id = "Category".id AND c.is_active = true
          )`),
          "child_count"
        ]
      ]
    },
    order: [["id", "ASC"]],
  });
};

const findById = async (id, { includeInactive = false } = {}) => {
  return Category.findOne({
    where: includeInactive ? { id } : { id, is_active: true },
    include: [
      {
        model: Category,
        as: "parent",
      },
      {
        model: Category,
        as: "children",
      },
    ],
  });
};

const findBySlug = async (slug, { includeInactive = false } = {}) => {
  return Category.findOne({
    where: includeInactive ? { slug } : { slug, is_active: true },
  });
};

const create = async (payload) => {
  return Category.create(payload);
};

const updateById = async (id, payload) => {
  await Category.update(payload, { where: { id } });
  return findById(id, { includeInactive: true });
};

const deleteById = async (id) => {
  return Category.destroy({ where: { id } });
};

const findChildren = async (parentId, { includeInactive = false } = {}) => {
  const where = { parent_id: parentId };
  if (!includeInactive) {
    where.is_active = true;
  }
  return Category.findAll({ where });
};

const getCategoryStats = async () => {
  const sequelize = require("../config/database");
  
  const totalCategories = await Category.count({ where: { is_active: true } });
  const parentCategories = await Category.count({ where: { parent_id: null, is_active: true } });
  const childCategories = await Category.count({ where: { parent_id: { [Op.ne]: null }, is_active: true } });
  
  // Empty categories: categories with 0 products
  const emptyResult = await sequelize.query(
    `SELECT COUNT(*)::integer as count 
     FROM categories c 
     LEFT JOIN products p ON c.id = p.category_id 
     WHERE c.is_active = true AND p.id IS NULL`,
    { type: sequelize.QueryTypes.SELECT }
  );
  
  const emptyCategories = emptyResult[0]?.count || 0;

  return {
    totalCategories,
    parentCategories,
    childCategories,
    emptyCategories,
  };
};

module.exports = {
  list,
  findAll,
  findById,
  findBySlug,
  create,
  updateById,
  deleteById,
  findChildren,
  getCategoryStats,
};
