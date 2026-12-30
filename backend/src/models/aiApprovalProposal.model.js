const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AiApprovalProposal = sequelize.define(
  "AiApprovalProposal",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    report_date: { type: DataTypes.STRING(20), allowNull: false },
    category: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "marketing" },
    title: { type: DataTypes.STRING(255), allowNull: false },
    summary: { type: DataTypes.TEXT, allowNull: false },
    action_type: { type: DataTypes.STRING(80), allowNull: false },
    action_payload: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    risk_level: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "low" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "pending" },
    decision_source: { type: DataTypes.STRING(30), allowNull: true },
    decided_by: { type: DataTypes.STRING(120), allowNull: true },
    decided_at: { type: DataTypes.DATE, allowNull: true },
    executed_at: { type: DataTypes.DATE, allowNull: true },
    execution_result: { type: DataTypes.TEXT, allowNull: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    tableName: "ai_approval_proposals",
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ["status"] },
      { fields: ["report_date"] },
      { fields: ["expires_at"] },
    ],
  },
);

module.exports = AiApprovalProposal;
