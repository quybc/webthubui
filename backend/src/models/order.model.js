const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Order = sequelize.define(
  "Order",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    status: {
      type: DataTypes.ENUM("pending", "confirmed", "shipping", "completed", "cancelled"),
      allowNull: false,
      defaultValue: "pending",
    },
    sub_total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    discount_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    discount_id: { type: DataTypes.INTEGER, allowNull: true },
    total_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    shipping_address: { type: DataTypes.STRING(255), allowNull: true },
    shipping_fee: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    payment_method: { type: DataTypes.STRING(32), allowNull: false, defaultValue: "COD" },
    payment_status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: "unpaid" },
    payment_expires_at: { type: DataTypes.DATE, allowNull: true },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
    deleted_by: { type: DataTypes.INTEGER, allowNull: true },
    deleted_by_name: { type: DataTypes.STRING(150), allowNull: true },
    delete_reason: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    tableName: "orders",
    timestamps: true,
    underscored: true,
  }
);

module.exports = Order;

