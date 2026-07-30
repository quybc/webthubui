const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const MessageTemplateBinding = sequelize.define(
  "MessageTemplateBinding",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    code: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    category: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "campaign" },
    trigger_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "campaign" },
    zalo_template_id: { type: DataTypes.STRING(100), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    send_mode: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "development" },
    is_auto_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    variable_mapping: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    default_values: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: "message_template_bindings",
    timestamps: true,
    underscored: true,
  },
);

module.exports = MessageTemplateBinding;
