const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Profile = sequelize.define(
  "Profile",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    full_name: { type: DataTypes.STRING(120), allowNull: true },
    gender: { type: DataTypes.STRING(20), allowNull: true },
    phone: { type: DataTypes.STRING(30), allowNull: true },
    address: { type: DataTypes.STRING(255), allowNull: true },
    customer_level: { type: DataTypes.STRING(50), allowNull: false, defaultValue: "Đồng" },
    points: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    accumulated_spending: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0.00 },
    total_orders: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  {
    tableName: "profiles",
    timestamps: true,
    underscored: true,
  }
);

module.exports = Profile;
