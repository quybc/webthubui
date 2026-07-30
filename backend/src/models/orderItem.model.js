const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const OrderItem = sequelize.define(
  "OrderItem",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    order_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    product_variant_id: { type: DataTypes.INTEGER, allowNull: true },
    sku_snapshot: { type: DataTypes.STRING(100), allowNull: true },
    variant_snapshot: { type: DataTypes.TEXT, allowNull: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    price_unit: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  },
  {
    tableName: "order_items",
    timestamps: true,
    underscored: true,
  }
);

module.exports = OrderItem;

