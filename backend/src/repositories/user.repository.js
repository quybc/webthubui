const { Op } = require("sequelize");
const { sequelize, User, Role, Permission, UserPermission, Profile, WholesaleApplication, WholesaleReviewHistory, Order, OtpVerification, DiscountUsage, Cart, CartItem, OrderItem, Address, Wishlist } = require("../models");

const permissionInclude = {
  model: Permission,
  through: { attributes: [] },
};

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
  return User.findByPk(id, { include: [{ model: Role }, permissionInclude, { model: Profile }] });
};

const create = async (payload) => {
  return User.create(
    {
      email: payload.email || null,
      password_hash: payload.password_hash,
      role_id: payload.role_id,
      wholesale_approved: payload.wholesale_approved,
      is_active: payload.is_active,
      is_super_admin: payload.is_super_admin,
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

const list = async ({ page = 1, limit = 20, search = "", roleName, excludeRoleNames, is_active, account_status } = {}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));

  const where = {};
  if (search) {
    const trimmed = String(search).trim();
    const orConditions = [
      { email: { [Op.iLike]: `%${trimmed}%` } },
      { "$Profile.full_name$": { [Op.iLike]: `%${trimmed}%` } },
      { "$Profile.phone$": { [Op.iLike]: `%${trimmed}%` } },
    ];
    const codeMatch = trimmed.match(/^(?:kh)?0*(\d+)$/i);
    if (codeMatch) {
      const numericId = Number(codeMatch[1]);
      if (Number.isInteger(numericId) && numericId > 0) {
        orConditions.push({ id: numericId });
      }
    }
    where[Op.or] = orConditions;
  }
  if (is_active === 0 || is_active === 1) where.is_active = Boolean(is_active);

  const roleWhere = {};
  if (roleName) {
    roleWhere.name = roleName;
  } else if (Array.isArray(excludeRoleNames) && excludeRoleNames.length) {
    roleWhere.name = { [Op.notIn]: excludeRoleNames };
  }

  const include = [
    {
      model: Role,
      ...(Object.keys(roleWhere).length ? { where: roleWhere, required: true } : {}),
    },
    permissionInclude,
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
    subQuery: false,
    distinct: true,
    offset: (safePage - 1) * safeLimit,
    limit: safeLimit,
    order: [["id", "DESC"]],
  });

  return { ...result, page: safePage, limit: safeLimit };
};

const updateById = async (id, payload) => {
  const userFields = ["email", "password_hash", "role_id", "wholesale_approved", "is_active"];
  userFields.push("is_super_admin");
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

const createPermissionIfMissing = async (payload) => {
  const existing = await Permission.findOne({ where: { code: payload.code } });
  if (existing) {
    await existing.update({
      name: payload.name,
      group: payload.group,
      description: payload.description || null,
    });
    return existing;
  }
  return Permission.create(payload);
};

const listPermissions = async () => {
  return Permission.findAll({ order: [["group", "ASC"], ["code", "ASC"]] });
};

const findPermissionsByCodes = async (codes) => {
  const safeCodes = Array.isArray(codes) ? codes.filter(Boolean) : [];
  if (!safeCodes.length) return [];
  return Permission.findAll({ where: { code: { [Op.in]: safeCodes } } });
};

const replaceUserPermissions = async (userId, permissionIds, transaction) => {
  await UserPermission.destroy({ where: { user_id: userId }, transaction });
  if (!Array.isArray(permissionIds) || !permissionIds.length) return [];
  const rows = permissionIds.map((permission_id) => ({ user_id: userId, permission_id }));
  await UserPermission.bulkCreate(rows, { transaction });
  return rows;
};

const listStaff = async ({ page = 1, limit = 20, search = "" } = {}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const where = {};
  if (search) {
    const trimmed = String(search).trim();
    where[Op.or] = [
      { email: { [Op.iLike]: `%${trimmed}%` } },
      { "$Profile.full_name$": { [Op.iLike]: `%${trimmed}%` } },
      { "$Profile.phone$": { [Op.iLike]: `%${trimmed}%` } },
    ];
  }

  const baseInclude = [
    { model: Role, where: { name: { [Op.in]: ["ADMIN", "STAFF"] } }, required: true },
    { model: Profile, required: false },
  ];

  // Tách bước lấy ID (chỉ JOIN 1:1 Role & Profile) để LIMIT không bị nhân dòng bởi Permissions (1:N)
  const { count, rows: idRows } = await User.findAndCountAll({
    where,
    include: baseInclude,
    attributes: ["id"],
    distinct: true,
    offset: (safePage - 1) * safeLimit,
    limit: safeLimit,
    order: [["id", "DESC"]],
  });

  const ids = idRows.map((row) => row.id);
  const rows = ids.length
    ? await User.findAll({
        where: { id: { [Op.in]: ids } },
        include: [
          { model: Role, required: true },
          permissionInclude,
          { model: Profile },
        ],
        order: [["id", "DESC"]],
      })
    : [];

  return { count, rows, page: safePage, limit: safeLimit };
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
  const customerRoleInclude = {
    model: Role,
    where: { name: { [Op.in]: [ROLES.RETAIL_CUSTOMER, ROLES.WHOLESALE_CUSTOMER] } },
    required: true,
  };

  const totalUsers = await User.count({ include: [customerRoleInclude] });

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

  const activeUsers = await User.count({ where: { is_active: true }, include: [customerRoleInclude] });
  const disabledUsers = await User.count({ where: { is_active: false }, include: [customerRoleInclude] });
  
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
    if (param.purpose) where.purpose = param.purpose;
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
  const purpose = payload?.purpose || "general";

  if (payload && typeof payload === "object") {
    email = payload.email || null;
    phone = payload.phone || null;
  }

  if (email) where.email = email;
  if (phone) where.phone = phone;
  where.purpose = purpose;

  if (Object.keys(where).length === 0) {
    throw new Error("Email or Phone is required for OTP");
  }

  const existing = await OtpVerification.findOne({ where });
  if (existing) {
    return existing.update({
      otp_code: payload.otp_code,
      expires_at: payload.expires_at,
      is_verified: false,
      request_count: payload.request_count !== undefined ? payload.request_count : existing.request_count,
      window_started_at: payload.window_started_at !== undefined ? payload.window_started_at : existing.window_started_at,
      last_sent_at: payload.last_sent_at !== undefined ? payload.last_sent_at : existing.last_sent_at,
      verified_at: payload.verified_at !== undefined ? payload.verified_at : null,
      delivery_status: payload.delivery_status !== undefined ? payload.delivery_status : existing.delivery_status,
      delivery_meta:
        payload.delivery_meta !== undefined
          ? JSON.stringify(payload.delivery_meta || {})
          : existing.delivery_meta,
    });
  }
  return OtpVerification.create({
    email,
    phone,
    purpose,
    otp_code: payload.otp_code,
    expires_at: payload.expires_at,
    request_count: payload.request_count !== undefined ? payload.request_count : 1,
    window_started_at: payload.window_started_at || new Date(),
    last_sent_at: payload.last_sent_at || new Date(),
    verified_at: payload.verified_at || null,
    delivery_status: payload.delivery_status || null,
    delivery_meta: JSON.stringify(payload.delivery_meta || {}),
  });
};

module.exports = {
  findRoleByName,
  createRoleIfMissing,
  createPermissionIfMissing,
  listPermissions,
  findPermissionsByCodes,
  replaceUserPermissions,
  findByEmail,
  findByPhone,
  findByPhoneVariants,
  findById,
  findByIdWithRole,
  create,
  list,
  listStaff,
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
