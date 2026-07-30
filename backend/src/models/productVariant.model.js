const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ProductVariant = sequelize.define(
  "ProductVariant",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    pancake_variation_id: { type: DataTypes.STRING(100), allowNull: true },
    sku: { type: DataTypes.STRING(100), allowNull: true },
    barcode: { type: DataTypes.STRING(100), allowNull: true },
    option_values: { type: DataTypes.TEXT, allowNull: false, defaultValue: "[]" },
    retail_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    last_synced_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "product_variants",
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ["product_id"] },
      { unique: true, fields: ["pancake_variation_id"] },
      { fields: ["sku"] },
    ],
  },
);

module.exports = ProductVariant;
