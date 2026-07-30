const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const UserPermission = sequelize.define(
  "UserPermission",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    permission_id: { type: DataTypes.INTEGER, allowNull: false },
  },
  {
    tableName: "user_permissions",
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ["user_id", "permission_id"],
      },
    ],
  }
);

module.exports = UserPermission;
