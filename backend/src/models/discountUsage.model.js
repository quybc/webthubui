const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const DiscountUsage = sequelize.define(
  "DiscountUsage",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    discount_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "ID của chương trình khuyến mãi"
    },
    order_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "ID của đơn hàng áp dụng"
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "ID khách hàng"
    },
    discount_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      comment: "Số tiền đã chiết khấu"
    },
    attributed_revenue: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      comment: "Doanh thu đóng góp từ đơn hàng này"
    }
  },
  {
    tableName: "discount_usages",
    timestamps: true,
    underscored: true,
  }
);

module.exports = DiscountUsage;
