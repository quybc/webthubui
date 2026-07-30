const { ZaloCampaignRun } = require("../models");

const create = async (payload) => {
  return ZaloCampaignRun.create({
    ...payload,
    filters: JSON.stringify(payload.filters || {}),
    customer_ids: JSON.stringify(payload.customer_ids || []),
    runtime_context: JSON.stringify(payload.runtime_context || {}),
    result_summary: JSON.stringify(payload.result_summary || {}),
  });
};

const parseJson = (value, fallback) => {
  try {
    return JSON.parse(String(value || ""));
  } catch (_err) {
    return fallback;
  }
};

const normalizeRow = (row) => {
  if (!row) return null;
  row.setDataValue("filters", parseJson(row.filters, {}));
  row.setDataValue("customer_ids", parseJson(row.customer_ids, []));
  row.setDataValue("runtime_context", parseJson(row.runtime_context, {}));
  row.setDataValue("result_summary", parseJson(row.result_summary, {}));
  return row;
};

const listRecent = async (limit = 20) => {
  const rows = await ZaloCampaignRun.findAll({
    order: [["created_at", "DESC"]],
    limit,
  });
  return rows.map(normalizeRow);
};

module.exports = {
  create,
  listRecent,
};
