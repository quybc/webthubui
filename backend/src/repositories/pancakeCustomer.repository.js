const { PancakeCustomer } = require("../models");
const { Op } = require("sequelize");

/**
 * Tìm kiếm khách hàng theo số điện thoại
 */
const findByPhone = async (phone) => {
  if (!phone) return null;
  return PancakeCustomer.findOne({
    where: { phone },
  });
};

/**
 * Thêm mới một khách hàng
 */
const create = async (data) => {
  return PancakeCustomer.create(data);
};

/**
 * Cập nhật thông tin khách hàng bằng ID
 */
const update = async (id, data) => {
  const customer = await PancakeCustomer.findByPk(id);
  if (!customer) return null;
  return customer.update(data);
};

/**
 * Lấy thống kê số lượng khách hàng đã đồng bộ
 */
const getStats = async () => {
  const count = await PancakeCustomer.count();
  return {
    totalSynced: count,
  };
};

/**
 * Lấy danh sách khách hàng từ DB có hỗ trợ phân trang, tìm kiếm và sắp xếp
 */
const listCustomers = async ({ page = 1, limit = 20, search = "", sort_by = "", sort_order = "desc", start_date = "", end_date = "", is_active }) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.max(1, Math.min(1000, Number(limit) || 20));
  const offset = (safePage - 1) * safeLimit;
  const where = {};
  
  if (search && String(search).trim()) {
    const s = `%${String(search).trim()}%`;
    where[Op.or] = [
      { full_name: { [Op.iLike]: s } },
      { phone: { [Op.iLike]: s } },
      { email: { [Op.iLike]: s } }
    ];
  }

  if (is_active !== undefined && is_active !== "all") {
    where.is_active = is_active === "true" || is_active === true || is_active === 1;
  }

  if (start_date && end_date) {
    where.inserted_at = {
      [Op.between]: [new Date(start_date + "T00:00:00.000Z"), new Date(end_date + "T23:59:59.999Z")]
    };
  }
  
  let order = [];
  if (sort_by) {
    const field = sort_by === "order_count" ? "order_count" : (sort_by === "purchased_amount" ? "purchased_amount" : "last_order_at");
    order.push([field, sort_order.toUpperCase()]);
  } else {
    order.push(["id", "ASC"]);
  }
  
  return PancakeCustomer.findAndCountAll({
    where,
    order,
    limit: safeLimit,
    offset,
  });
};

module.exports = {
  findByPhone,
  create,
  update,
  getStats,
  listCustomers,
};
