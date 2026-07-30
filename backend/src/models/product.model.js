const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Product = sequelize.define(
  "Product",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(190), allowNull: false },
    slug: { type: DataTypes.STRING(255), allowNull: true },
    sku: { type: DataTypes.STRING(100), allowNull: true },
    variants: { type: DataTypes.TEXT, allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    content: { type: DataTypes.TEXT, allowNull: true },
    original_price: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    price_retail: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    price_wholesale: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    is_flash_sale: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    apply_for_wholesale: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    apply_for_retail: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    flash_sale_percent: { type: DataTypes.INTEGER, allowNull: true },
    stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    category_id: { type: DataTypes.INTEGER, allowNull: false },
    brand: { type: DataTypes.STRING(120), allowNull: true },
    brand_id: { type: DataTypes.INTEGER, allowNull: true },
    images: { type: DataTypes.TEXT, allowNull: true },
    cover_image: { type: DataTypes.STRING(255), allowNull: true },
    source: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "WEB" },
    pancake_product_id: { type: DataTypes.STRING(100), allowNull: true },
    pancake_last_synced_at: { type: DataTypes.DATE, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: "products",
    timestamps: true,
    underscored: true,
  }
);

module.exports = Product;

