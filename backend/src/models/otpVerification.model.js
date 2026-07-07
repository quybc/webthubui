const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const OtpVerification = sequelize.define(
  "OtpVerification",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    email: { type: DataTypes.STRING(190), allowNull: true },
    phone: { type: DataTypes.STRING(30), allowNull: true },
    otp_code: { type: DataTypes.STRING(6), allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    is_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: "otp_verifications",
    timestamps: true,
    underscored: true,
  }
);

module.exports = OtpVerification;
