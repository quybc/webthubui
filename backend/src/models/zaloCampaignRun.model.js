const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ZaloCampaignRun = sequelize.define(
  "ZaloCampaignRun",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    mode: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "manual" },
    trigger_code: { type: DataTypes.STRING(100), allowNull: true },
    template_binding_code: { type: DataTypes.STRING(100), allowNull: false },
    template_id: { type: DataTypes.STRING(100), allowNull: false },
    filters: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    customer_ids: { type: DataTypes.TEXT, allowNull: false, defaultValue: "[]" },
    runtime_context: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "completed" },
    dry_run: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    total_recipients: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    success_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    fail_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    stub_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    result_summary: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    executed_by_user_id: { type: DataTypes.INTEGER, allowNull: true },
    executed_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: "zalo_campaign_runs",
    timestamps: true,
    underscored: true,
  },
);

module.exports = ZaloCampaignRun;
