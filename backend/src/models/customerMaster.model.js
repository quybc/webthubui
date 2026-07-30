const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CustomerMaster = sequelize.define(
  "CustomerMaster",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    phone: { type: DataTypes.STRING(50), allowNull: false },
    phone_normalized: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    full_name: { type: DataTypes.STRING(255), allowNull: true },
    email: { type: DataTypes.STRING(190), allowNull: true },
    source: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "PANCAKE" },
    has_web_account: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    activation_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "synced_only" },
    activation_invited_at: { type: DataTypes.DATE, allowNull: true },
    activated_at: { type: DataTypes.DATE, allowNull: true },
    web_user_id: { type: DataTypes.INTEGER, allowNull: true },
    pancake_customer_id: { type: DataTypes.STRING(100), allowNull: true },
    zalo_opt_in_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "unknown" },
    can_receive_zalo_campaign: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    do_not_contact: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    customer_tags: { type: DataTypes.TEXT, allowNull: false, defaultValue: "[]" },
    order_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    purchased_amount: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0.0 },
    last_order_at: { type: DataTypes.DATE, allowNull: true },
    imported_at: { type: DataTypes.DATE, allowNull: true },
    last_sync_at: { type: DataTypes.DATE, allowNull: true },
    last_campaign_at: { type: DataTypes.DATE, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: "customer_masters",
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ["phone_normalized"] },
      { fields: ["source"] },
      { fields: ["web_user_id"] },
    ],
  },
);

module.exports = CustomerMaster;
