const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const WholesaleReviewHistory = sequelize.define(
  "WholesaleReviewHistory",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    application_id: { type: DataTypes.INTEGER, allowNull: false },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    admin_user_id: { type: DataTypes.INTEGER, allowNull: false },
    action: {
      type: DataTypes.ENUM("approved", "rejected"),
      allowNull: false,
    },
    note: { type: DataTypes.STRING(255), allowNull: true },
  },
  {
    tableName: "wholesale_review_histories",
    timestamps: true,
    underscored: true,
  },
);

module.exports = WholesaleReviewHistory;
