const { Banner } = require("../models");

const listPublic = async () => {
  return Banner.findAll({
    where: { is_active: true },
    order: [
      ["order_index", "ASC"],
      ["id", "ASC"],
    ],
    limit: 5,
  });
};

const listAll = async () => {
  return Banner.findAll({
    order: [
      ["order_index", "ASC"],
      ["id", "ASC"],
    ],
  });
};

const countActive = async () => {
  return Banner.count({ where: { is_active: true } });
};

const createMany = async (rows) => {
  return Banner.bulkCreate(rows);
};

const findById = async (id) => {
  return Banner.findByPk(id);
};

const updateById = async (id, payload) => {
  await Banner.update(payload, { where: { id } });
  return findById(id);
};

const deleteById = async (id) => {
  return Banner.destroy({ where: { id } });
};

module.exports = {
  listPublic,
  listAll,
  countActive,
  createMany,
  findById,
  updateById,
  deleteById,
};
