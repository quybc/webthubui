const sequelize = require("../config/database");

const Role = require("./role.model");
const User = require("./user.model");
const Profile = require("./profile.model");
const WholesaleApplication = require("./wholesaleApplication.model");
const WholesaleReviewHistory = require("./wholesaleReviewHistory.model");
const Category = require("./category.model");
const Product = require("./product.model");
const Brand = require("./brand.model");
const Banner = require("./banner.model");
const Order = require("./order.model");
const OrderItem = require("./orderItem.model");
const Cart = require("./cart.model");
const CartItem = require("./cartItem.model");
const FAQ = require("./faq.model");
const Discount = require("./discount.model");
const DiscountTarget = require("./discountTarget.model");
const DiscountUsage = require("./discountUsage.model");
const SystemSetting = require("./systemSetting.model");
const OtpVerification = require("./otpVerification.model");

Role.hasMany(User, { foreignKey: "role_id" });
User.belongsTo(Role, { foreignKey: "role_id" });

User.hasOne(Profile, { foreignKey: "user_id" });
Profile.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(WholesaleApplication, { foreignKey: "user_id" });
WholesaleApplication.belongsTo(User, { foreignKey: "user_id" });
WholesaleApplication.hasMany(WholesaleReviewHistory, { foreignKey: "application_id" });
WholesaleReviewHistory.belongsTo(WholesaleApplication, { foreignKey: "application_id" });
User.hasMany(WholesaleReviewHistory, { foreignKey: "admin_user_id", as: "adminReviews" });
WholesaleReviewHistory.belongsTo(User, { foreignKey: "admin_user_id", as: "admin" });
User.hasMany(WholesaleReviewHistory, { foreignKey: "user_id", as: "customerReviews" });
WholesaleReviewHistory.belongsTo(User, { foreignKey: "user_id", as: "customer" });

Category.hasMany(Product, { foreignKey: "category_id" });
Product.belongsTo(Category, { foreignKey: "category_id" });

Brand.hasMany(Product, { foreignKey: "brand_id" });
Product.belongsTo(Brand, { foreignKey: "brand_id" });

Category.hasMany(Category, { foreignKey: "parent_id", as: "children" });
Category.belongsTo(Category, { foreignKey: "parent_id", as: "parent" });


User.hasMany(Order, { foreignKey: "user_id" });
Order.belongsTo(User, { foreignKey: "user_id" });

Order.hasMany(OrderItem, { foreignKey: "order_id" });
OrderItem.belongsTo(Order, { foreignKey: "order_id" });

Product.hasMany(OrderItem, { foreignKey: "product_id" });
OrderItem.belongsTo(Product, { foreignKey: "product_id" });

User.hasOne(Cart, { foreignKey: "user_id" });
Cart.belongsTo(User, { foreignKey: "user_id" });

Cart.hasMany(CartItem, { foreignKey: "cart_id" });
CartItem.belongsTo(Cart, { foreignKey: "cart_id" });

Product.hasMany(CartItem, { foreignKey: "product_id" });
CartItem.belongsTo(Product, { foreignKey: "product_id" });

Discount.hasMany(Order, { foreignKey: "discount_id" });
Order.belongsTo(Discount, { foreignKey: "discount_id" });

Discount.hasMany(DiscountTarget, { foreignKey: "discount_id", as: "targets" });
DiscountTarget.belongsTo(Discount, { foreignKey: "discount_id" });

Discount.hasMany(DiscountUsage, { foreignKey: "discount_id", as: "usages" });
DiscountUsage.belongsTo(Discount, { foreignKey: "discount_id" });

Order.hasMany(DiscountUsage, { foreignKey: "order_id", as: "usages" });
DiscountUsage.belongsTo(Order, { foreignKey: "order_id" });

module.exports = {
  sequelize,
  Role,
  User,
  Profile,
  WholesaleApplication,
  WholesaleReviewHistory,
  Category,
  Product,
  Brand,
  Banner,
  Order,
  OrderItem,
  Cart,
  CartItem,
  FAQ,
  Discount,
  DiscountTarget,
  DiscountUsage,
  SystemSetting,
  OtpVerification,
};

