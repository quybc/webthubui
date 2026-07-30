const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const PancakeProductCategoryMapping = sequelize.define(
  "PancakeProductCategoryMapping",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    source_category_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    source_category_name: { type: DataTypes.STRING(190), allowNull: true },
    category_id: { type: DataTypes.INTEGER, allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: "pancake_product_category_mappings",
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ["source_category_id"] },
      { fields: ["category_id"] },
    ],
  },
);

module.exports = PancakeProductCategoryMapping;
