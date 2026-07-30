const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SecurityRateLimitState = sequelize.define(
  "SecurityRateLimitState",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    scope: { type: DataTypes.STRING(80), allowNull: false },
    key: { type: DataTypes.STRING(191), allowNull: false },
    route: { type: DataTypes.STRING(255), allowNull: true },
    request_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    fail_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    window_started_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    last_seen_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    blocked_until: { type: DataTypes.DATE, allowNull: true },
    metadata: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
  },
  {
    tableName: "security_rate_limit_states",
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ["scope", "key"],
        name: "security_rate_limit_states_scope_key_unique",
      },
    ],
  },
);

module.exports = SecurityRateLimitState;
