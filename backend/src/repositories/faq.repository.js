const { FAQ } = require("../models");

/**
 * FAQ Repository - Thao tác Database trực tiếp
 */
const listPublic = async () => {
  return await FAQ.findAll({
    where: { is_active: true },
    order: [["created_at", "ASC"]],
  });
};

const listAll = async () => {
  return await FAQ.findAll({
    order: [["created_at", "DESC"]],
  });
};

const findById = async (id) => {
  return await FAQ.findByPk(id);
};

const create = async (payload) => {
  return await FAQ.create(payload);
};

const updateById = async (id, payload) => {
  const [updated] = await FAQ.update(payload, { where: { id } });
  if (updated) return await findById(id);
  return null;
};

const deleteById = async (id) => {
  return await FAQ.destroy({ where: { id } });
};

module.exports = {
  listPublic,
  listAll,
  findById,
  create,
  updateById,
  deleteById,
};
