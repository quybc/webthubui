const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ZaloTriggerLog = sequelize.define(
  "ZaloTriggerLog",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    source: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "WEB" },
    source_event_key: { type: DataTypes.STRING(191), allowNull: false, unique: true },
    trigger_code: { type: DataTypes.STRING(100), allowNull: false },
    template_binding_code: { type: DataTypes.STRING(100), allowNull: false },
    template_id: { type: DataTypes.STRING(100), allowNull: false },
    tracking_id: { type: DataTypes.STRING(191), allowNull: true },
    msg_id: { type: DataTypes.STRING(191), allowNull: true },
    order_code: { type: DataTypes.STRING(100), allowNull: true },
    phone: { type: DataTypes.STRING(30), allowNull: true },
    customer_name: { type: DataTypes.STRING(255), allowNull: true },
    event_name: { type: DataTypes.STRING(100), allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "pending" },
    payload: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    response_data: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    error_message: { type: DataTypes.TEXT, allowNull: true },
    sent_at: { type: DataTypes.DATE, allowNull: true },
    delivery_time: { type: DataTypes.DATE, allowNull: true },
    delivered_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "zalo_trigger_logs",
    timestamps: true,
    underscored: true,
  },
);

module.exports = ZaloTriggerLog;
