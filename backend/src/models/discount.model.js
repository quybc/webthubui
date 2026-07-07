const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Discount = sequelize.define(
  "Discount",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    code: { 
      type: DataTypes.STRING(50), 
      allowNull: true, 
      unique: true,
      comment: "Mã giảm giá (có thể rỗng nếu áp dụng tự động)"
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: true,
      comment: "Tên chương trình khuyến mãi"
    },
    description: { 
      type: DataTypes.STRING(255), 
      allowNull: true,
      comment: "Mô tả khuyến mãi"
    },
    discount_type: {
      type: DataTypes.ENUM("percentage", "fixed"),
      allowNull: false,
      comment: "Loại giảm giá: percentage (phần trăm) hoặc fixed (số tiền cố định)"
    },
    discount_value: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      comment: "Giá trị giảm giá"
    },
    min_order_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      comment: "Giá trị đơn hàng tối thiểu để áp dụng"
    },
    max_discount_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
      comment: "Số tiền giảm tối đa (áp dụng cho loại percentage)"
    },
    shipping_max_value: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
      comment: "Giá trị hỗ trợ vận chuyển tối đa (áp dụng cho loại free_shipping)"
    },
    promotion_type: {
      type: DataTypes.ENUM("coupon", "flash_sale", "free_shipping", "bundle", "gift", "auto_discount"),
      allowNull: false,
      defaultValue: "coupon",
      comment: "Phân loại khuyến mãi"
    },
    customer_segment: {
      type: DataTypes.ENUM("all", "retail", "wholesale"),
      allowNull: false,
      defaultValue: "all",
      comment: "Đối tượng khách hàng áp dụng"
    },
    target_type: {
      type: DataTypes.ENUM("all_products", "specific_products", "specific_categories"),
      allowNull: false,
      defaultValue: "all_products",
      comment: "Phạm vi áp dụng sản phẩm"
    },
    auto_apply: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: "Tự động áp dụng khi thỏa mãn điều kiện"
    },
    status: {
      type: DataTypes.ENUM("draft", "scheduled", "active", "paused", "expired"),
      allowNull: false,
      defaultValue: "active",
      comment: "Trạng thái chiến dịch"
    },
    start_date: {
      type: DataTypes.DATE,
      allowNull: false,
      comment: "Ngày bắt đầu hiệu lực"
    },
    end_date: {
      type: DataTypes.DATE,
      allowNull: false,
      comment: "Ngày hết hạn"
    },
    usage_limit: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "Giới hạn số lần sử dụng (0 = vô cực)"
    },
    usage_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "Số lần đã sử dụng"
    },
    allowed_membership_levels: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: "all",
      comment: "Các hạng thành viên được phép áp dụng (Silver, Gold, Platinum hoặc all)"
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      comment: "Trạng thái hoạt động"
    }
  },
  {
    tableName: "discounts",
    timestamps: true,
    underscored: true,
  }
);

module.exports = Discount;
