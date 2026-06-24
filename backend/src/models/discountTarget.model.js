const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const DiscountTarget = sequelize.define(
  "DiscountTarget",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    discount_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "ID của chương trình khuyến mãi"
    },
    target_type: {
      type: DataTypes.ENUM("apply_product", "apply_category", "gift_item", "bundle_item"),
      allowNull: false,
      comment: "Loại đối tượng đích: áp dụng sản phẩm, áp dụng danh mục, quà tặng kèm, hoặc vật phẩm trong combo"
    },
    target_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "ID của đối tượng (productId hoặc categoryId)"
    },
    extra_value: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
      comment: "Giá trị phụ thêm (ví dụ: giá combo riêng cho sản phẩm này)"
    }
  },
  {
    tableName: "discount_targets",
    timestamps: true,
    underscored: true,
  }
);

module.exports = DiscountTarget;
