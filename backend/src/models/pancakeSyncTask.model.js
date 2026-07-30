const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const PancakeSyncTask = sequelize.define(
  "PancakeSyncTask",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    task_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    task_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "customers" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "running" },
    filter_months: { type: DataTypes.STRING(20), allowNull: true },
    current_page: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    total_pages: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    processed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    inserted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    updated: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    skipped: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    valid_phone_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    invalid_phone_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    duplicate_phone_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    staged_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    approved_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    merged_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    has_more: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    last_checkpoint_at: { type: DataTypes.DATE, allowNull: true },
    summary_stats: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    error_log: { type: DataTypes.TEXT, allowNull: false, defaultValue: "[]" },
  },
  {
    tableName: "pancake_sync_tasks",
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ["task_id"] },
      { fields: ["task_type"] },
      { fields: ["status"] },
    ],
  },
);

module.exports = PancakeSyncTask;
