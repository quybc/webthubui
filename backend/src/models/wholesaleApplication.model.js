const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const WholesaleApplication = sequelize.define(
  "WholesaleApplication",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    company_name: { type: DataTypes.STRING(190), allowNull: false },
    tax_code: { type: DataTypes.STRING(60), allowNull: true },
    status: {
      type: DataTypes.ENUM("pending", "approved", "rejected", "info_requested"),
      allowNull: false,
      defaultValue: "pending",
    },
    note: { type: DataTypes.STRING(1000), allowNull: true },
    
    // Representative Info
    rep_name: { type: DataTypes.STRING(190), allowNull: true },
    rep_phone: { type: DataTypes.STRING(30), allowNull: true },
    rep_email: { type: DataTypes.STRING(190), allowNull: true },
    rep_id_number: { type: DataTypes.STRING(50), allowNull: true },
    
    // Business Info
    store_name: { type: DataTypes.STRING(190), allowNull: true },
    business_type: { type: DataTypes.STRING(100), allowNull: true },
    website: { type: DataTypes.STRING(255), allowNull: true },
    facebook_page: { type: DataTypes.STRING(255), allowNull: true },
    
    // Business Address
    province: { type: DataTypes.STRING(100), allowNull: true },
    district: { type: DataTypes.STRING(100), allowNull: true },
    ward: { type: DataTypes.STRING(100), allowNull: true },
    detailed_address: { type: DataTypes.TEXT, allowNull: true },
    
    // Experience
    years_in_business: { type: DataTypes.INTEGER, allowNull: true },
    monthly_revenue: { type: DataTypes.DECIMAL(15, 2), allowNull: true },
    
    // Documents
    id_card_front: { type: DataTypes.STRING(255), allowNull: true },
    id_card_back: { type: DataTypes.STRING(255), allowNull: true },
    business_license: { type: DataTypes.STRING(255), allowNull: true },
    store_photos: { type: DataTypes.TEXT, allowNull: true }, // comma-separated or JSON
    business_category: { type: DataTypes.STRING(190), allowNull: true },
    reviewed_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    tableName: "wholesale_applications",
    timestamps: true,
    underscored: true,
  }
);

module.exports = WholesaleApplication;
