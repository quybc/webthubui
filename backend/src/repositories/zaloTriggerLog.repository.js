const { Op, fn, col } = require("sequelize");
const { sequelize, ZaloTriggerLog } = require("../models");

const parseJson = (value, fallback) => {
  try {
    return JSON.parse(String(value || ""));
  } catch (_err) {
    return fallback;
  }
};

const normalizeRow = (row) => {
  if (!row) return null;
  row.setDataValue("payload", parseJson(row.payload, {}));
  row.setDataValue("response_data", parseJson(row.response_data, {}));
  return row;
};

const findBySourceEventKey = async (source_event_key) =>
  normalizeRow(await ZaloTriggerLog.findOne({ where: { source_event_key } }));

const findByTrackingId = async (tracking_id) =>
  normalizeRow(await ZaloTriggerLog.findOne({ where: { tracking_id } }));

const findByMsgId = async (msg_id) =>
  normalizeRow(await ZaloTriggerLog.findOne({ where: { msg_id } }));

const create = async (payload) =>
  normalizeRow(
    await ZaloTriggerLog.create({
      ...payload,
      payload: JSON.stringify(payload.payload || {}),
      response_data: JSON.stringify(payload.response_data || {}),
    }),
  );

const updateById = async (id, payload) => {
  const row = await ZaloTriggerLog.findByPk(id);
  if (!row) return null;
  return normalizeRow(
    await row.update({
      ...payload,
      payload: payload.payload !== undefined ? JSON.stringify(payload.payload || {}) : row.payload,
      response_data:
        payload.response_data !== undefined
          ? JSON.stringify(payload.response_data || {})
          : row.response_data,
    }),
  );
};

const listRecent = async (limit = 20) => {
  const rows = await ZaloTriggerLog.findAll({
    order: [["created_at", "DESC"]],
    limit,
  });
  return rows.map(normalizeRow);
};

const listFiltered = async ({
  limit = 50,
  trigger_code,
  status,
  date_from,
  date_to,
  search,
} = {}) => {
  const where = {};
  if (trigger_code && trigger_code !== "all") where.trigger_code = trigger_code;
  if (status && status !== "all") where.status = status;
  if (date_from || date_to) {
    where.created_at = {};
    if (date_from) where.created_at[Op.gte] = new Date(`${date_from}T00:00:00.000Z`);
    if (date_to) where.created_at[Op.lte] = new Date(`${date_to}T23:59:59.999Z`);
  }
  if (search) {
    where[Op.or] = [
      { phone: { [Op.like]: `%${search}%` } },
      { customer_name: { [Op.like]: `%${search}%` } },
      { order_code: { [Op.like]: `%${search}%` } },
      { tracking_id: { [Op.like]: `%${search}%` } },
      { msg_id: { [Op.like]: `%${search}%` } },
    ];
  }

  const rows = await ZaloTriggerLog.findAll({
    where,
    order: [["created_at", "DESC"]],
    limit: Math.min(200, Math.max(1, Number(limit) || 50)),
  });
  return rows.map(normalizeRow);
};

const getStats = async ({ date_from, date_to } = {}) => {
  const where = {};
  if (date_from || date_to) {
    where.created_at = {};
    if (date_from) where.created_at[Op.gte] = new Date(`${date_from}T00:00:00.000Z`);
    if (date_to) where.created_at[Op.lte] = new Date(`${date_to}T23:59:59.999Z`);
  }

  const [summaryRows, dailyRows, recentFailures] = await Promise.all([
    ZaloTriggerLog.findAll({
      attributes: [
        "trigger_code",
        "status",
        [fn("COUNT", col("id")), "count"],
      ],
      where,
      group: ["trigger_code", "status"],
      raw: true,
    }),
    (async () => {
      const replacements = [];
      let sql = `
        SELECT DATE(created_at) AS day,
               trigger_code,
               status,
               COUNT(*) AS count
        FROM zalo_trigger_logs
      `;
      const clauses = [];
      if (date_from) {
        clauses.push("created_at >= ?");
        replacements.push(new Date(`${date_from}T00:00:00.000Z`));
      }
      if (date_to) {
        clauses.push("created_at <= ?");
        replacements.push(new Date(`${date_to}T23:59:59.999Z`));
      }
      if (clauses.length) sql += ` WHERE ${clauses.join(" AND ")}`;
      sql += " GROUP BY DATE(created_at), trigger_code, status ORDER BY day DESC";
      const [rows] = await sequelize.query(sql, { replacements });
      return rows;
    })(),
    ZaloTriggerLog.findAll({
      where: { ...where, status: { [Op.in]: ["failed", "blocked"] } },
      order: [["created_at", "DESC"]],
      limit: 10,
    }).then((rows) => rows.map(normalizeRow)),
  ]);

  const totals = {
    total: 0,
    sent: 0,
    delivered: 0,
    failed: 0,
    blocked: 0,
    stub: 0,
    pending: 0,
  };
  const by_trigger = {};

  summaryRows.forEach((row) => {
    const triggerCode = String(row.trigger_code || "unknown");
    const status = String(row.status || "unknown");
    const count = Number(row.count || 0);
    totals.total += count;
    if (totals[status] !== undefined) totals[status] += count;
    if (!by_trigger[triggerCode]) {
      by_trigger[triggerCode] = { total: 0, sent: 0, delivered: 0, failed: 0, blocked: 0, stub: 0, pending: 0 };
    }
    by_trigger[triggerCode].total += count;
    if (by_trigger[triggerCode][status] !== undefined) by_trigger[triggerCode][status] += count;
  });

  return {
    totals,
    by_trigger,
    by_day: dailyRows,
    recent_failures: recentFailures,
  };
};

module.exports = {
  findBySourceEventKey,
  findByTrackingId,
  findByMsgId,
  create,
  updateById,
  listRecent,
  listFiltered,
  getStats,
};
