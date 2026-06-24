const { Brand } = require("../models");
const { Op } = require("sequelize");

/**
 * Brand Repository - Thao tác Database cho Thương hiệu
 */
const findAll = async (query = {}) => {
  const { search, is_active } = query;
  const where = {};

  if (search) {
    where.name = { [Op.iLike]: `%${search}%` };
  }

  if (is_active !== undefined) {
    where.is_active = is_active;
  }

  return await Brand.findAll({
    where,
    order: [["name", "ASC"]],
  });
};

const findById = async (id) => {
  return await Brand.findByPk(id);
};

const findBySlug = async (slug) => {
  return await Brand.findOne({ where: { slug } });
};

const create = async (payload) => {
  return await Brand.create(payload);
};

const updateById = async (id, payload) => {
  const item = await findById(id);
  if (!item) return null;
  return await item.update(payload);
};

const deleteById = async (id) => {
  const item = await findById(id);
  if (!item) return false;
  await item.destroy();
  return true;
};

module.exports = {
  findAll,
  findById,
  findBySlug,
  create,
  updateById,
  deleteById,
};
