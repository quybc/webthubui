const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

/**
 * SystemSetting Model - Lưu cấu hình hệ thống dạng Key-Value
 */
const SystemSetting = sequelize.define(
  "SystemSetting",
  {
    key: { type: DataTypes.STRING(190), primaryKey: true, allowNull: false },
    value: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    tableName: "system_settings",
    timestamps: true,
    underscored: true,
  }
);

module.exports = SystemSetting;
