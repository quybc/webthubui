const { Op } = require("sequelize");
const { CustomerMaster } = require("../models");

const parseTags = (value) => {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(String(value || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
};

const stringifyTags = (value) => JSON.stringify(Array.isArray(value) ? value : []);

const findByPhoneNormalized = async (phoneNormalized) => {
  if (!phoneNormalized) return null;
  const row = await CustomerMaster.findOne({ where: { phone_normalized: phoneNormalized } });
  if (!row) return null;
  row.setDataValue("customer_tags", parseTags(row.customer_tags));
  return row;
};

const findByPhone = async (phone) => {
  if (!phone) return null;
  const row = await CustomerMaster.findOne({ where: { phone } });
  if (!row) return null;
  row.setDataValue("customer_tags", parseTags(row.customer_tags));
  return row;
};

const findById = async (id) => {
  const row = await CustomerMaster.findByPk(id);
  if (!row) return null;
  row.setDataValue("customer_tags", parseTags(row.customer_tags));
  return row;
};

const findByIds = async (ids) => {
  if (!Array.isArray(ids) || !ids.length) return [];
  const rows = await CustomerMaster.findAll({
    where: { id: ids },
    order: [["id", "DESC"]],
  });
  return rows.map((row) => {
    row.setDataValue("customer_tags", parseTags(row.customer_tags));
    return row;
  });
};

const create = async (payload) => {
  return CustomerMaster.create({
    ...payload,
    customer_tags: stringifyTags(payload.customer_tags),
  });
};

const update = async (id, payload) => {
  const row = await CustomerMaster.findByPk(id);
  if (!row) return null;
  const updates = { ...payload };
  if (payload.customer_tags !== undefined) {
    updates.customer_tags = stringifyTags(payload.customer_tags);
  }
  await row.update(updates);
  row.setDataValue("customer_tags", parseTags(row.customer_tags));
  return row;
};

const list = async ({
  page = 1,
  limit = 20,
  search = "",
  source = "all",
  has_web_account = "all",
  activation_status = "all",
  zalo_opt_in_status = "all",
  is_active = "all",
  can_receive_zalo_campaign = "all",
  do_not_contact = "all",
  tag = "",
  min_order_count,
  min_purchased_amount,
  max_purchased_amount,
  order_since,
  order_until,
}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  const where = {};

  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    where[Op.or] = [
      { full_name: { [Op.iLike]: q } },
      { phone: { [Op.iLike]: q } },
      { email: { [Op.iLike]: q } },
    ];
  }

  if (source && source !== "all") where.source = source;
  if (has_web_account !== "all") where.has_web_account = has_web_account === "true";
  if (activation_status && activation_status !== "all") where.activation_status = activation_status;
  if (zalo_opt_in_status && zalo_opt_in_status !== "all") where.zalo_opt_in_status = zalo_opt_in_status;
  if (is_active !== "all") where.is_active = is_active === "true";
  if (can_receive_zalo_campaign !== "all") where.can_receive_zalo_campaign = can_receive_zalo_campaign === "true";
  if (do_not_contact !== "all") where.do_not_contact = do_not_contact === "true";
  if (min_order_count !== undefined && min_order_count !== "") where.order_count = { [Op.gte]: Number(min_order_count) || 0 };

  if (min_purchased_amount !== undefined && min_purchased_amount !== "") {
    where.purchased_amount = { ...(where.purchased_amount || {}), [Op.gte]: Number(min_purchased_amount) || 0 };
  }
  if (max_purchased_amount !== undefined && max_purchased_amount !== "") {
    where.purchased_amount = { ...(where.purchased_amount || {}), [Op.lte]: Number(max_purchased_amount) || 0 };
  }
  if (order_since || order_until) {
    where.last_order_at = {};
    if (order_since) where.last_order_at[Op.gte] = new Date(`${order_since}T00:00:00.000Z`);
    if (order_until) where.last_order_at[Op.lte] = new Date(`${order_until}T23:59:59.999Z`);
  }
  if (tag && String(tag).trim()) {
    where.customer_tags = { [Op.iLike]: `%${String(tag).trim()}%` };
  }

  const result = await CustomerMaster.findAndCountAll({
    where,
    order: [["purchased_amount", "DESC"], ["id", "DESC"]],
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
  });

  return {
    ...result,
    rows: result.rows.map((row) => {
      row.setDataValue("customer_tags", parseTags(row.customer_tags));
      return row;
    }),
    page: safePage,
    limit: safeLimit,
  };
};

module.exports = {
  create,
  update,
  findById,
  findByIds,
  findByPhone,
  findByPhoneNormalized,
  list,
  parseTags,
};
