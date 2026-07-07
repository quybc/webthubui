const { MessageTemplateBinding } = require("../models");

const parseJson = (value, fallback) => {
  try {
    return JSON.parse(String(value || ""));
  } catch (err) {
    return fallback;
  }
};

const normalizeRow = (row) => {
  if (!row) return null;
  row.setDataValue("variable_mapping", parseJson(row.variable_mapping, {}));
  row.setDataValue("default_values", parseJson(row.default_values, {}));
  return row;
};

const list = async () => {
  const rows = await MessageTemplateBinding.findAll({ order: [["category", "ASC"], ["code", "ASC"]] });
  return rows.map(normalizeRow);
};

const findByCode = async (code) => normalizeRow(await MessageTemplateBinding.findOne({ where: { code } }));

const upsert = async (payload) => {
  const existing = await MessageTemplateBinding.findOne({ where: { code: payload.code } });
  const data = {
    ...payload,
    variable_mapping: JSON.stringify(payload.variable_mapping || {}),
    default_values: JSON.stringify(payload.default_values || {}),
  };
  const row = existing ? await existing.update(data) : await MessageTemplateBinding.create(data);
  return normalizeRow(row);
};

const removeByCode = async (code) => {
  return MessageTemplateBinding.destroy({ where: { code } });
};

module.exports = {
  list,
  findByCode,
  upsert,
  removeByCode,
};
