const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const PancakeProductStaging = sequelize.define(
  "PancakeProductStaging",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    pancake_product_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    mapped_product_id: { type: DataTypes.INTEGER, allowNull: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    source_category_id: { type: DataTypes.STRING(100), allowNull: true },
    source_category_name: { type: DataTypes.STRING(190), allowNull: true },
    variation_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    active_variation_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    retail_price_min: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    stock_total: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "pending_mapping" },
    sync_note: { type: DataTypes.TEXT, allowNull: true },
    raw_payload: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    last_fetched_at: { type: DataTypes.DATE, allowNull: true },
    last_approved_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "pancake_product_staging",
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ["pancake_product_id"] },
      { fields: ["status"] },
      { fields: ["source_category_id"] },
    ],
  },
);

module.exports = PancakeProductStaging;
