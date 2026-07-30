const sequelize = require("../config/database");

const Role = require("./role.model");
const Permission = require("./permission.model");
const User = require("./user.model");
const UserPermission = require("./userPermission.model");
const Profile = require("./profile.model");
const WholesaleApplication = require("./wholesaleApplication.model");
const WholesaleReviewHistory = require("./wholesaleReviewHistory.model");
const Category = require("./category.model");
const Product = require("./product.model");
const ProductVariant = require("./productVariant.model");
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
const PancakeConfig = require("./pancakeConfig.model");
const PancakeCustomer = require("./pancakeCustomer.model");
const PancakeSyncTask = require("./pancakeSyncTask.model");
const PancakeProductStaging = require("./pancakeProductStaging.model");
const PancakeProductCategoryMapping = require("./pancakeProductCategoryMapping.model");
const Wishlist = require("./wishlist.model");
const Address = require("./address.model");
const CustomerMaster = require("./customerMaster.model");
const MessageTemplateBinding = require("./messageTemplateBinding.model");
const ZaloCampaignRun = require("./zaloCampaignRun.model");
const ZaloTriggerLog = require("./zaloTriggerLog.model");
const SecurityEvent = require("./securityEvent.model");
const SecurityFinding = require("./securityFinding.model");
const SecurityRateLimitState = require("./securityRateLimitState.model");

Role.hasMany(User, { foreignKey: "role_id" });
User.belongsTo(Role, { foreignKey: "role_id" });
User.belongsToMany(Permission, { through: UserPermission, foreignKey: "user_id", otherKey: "permission_id" });
Permission.belongsToMany(User, { through: UserPermission, foreignKey: "permission_id", otherKey: "user_id" });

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
Product.hasMany(ProductVariant, { foreignKey: "product_id", as: "ProductVariants" });
ProductVariant.belongsTo(Product, { foreignKey: "product_id" });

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
ProductVariant.hasMany(OrderItem, { foreignKey: "product_variant_id" });
OrderItem.belongsTo(ProductVariant, { foreignKey: "product_variant_id" });

User.hasOne(Cart, { foreignKey: "user_id" });
Cart.belongsTo(User, { foreignKey: "user_id" });

Cart.hasMany(CartItem, { foreignKey: "cart_id" });
CartItem.belongsTo(Cart, { foreignKey: "cart_id" });

Product.hasMany(CartItem, { foreignKey: "product_id" });
CartItem.belongsTo(Product, { foreignKey: "product_id" });
ProductVariant.hasMany(CartItem, { foreignKey: "product_variant_id" });
CartItem.belongsTo(ProductVariant, { foreignKey: "product_variant_id" });

Product.hasMany(PancakeProductStaging, { foreignKey: "mapped_product_id" });
PancakeProductStaging.belongsTo(Product, { foreignKey: "mapped_product_id" });
Category.hasMany(PancakeProductCategoryMapping, { foreignKey: "category_id" });
PancakeProductCategoryMapping.belongsTo(Category, { foreignKey: "category_id" });

Discount.hasMany(Order, { foreignKey: "discount_id" });
Order.belongsTo(Discount, { foreignKey: "discount_id" });

Discount.hasMany(DiscountTarget, { foreignKey: "discount_id", as: "targets" });
DiscountTarget.belongsTo(Discount, { foreignKey: "discount_id" });

Discount.hasMany(DiscountUsage, { foreignKey: "discount_id", as: "usages" });
DiscountUsage.belongsTo(Discount, { foreignKey: "discount_id" });

Order.hasMany(DiscountUsage, { foreignKey: "order_id", as: "usages" });
DiscountUsage.belongsTo(Order, { foreignKey: "order_id" });

// Wishlist
User.hasMany(Wishlist, { foreignKey: "user_id" });
Wishlist.belongsTo(User, { foreignKey: "user_id" });
Product.hasMany(Wishlist, { foreignKey: "product_id", onDelete: "CASCADE" });
Wishlist.belongsTo(Product, { foreignKey: "product_id" });

// Address Book
User.hasMany(Address, { foreignKey: "user_id" });
Address.belongsTo(User, { foreignKey: "user_id" });

User.hasOne(CustomerMaster, { foreignKey: "web_user_id" });
CustomerMaster.belongsTo(User, { foreignKey: "web_user_id" });

User.hasMany(ZaloCampaignRun, { foreignKey: "executed_by_user_id", as: "campaignRuns" });
ZaloCampaignRun.belongsTo(User, { foreignKey: "executed_by_user_id", as: "executedBy" });
User.hasMany(SecurityFinding, { foreignKey: "resolved_by_user_id", as: "resolvedSecurityFindings" });
SecurityFinding.belongsTo(User, { foreignKey: "resolved_by_user_id", as: "resolvedBy" });

module.exports = {
  sequelize,
  Role,
  Permission,
  User,
  UserPermission,
  Profile,
  WholesaleApplication,
  WholesaleReviewHistory,
  Category,
  Product,
  ProductVariant,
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
  PancakeConfig,
  PancakeCustomer,
  PancakeSyncTask,
  PancakeProductStaging,
  PancakeProductCategoryMapping,
  Wishlist,
  Address,
  CustomerMaster,
  MessageTemplateBinding,
  ZaloCampaignRun,
  ZaloTriggerLog,
  SecurityEvent,
  SecurityFinding,
  SecurityRateLimitState,
};


