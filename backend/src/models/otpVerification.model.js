const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const OtpVerification = sequelize.define(
  "OtpVerification",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    email: { type: DataTypes.STRING(190), allowNull: true },
    phone: { type: DataTypes.STRING(30), allowNull: true },
    purpose: { type: DataTypes.STRING(50), allowNull: false, defaultValue: "general" },
    otp_code: { type: DataTypes.STRING(6), allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    is_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    request_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    window_started_at: { type: DataTypes.DATE, allowNull: true },
    last_sent_at: { type: DataTypes.DATE, allowNull: true },
    verified_at: { type: DataTypes.DATE, allowNull: true },
    delivery_status: { type: DataTypes.STRING(20), allowNull: true },
    delivery_meta: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
  },
  {
    tableName: "otp_verifications",
    timestamps: true,
    underscored: true,
  }
);

module.exports = OtpVerification;
