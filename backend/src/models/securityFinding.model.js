const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SecurityFinding = sequelize.define(
  "SecurityFinding",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    finding_key: { type: DataTypes.STRING(120), allowNull: false, unique: true },
    title: { type: DataTypes.STRING(255), allowNull: false },
    severity: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "medium" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "open" },
    category: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "application" },
    summary: { type: DataTypes.TEXT, allowNull: false },
    recommendation: { type: DataTypes.TEXT, allowNull: true },
    evidence: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    resolved_by_user_id: { type: DataTypes.INTEGER, allowNull: true },
    resolved_note: { type: DataTypes.TEXT, allowNull: true },
    resolved_at: { type: DataTypes.DATE, allowNull: true },
    last_scanned_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: "security_findings",
    timestamps: true,
    underscored: true,
  },
);

module.exports = SecurityFinding;
