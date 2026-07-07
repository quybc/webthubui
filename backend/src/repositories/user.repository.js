const { Op } = require("sequelize");
const { sequelize, User, Role, Profile, WholesaleApplication, WholesaleReviewHistory, Order, OtpVerification, DiscountUsage, Cart, CartItem, OrderItem, Address, Wishlist } = require("../models");

const findRoleByName = async (name) => {
  return Role.findOne({ where: { name } });
};

const createRoleIfMissing = async (name) => {
  const existing = await findRoleByName(name);
  if (existing) return existing;
  return Role.create({ name });
};

const findByEmail = async (email) => {
  return User.findOne({ where: { email } });
};

const findByPhone = async (phone) => {
  if (!phone) return null;
  return User.findOne({
    include: [
      {
        model: Profile,
        where: { phone },
        required: true,
      },
    ],
  });
};

const findByPhoneVariants = async (phones) => {
  const variants = Array.isArray(phones) ? phones.filter(Boolean) : [];
  if (!variants.length) return null;
  return User.findOne({
    include: [
      {
        model: Profile,
        where: { phone: { [Op.in]: variants } },
        required: true,
      },
    ],
  });
};

const findById = async (id) => {
  return User.findByPk(id, { include: [{ model: Profile }] });
};

const findByIdWithRole = async (id) => {
  return User.findByPk(id, { include: [{ model: Role }, { model: Profile }] });
};

const create = async (payload) => {
  return User.create(
    {
      email: payload.email || null,
      password_hash: payload.password_hash,
      role_id: payload.role_id,
      wholesale_approved: payload.wholesale_approved,
      is_active: payload.is_active,
      Profile: {
        full_name: payload.full_name,
        phone: payload.phone || null,
        address: payload.address || null,
        gender: payload.gender || null,
      },
    },
    { include: [{ model: Profile }] }
  );
};

const list = async ({ page = 1, limit = 20, search = "", roleName, is_active, account_status } = {}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));

  const where = {};
  if (search) {
    where[Op.or] = [
      { email: { [Op.like]: `%${search}%` } },
      { "$Profile.full_name$": { [Op.like]: `%${search}%` } },
    ];
  }
  if (is_active === 0 || is_active === 1) where.is_active = Boolean(is_active);

  const include = [
    {
      model: Role,
      ...(roleName ? { where: { name: roleName }, required: true } : {}),
    },
    { model: Profile },
  ];

  if (account_status === "pending") {
    include.push({
      model: WholesaleApplication,
      where: {
        status: {
          [Op.in]: ["pending", "info_requested"],
        },
      },
      required: true,
    });
  }

  const result = await User.findAndCountAll({
    where,
    include,
    offset: (safePage - 1) * safeLimit,
    limit: safeLimit,
    order: [["id", "DESC"]],
  });

  return { ...result, page: safePage, limit: safeLimit };
};

const updateById = async (id, payload) => {
  const userFields = ["email", "password_hash", "role_id", "wholesale_approved", "is_active"];
  const mapUser = {};
  userFields.forEach(f => {
    if (payload[f] !== undefined) mapUser[f] = payload[f];
  });
  if (Object.keys(mapUser).length > 0) {
    await User.update(mapUser, { where: { id } });
  }

  const profileFields = ["full_name", "phone", "address", "gender"];
  const mapProfile = {};
  profileFields.forEach(f => {
    if (payload[f] !== undefined) mapProfile[f] = payload[f];
  });
  if (Object.keys(mapProfile).length > 0) {
    const profile = await Profile.findOne({ where: { user_id: id } });
    if (profile) await profile.update(mapProfile);
    else await Profile.create({ user_id: id, ...mapProfile });
  }

  return findByIdWithRole(id);
};

const deleteById = async (id) => {
  const transaction = await sequelize.transaction();
  try {
    const user = await User.findByPk(id, { include: [{ model: Profile }] });
    if (!user) {
      await transaction.rollback();
      return null;
    }

    const email = user.email;
    const phone = user.Profile?.phone;

    // Delete Profile
    await Profile.destroy({ where: { user_id: id }, transaction });

    // Delete Wholesale Review History (both direct and admin/customer roles)
    await WholesaleReviewHistory.destroy({
      where: {
        [Op.or]: [
          { user_id: id },
          { admin_user_id: id }
        ]
      },
      transaction
    });

    // Delete Wholesale Applications (and review history linked to them)
    const apps = await WholesaleApplication.findAll({ where: { user_id: id }, transaction });
    const appIds = apps.map(app => app.id);
    if (appIds.length > 0) {
      await WholesaleReviewHistory.destroy({ where: { application_id: appIds }, transaction });
      await WholesaleApplication.destroy({ where: { user_id: id }, transaction });
    }

    // Delete Cart and Cart Items
    const cart = await Cart.findOne({ where: { user_id: id }, transaction });
    if (cart) {
      await CartItem.destroy({ where: { cart_id: cart.id }, transaction });
      await Cart.destroy({ where: { id: cart.id }, transaction });
    }

    // Delete Orders, Order Items, and Discount Usages
    const orders = await Order.findAll({ where: { user_id: id }, transaction });
    const orderIds = orders.map(order => order.id);
    if (orderIds.length > 0) {
      await DiscountUsage.destroy({ where: { order_id: orderIds }, transaction });
      await OrderItem.destroy({ where: { order_id: orderIds }, transaction });
      await Order.destroy({ where: { user_id: id }, transaction });
    }

    // Delete Wishlist
    await Wishlist.destroy({ where: { user_id: id }, transaction });

    // Delete Addresses
    await Address.destroy({ where: { user_id: id }, transaction });

    // Delete Otp Verifications
    if (email) {
      await OtpVerification.destroy({
        where: { email },
        transaction
      });
    }

    // Delete User
    const deletedCount = await User.destroy({ where: { id }, transaction });

    await transaction.commit();
    return deletedCount > 0;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const createWholesaleApplication = async (payload) => {
  return WholesaleApplication.create(payload);
};

const listWholesaleApplications = async ({ page = 1, limit = 20, status, search = "" } = {}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {};
  if (status) where.status = status;
  const userWhere = search
    ? {
        [Op.or]: [
          { email: { [Op.like]: `%${search}%` } },
          { "$User.Profile.full_name$": { [Op.like]: `%${search}%` } },
        ],
      }
    : undefined;

  const result = await WholesaleApplication.findAndCountAll({
    where,
    include: [{ model: User, include: [{ model: Role }, { model: Profile }] }],
    ...(userWhere
      ? {
          include: [
            {
              model: User,
              where: userWhere,
              include: [{ model: Role }, { model: Profile }],
              required: true,
            },
          ],
        }
      : {}),
    order: [["id", "DESC"]],
    offset: (safePage - 1) * safeLimit,
    limit: safeLimit,
  });
  return { ...result, page: safePage, limit: safeLimit };
};

const findWholesaleApplicationById = async (id) => {
  return WholesaleApplication.findByPk(id, {
    include: [{ model: User, include: [{ model: Role }, { model: Profile }] }],
  });
};

const updateWholesaleApplicationById = async (id, payload) => {
  await WholesaleApplication.update(payload, { where: { id } });
  return findWholesaleApplicationById(id);
};

const listLatestWholesaleApplicationsByUserIds = async (userIds) => {
  if (!Array.isArray(userIds) || !userIds.length) return [];
  const apps = await WholesaleApplication.findAll({
    where: { user_id: userIds },
    order: [["createdAt", "DESC"]],
  });
  const grouped = new Map();
  for (const app of apps) {
    if (!grouped.has(app.user_id)) grouped.set(app.user_id, app);
  }
  return Array.from(grouped.values());
};

const createWholesaleReviewHistory = async (payload) => {
  return WholesaleReviewHistory.create(payload);
};

const listWholesaleReviewHistory = async (applicationId) => {
  return WholesaleReviewHistory.findAll({
    where: { application_id: applicationId },
    include: [
      {
        model: User,
        as: "admin",
        attributes: ["id", "email"],
        include: [{ model: Profile, attributes: ["full_name"] }],
      },
    ],
    order: [["id", "DESC"]],
  });
};

const getOrderSummariesByUserIds = async (userIds) => {
  if (!userIds || !userIds.length) return [];
  const sequelize = require("../config/database");
  return Order.findAll({
    where: { user_id: userIds },
    attributes: [
      "user_id",
      [
        sequelize.literal(`COUNT(CASE WHEN status != 'cancelled' THEN 1 END)`),
        "total_orders"
      ],
      [
        sequelize.literal(`SUM(CASE WHEN status IN ('confirmed', 'shipping', 'completed') THEN total_amount ELSE 0 END)`),
        "total_spending"
      ]
    ],
    group: ["user_id"],
    raw: true
  });
};

const getUserStats = async () => {
  const { ROLES } = require("../utils/constants");
  
  const totalUsers = await User.count();
  
  const retailUsers = await User.count({
    include: [{
      model: Role,
      where: { name: ROLES.RETAIL_CUSTOMER },
      required: true
    }]
  });
  
  const wholesaleUsers = await User.count({
    include: [{
      model: Role,
      where: { name: ROLES.WHOLESALE_CUSTOMER },
      required: true
    }]
  });
  
  const activeUsers = await User.count({ where: { is_active: true } });
  const disabledUsers = await User.count({ where: { is_active: false } });
  
  const pendingWholesaleApplications = await WholesaleApplication.count({
    where: {
      status: {
        [Op.in]: ["pending", "info_requested"]
      }
    }
  });
  
  return {
    totalUsers,
    retailUsers,
    wholesaleUsers,
    activeUsers,
    disabledUsers,
    pendingWholesaleApplications
  };
};

const findLatestOtp = async (param) => {
  const where = {};
  if (typeof param === "string") {
    if (param.includes("@")) {
      where.email = param;
    } else {
      where.phone = param;
    }
  } else if (param && typeof param === "object") {
    if (param.email) where.email = param.email;
    if (param.phone) where.phone = param.phone;
  }

  if (Object.keys(where).length === 0) return null;

  return OtpVerification.findOne({
    where,
    order: [["createdAt", "DESC"]],
  });
};

const createOrUpdateOtp = async (payload) => {
  const where = {};
  let email = null;
  let phone = null;

  if (payload && typeof payload === "object") {
    email = payload.email || null;
    phone = payload.phone || null;
  }

  if (email) where.email = email;
  if (phone) where.phone = phone;

  if (Object.keys(where).length === 0) {
    throw new Error("Email or Phone is required for OTP");
  }

  const existing = await OtpVerification.findOne({ where });
  if (existing) {
    return existing.update({ otp_code: payload.otp_code, expires_at: payload.expires_at, is_verified: false });
  }
  return OtpVerification.create({ email, phone, otp_code: payload.otp_code, expires_at: payload.expires_at });
};

module.exports = {
  findRoleByName,
  createRoleIfMissing,
  findByEmail,
  findByPhone,
  findByPhoneVariants,
  findById,
  findByIdWithRole,
  create,
  list,
  updateById,
  deleteById,
  createWholesaleApplication,
  listWholesaleApplications,
  findWholesaleApplicationById,
  updateWholesaleApplicationById,
  listLatestWholesaleApplicationsByUserIds,
  createWholesaleReviewHistory,
  listWholesaleReviewHistory,
  getOrderSummariesByUserIds,
  getUserStats,
  findLatestOtp,
  createOrUpdateOtp,
};
