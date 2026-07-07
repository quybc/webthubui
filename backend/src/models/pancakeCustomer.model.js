const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

/**
 * PancakeCustomer Model - Lưu thông tin khách hàng đồng bộ từ Pancake
 */
const PancakeCustomer = sequelize.define(
  "PancakeCustomer",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    pancake_customer_id: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    full_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    phone: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    email: {
      type: DataTypes.STRING(190),
      allowNull: true,
    },
    source: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: "PANCAKE",
    },
    sync_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    order_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    purchased_amount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0.00,
    },
    last_order_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    inserted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    is_approved: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "pancake_customers",
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ["phone"],
      },
      {
        fields: ["pancake_customer_id"],
      },
    ],
  }
);

module.exports = PancakeCustomer;
