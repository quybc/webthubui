const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Banner = sequelize.define(
  "Banner",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    title: { type: DataTypes.STRING(190), allowNull: true },
    subtitle: { type: DataTypes.STRING(255), allowNull: true },
    cta_text: { type: DataTypes.STRING(80), allowNull: true },
    cta_link: { type: DataTypes.STRING(255), allowNull: true },
    image_url: { type: DataTypes.STRING(255), allowNull: false },
    order_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: "banners",
    timestamps: true,
    underscored: true,
  },
);

module.exports = Banner;
