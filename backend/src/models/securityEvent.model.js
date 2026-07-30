const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SecurityEvent = sequelize.define(
  "SecurityEvent",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    event_type: { type: DataTypes.STRING(80), allowNull: false },
    category: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "application" },
    severity: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "info" },
    route: { type: DataTypes.STRING(255), allowNull: true },
    method: { type: DataTypes.STRING(10), allowNull: true },
    ip_address: { type: DataTypes.STRING(80), allowNull: true },
    identifier: { type: DataTypes.STRING(191), allowNull: true },
    request_id: { type: DataTypes.STRING(100), allowNull: true },
    metadata: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    occurred_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: "security_events",
    timestamps: true,
    underscored: true,
  },
);

module.exports = SecurityEvent;
