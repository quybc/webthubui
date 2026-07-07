const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

/**
 * PancakeConfig Model - Lưu cấu hình kết nối đồng bộ khách hàng Pancake
 */
const PancakeConfig = sequelize.define(
  "PancakeConfig",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    shop_id: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    api_key: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    api_url: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: "https://pos.pages.fm/api/v1",
    },
  },
  {
    tableName: "pancake_configs",
    timestamps: true,
    underscored: true,
  }
);

module.exports = PancakeConfig;
