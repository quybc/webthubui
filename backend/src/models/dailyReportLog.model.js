const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const DailyReportLog = sequelize.define(
  "DailyReportLog",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    report_date: { type: DataTypes.STRING(20), allowNull: false },
    trigger_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "scheduled" },
    ai_provider: { type: DataTypes.STRING(30), allowNull: true },
    summary_text: { type: DataTypes.TEXT, allowNull: false },
    metrics_snapshot: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    proposal_ids: { type: DataTypes.TEXT, allowNull: false, defaultValue: "[]" },
    delivery_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "pending" },
    delivery_error: { type: DataTypes.TEXT, allowNull: true },
    sent_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "daily_report_logs",
    timestamps: true,
    underscored: true,
    indexes: [{ fields: ["report_date"] }, { fields: ["delivery_status"] }],
  },
);

module.exports = DailyReportLog;
