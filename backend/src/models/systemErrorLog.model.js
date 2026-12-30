const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SystemErrorLog = sequelize.define(
  "SystemErrorLog",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    source: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "api" },
    severity: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "error" },
    route: { type: DataTypes.STRING(255), allowNull: true },
    method: { type: DataTypes.STRING(16), allowNull: true },
    status_code: { type: DataTypes.INTEGER, allowNull: true },
    error_code: { type: DataTypes.STRING(80), allowNull: true },
    message: { type: DataTypes.TEXT, allowNull: false },
    metadata: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    occurred_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: "system_error_logs",
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ["source"] },
      { fields: ["severity"] },
      { fields: ["occurred_at"] },
    ],
  },
);

module.exports = SystemErrorLog;
