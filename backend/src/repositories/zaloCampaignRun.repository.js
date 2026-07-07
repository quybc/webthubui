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

module.exports = {
  create,
};
