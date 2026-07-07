const { Address } = require("../models");

/**
 * Tìm tất cả địa chỉ của người dùng.
 * @param {number} userId
 */
const findAllByUserId = async (userId) => {
  return Address.findAll({
    where: { user_id: userId },
    order: [
      ["is_default", "DESC"],
      ["updated_at", "DESC"],
    ],
  });
};

/**
 * Tìm một địa chỉ theo ID.
 * @param {number} id
 */
const findById = async (id) => {
  return Address.findByPk(id);
};

/**
 * Thêm địa chỉ mới.
 * @param {object} payload
 */
const create = async (payload) => {
  return Address.create(payload);
};

/**
 * Cập nhật địa chỉ.
 * @param {number} id
 * @param {object} payload
 */
const update = async (id, payload) => {
  return Address.update(payload, { where: { id } });
};

/**
 * Xóa địa chỉ.
 * @param {number} id
 */
const destroy = async (id) => {
  return Address.destroy({ where: { id } });
};

/**
 * Đặt tất cả địa chỉ khác của người dùng thành không mặc định.
 * @param {number} userId
 * @param {number} activeId
 */
const clearDefaultExcept = async (userId, activeId) => {
  return Address.update(
    { is_default: false },
    {
      where: {
        user_id: userId,
        id: { [require("sequelize").Op.ne]: activeId },
      },
    }
  );
};

module.exports = {
  findAllByUserId,
  findById,
  create,
  update,
  delete: destroy,
  clearDefaultExcept,
};
