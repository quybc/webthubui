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

const findByPhoneNormalized = async (phoneNormalized) => {
  if (!phoneNormalized) return null;
  return PancakeCustomer.findOne({
    where: { phone_normalized: phoneNormalized },
  });
};

const findByPhoneNormalizeds = async (phoneNormalizeds) => {
  const values = Array.from(new Set((phoneNormalizeds || []).filter(Boolean)));
  if (!values.length) return [];
  return PancakeCustomer.findAll({
    where: {
      phone_normalized: {
        [Op.in]: values,
      },
    },
  });
};

const findByPancakeCustomerId = async (pancakeCustomerId) => {
  if (!pancakeCustomerId) return null;
  return PancakeCustomer.findOne({
    where: { pancake_customer_id: pancakeCustomerId },
  });
};

const findByPancakeCustomerIds = async (ids) => {
  const values = Array.from(new Set((ids || []).filter(Boolean)));
  if (!values.length) return [];
  return PancakeCustomer.findAll({
    where: {
      pancake_customer_id: {
        [Op.in]: values,
      },
    },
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
  const rows = await PancakeCustomer.findAll({
    attributes: ["sync_status", "is_approved", "phone_normalized"],
  });
  const count = rows.length;
  const stats = {
    totalSynced: count,
    staged_count: 0,
    approved_count: 0,
    merged_count: 0,
    invalid_phone_count: 0,
    duplicate_phone_count: 0,
    valid_phone_count: 0,
  };

  for (const row of rows) {
    if (row.phone_normalized) {
      stats.valid_phone_count++;
    }
    const status = String(row.sync_status || "draft");
    if (status === "merged") stats.merged_count++;
    else if (status === "approved") stats.approved_count++;
    else if (status === "invalid_phone") stats.invalid_phone_count++;
    else if (status === "duplicate_candidate") stats.duplicate_phone_count++;
    else stats.staged_count++;
  }

  return {
    ...stats,
  };
};

/**
 * Lấy danh sách khách hàng từ DB có hỗ trợ phân trang, tìm kiếm và sắp xếp
 */
const listCustomers = async ({ page = 1, limit = 20, search = "", sort_by = "", sort_order = "desc", start_date = "", end_date = "", is_active, approval_status = "all" }) => {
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

  if (approval_status && approval_status !== "all") {
    if (approval_status === "approved") {
      where.sync_status = { [Op.in]: ["approved", "merged"] };
    } else if (approval_status === "draft" || approval_status === "staged") {
      where.sync_status = "draft";
    } else if (approval_status === "invalid_phone") {
      where.sync_status = "invalid_phone";
    } else if (approval_status === "duplicate_candidate") {
      where.sync_status = "duplicate_candidate";
    }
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
  findByPhoneNormalized,
  findByPhoneNormalizeds,
  findByPancakeCustomerId,
  findByPancakeCustomerIds,
  create,
  update,
  getStats,
  listCustomers,
};
