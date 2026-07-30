const { Op } = require("sequelize");
const { PancakeSyncTask } = require("../models");

const parseJson = (value, fallback) => {
  try {
    return JSON.parse(String(value || ""));
  } catch (_err) {
    return fallback;
  }
};

const normalizeRow = (row) => {
  if (!row) return null;
  row.setDataValue("summary_stats", parseJson(row.summary_stats, {}));
  row.setDataValue("error_log", parseJson(row.error_log, []));
  return row;
};

const create = async (payload) => {
  return normalizeRow(await PancakeSyncTask.create({
    ...payload,
    summary_stats: JSON.stringify(payload.summary_stats || {}),
    error_log: JSON.stringify(payload.error_log || []),
  }));
};

const findByTaskId = async (taskId) => {
  if (!taskId) return null;
  return normalizeRow(await PancakeSyncTask.findOne({ where: { task_id: taskId } }));
};

const findLatestActive = async (taskType = "customers") => {
  return normalizeRow(await PancakeSyncTask.findOne({
    where: {
      task_type: taskType,
      status: { [Op.in]: ["running", "paused"] },
    },
    order: [["updated_at", "DESC"]],
  }));
};

const updateByTaskId = async (taskId, payload) => {
  const row = await PancakeSyncTask.findOne({ where: { task_id: taskId } });
  if (!row) return null;
  const updates = { ...payload };
  if (payload.summary_stats !== undefined) {
    updates.summary_stats = JSON.stringify(payload.summary_stats || {});
  }
  if (payload.error_log !== undefined) {
    updates.error_log = JSON.stringify(payload.error_log || []);
  }
  await row.update(updates);
  return normalizeRow(row);
};

const markRunningAsPaused = async (taskType = null) => {
  const where = { status: "running" };
  if (taskType) where.task_type = taskType;
  await PancakeSyncTask.update(
    { status: "paused" },
    { where },
  );
};

module.exports = {
  create,
  findByTaskId,
  findLatestActive,
  updateByTaskId,
  markRunningAsPaused,
};
