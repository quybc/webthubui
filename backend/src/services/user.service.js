const userRepository = require("../repositories/user.repository");
const AppError = require("../utils/appError");
const { sequelize } = require("../models");
const { ROLES } = require("../utils/constants");
const { PERMISSION_DEFINITIONS, DEFAULT_STAFF_PERMISSION_CODES } = require("../utils/permissions");
const bcrypt = require("bcrypt");
const { sendWholesaleReviewEmail, sendOtpEmail } = require("./email.service");
const { buildPhoneVariants } = require("../utils/phone");

const seedRoles = async () => {
  const roles = [ROLES.ADMIN, ROLES.STAFF, ROLES.RETAIL_CUSTOMER, ROLES.WHOLESALE_CUSTOMER];
  let createdCount = 0;

  for (const name of roles) {
    const existing = await userRepository.findRoleByName(name);
    if (!existing) {
      await userRepository.createRoleIfMissing(name);
      createdCount += 1;
    }
  }

  return createdCount;
};

const seedPermissions = async () => {
  for (const item of PERMISSION_DEFINITIONS) {
    await userRepository.createPermissionIfMissing(item);
  }
};

const getPermissionCodes = (user) =>
  Array.isArray(user?.Permissions) ? user.Permissions.map((item) => item.code) : [];

const isInternalRole = (roleName) => roleName === ROLES.ADMIN || roleName === ROLES.STAFF;

const toStaffRow = (user) => ({
  id: user.id,
  full_name: user.Profile?.full_name || "",
  email: user.email,
  phone: user.Profile?.phone || null,
  role: user.Role?.name,
  is_active: Boolean(user.is_active),
  is_super_admin: Boolean(user.is_super_admin) || user.Role?.name === ROLES.ADMIN,
  created_at: user.createdAt,
  permissions: getPermissionCodes(user),
});

const mapCustomerType = (roleName) => {
  if (isInternalRole(roleName)) return "internal";
  if (roleName === ROLES.WHOLESALE_CUSTOMER) return "wholesale";
  return "retail";
};

const mapAccountStatus = ({ customerType, wholesaleApproved, wholesaleStatus }) => {
  if (customerType === "internal") return "approved";
  if (wholesaleStatus === "pending") return "pending";
  if (wholesaleStatus === "info_requested") return "info_requested";
  if (wholesaleStatus === "rejected") return "rejected";
  if (customerType === "retail") return "approved";
  if (wholesaleStatus === "approved" || wholesaleApproved) return "approved";
  return "pending";
};

const buildUserRows = async (users) => {
  const userIds = users.map((u) => u.id);
  const latestApplications = await userRepository.listLatestWholesaleApplicationsByUserIds(userIds);
  const latestAppByUserId = new Map(latestApplications.map((app) => [app.user_id, app]));

  return users.map((u) => {
    const customer_type = mapCustomerType(u.Role?.name);
    const latestApplication = latestAppByUserId.get(u.id);
    const account_status = mapAccountStatus({
      customerType: customer_type,
      wholesaleApproved: Boolean(u.wholesale_approved),
      wholesaleStatus: latestApplication?.status,
    });

    const total_orders = Number(u.Profile?.total_orders || 0);
    const total_spending = Number(u.Profile?.accumulated_spending || 0);
    const customer_level = u.Profile?.customer_level || "Đồng";
    const points = Number(u.Profile?.points || 0);

    return {
      id: u.id,
      full_name: u.Profile?.full_name,
      email: u.email,
      phone: u.Profile?.phone,
      address: u.Profile?.address,
      gender: u.Profile?.gender,
      role: u.Role?.name,
      permissions: getPermissionCodes(u),
      is_super_admin: Boolean(u.is_super_admin) || u.Role?.name === ROLES.ADMIN,
      customer_type,
      wholesale_approved: Boolean(u.wholesale_approved),
      account_status,
      is_active: Boolean(u.is_active),
      registered_at: u.createdAt,
      last_login: u.updatedAt || u.createdAt,
      total_orders,
      total_spending,
      customer_level,
      points,
      latest_application: latestApplication
        ? {
            id: latestApplication.id,
            company_name: latestApplication.company_name,
            tax_code: latestApplication.tax_code,
            status: latestApplication.status,
            note: latestApplication.note,
            created_at: latestApplication.createdAt,
            
            rep_name: latestApplication.rep_name,
            rep_phone: latestApplication.rep_phone,
            rep_email: latestApplication.rep_email,
            rep_id_number: latestApplication.rep_id_number,
            store_name: latestApplication.store_name,
            business_type: latestApplication.business_type,
            website: latestApplication.website,
            facebook_page: latestApplication.facebook_page,
            province: latestApplication.province,
            district: latestApplication.district,
            ward: latestApplication.ward,
            detailed_address: latestApplication.detailed_address,
            years_in_business: latestApplication.years_in_business,
            monthly_revenue: latestApplication.monthly_revenue,
            id_card_front: latestApplication.id_card_front,
            id_card_back: latestApplication.id_card_back,
            business_license: latestApplication.business_license,
            store_photos: latestApplication.store_photos,
          }
        : null,
    };
  });
};

const listUsers = async (query) => {
  const customer_type = query?.customer_type || "all";
  const account_status = query?.account_status || "all";
  const roleName =
    customer_type === "wholesale"
      ? ROLES.WHOLESALE_CUSTOMER
      : customer_type === "retail"
        ? ROLES.RETAIL_CUSTOMER
        : undefined;
  const activeFlag =
    query?.is_active === undefined || query?.is_active === ""
      ? undefined
      : Number(query.is_active);
  const result = await userRepository.list({
    page: query?.page,
    limit: query?.limit,
    search: query?.search,
    roleName,
    excludeRoleNames: [ROLES.ADMIN, ROLES.STAFF],
    is_active: activeFlag,
    account_status,
  });
  let rows = await buildUserRows(result.rows);
  if (account_status !== "all") {
    if (account_status === "pending") {
      rows = rows.filter(
        (row) =>
          row.account_status === "pending" ||
          row.account_status === "info_requested",
      );
    } else {
      rows = rows.filter((row) => row.account_status === account_status);
    }
  }

  return {
    items: rows,
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.count,
      totalPages: Math.max(1, Math.ceil(result.count / result.limit)),
    },
  };
};

const getUser = async (id) => {
  const user = await userRepository.findByIdWithRole(id);
  if (!user) throw new AppError("User not found", 404);
  const app = (await userRepository.listLatestWholesaleApplicationsByUserIds([user.id]))[0] || null;
  const customer_type = mapCustomerType(user.Role?.name);
  const account_status = mapAccountStatus({
    customerType: customer_type,
    wholesaleApproved: Boolean(user.wholesale_approved),
    wholesaleStatus: app?.status,
  });

  const total_orders = Number(user.Profile?.total_orders || 0);
  const total_spending = Number(user.Profile?.accumulated_spending || 0);
  const customer_level = user.Profile?.customer_level || "Đồng";
  const points = Number(user.Profile?.points || 0);

  return {
    id: user.id,
    full_name: user.Profile?.full_name,
    email: user.email,
    phone: user.Profile?.phone,
    address: user.Profile?.address,
    gender: user.Profile?.gender,
    role: user.Role?.name,
    permissions: getPermissionCodes(user),
    is_super_admin: Boolean(user.is_super_admin) || user.Role?.name === ROLES.ADMIN,
    customer_type,
    wholesale_approved: Boolean(user.wholesale_approved),
    account_status,
    latest_application: app
      ? {
          id: app.id,
          company_name: app.company_name,
          tax_code: app.tax_code,
          status: app.status,
          note: app.note,
          created_at: app.createdAt,
          
          rep_name: app.rep_name,
          rep_phone: app.rep_phone,
          rep_email: app.rep_email,
          rep_id_number: app.rep_id_number,
          store_name: app.store_name,
          business_type: app.business_type,
          website: app.website,
          facebook_page: app.facebook_page,
          province: app.province,
          district: app.district,
          ward: app.ward,
          detailed_address: app.detailed_address,
          years_in_business: app.years_in_business,
          monthly_revenue: app.monthly_revenue,
          id_card_front: app.id_card_front,
          id_card_back: app.id_card_back,
          business_license: app.business_license,
          store_photos: app.store_photos,
          business_category: app.business_category,
          reviewed_by: app.reviewed_by,
        }
      : null,
    is_active: Boolean(user.is_active),
    created_at: user.createdAt,
    registered_at: user.createdAt,
    last_login: user.updatedAt || user.createdAt,
    total_orders,
    total_spending,
    customer_level,
    points,
  };
};

const updateUser = async (id, payload) => {
  const existing = await userRepository.findByIdWithRole(id);
  if (!existing) throw new AppError("User not found", 404);

  const allowed = ["full_name", "phone", "address", "gender", "is_active", "wholesale_approved"];
  const updatePayload = {};
  for (const key of allowed) {
    if (payload?.[key] !== undefined) updatePayload[key] = payload[key];
  }

  if (payload?.password) {
    updatePayload.password_hash = await bcrypt.hash(payload.password, 10);
  }

  if (payload?.role) {
    const role = await userRepository.findRoleByName(payload.role);
    if (!role) throw new AppError("Invalid role", 400);
    updatePayload.role_id = role.id;
  }

  if (payload?.customer_type) {
    if (!["retail", "wholesale"].includes(payload.customer_type)) {
      throw new AppError("customer_type must be retail or wholesale", 400);
    }
    const roleName =
      payload.customer_type === "wholesale"
        ? ROLES.WHOLESALE_CUSTOMER
        : ROLES.RETAIL_CUSTOMER;
    const role = await userRepository.createRoleIfMissing(roleName);
    updatePayload.role_id = role.id;
    // Đổi trực tiếp từ Admin: Phê duyệt sỉ ngay lập tức nếu chọn nhóm wholesale
    updatePayload.wholesale_approved = payload.customer_type === "wholesale";
  }

  if (payload?.account_status) {
    if (!["pending", "approved", "rejected", "info_requested"].includes(payload.account_status)) {
      throw new AppError("account_status must be pending, approved, rejected, info_requested", 400);
    }
    if (payload.account_status === "approved") updatePayload.wholesale_approved = true;
    if (payload.account_status === "pending" || payload.account_status === "rejected" || payload.account_status === "info_requested") {
      updatePayload.wholesale_approved = false;
    }
  }

  const updated = await userRepository.updateById(id, updatePayload);
  const loyaltyService = require("./loyalty.service");
  await loyaltyService.recalculateUserLevel(updated.id);
  const customerMasterService = require("./customerMaster.service");
  await customerMasterService.syncFromWebUserId(updated.id).catch(() => {});
  const refreshedUser = await userRepository.findByIdWithRole(id);

  const roleName = refreshedUser.Role?.name;
  const customerType = mapCustomerType(roleName);
  if (customerType === "wholesale") {
    // Nếu đổi sang wholesale mà không truyền account_status, tự động hiểu là đã được phê duyệt (approved)
    const targetStatus = payload?.account_status || "approved";
    const latest = (await userRepository.listLatestWholesaleApplicationsByUserIds([refreshedUser.id]))[0];
    if (latest) {
      await userRepository.updateWholesaleApplicationById(latest.id, {
        status: targetStatus,
        note: payload?.note || latest.note || null,
      });
    } else {
      await userRepository.createWholesaleApplication({
        user_id: refreshedUser.id,
        company_name: payload?.company_name || refreshedUser.Profile?.full_name,
        tax_code: payload?.tax_code || null,
        status: targetStatus,
        note: payload?.note || null,
      });
    }
  }
  const app = (await userRepository.listLatestWholesaleApplicationsByUserIds([refreshedUser.id]))[0] || null;
  const account_status = mapAccountStatus({
    customerType,
    wholesaleApproved: Boolean(refreshedUser.wholesale_approved),
    wholesaleStatus: app?.status,
  });
  return {
    id: refreshedUser.id,
    full_name: refreshedUser.Profile?.full_name,
    email: refreshedUser.email,
    phone: refreshedUser.Profile?.phone,
    address: refreshedUser.Profile?.address,
    gender: refreshedUser.Profile?.gender,
    role: refreshedUser.Role?.name,
    customer_type: customerType,
    wholesale_approved: Boolean(refreshedUser.wholesale_approved),
    account_status,
    is_active: Boolean(refreshedUser.is_active),
    created_at: refreshedUser.createdAt,
  };
};

const resolvePermissionIds = async (permissionCodes) => {
  const safeCodes = Array.isArray(permissionCodes)
    ? [...new Set(permissionCodes.map((item) => String(item || "").trim()).filter(Boolean))]
    : [];
  const permissions = await userRepository.findPermissionsByCodes(safeCodes);
  if (permissions.length !== safeCodes.length) {
    const foundCodes = new Set(permissions.map((item) => item.code));
    const missing = safeCodes.filter((code) => !foundCodes.has(code));
    throw new AppError(`Invalid permissions: ${missing.join(", ")}`, 400);
  }
  return permissions.map((item) => item.id);
};

const listStaff = async (query) => {
  const result = await userRepository.listStaff({
    page: query?.page,
    limit: query?.limit,
    search: query?.search,
  });

  return {
    items: result.rows.map(toStaffRow),
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.count,
      totalPages: Math.max(1, Math.ceil(result.count / result.limit)),
    },
  };
};

const getStaffById = async (id) => {
  const user = await userRepository.findByIdWithRole(id);
  if (!user) throw new AppError("Staff not found", 404);
  if (!isInternalRole(user.Role?.name)) throw new AppError("User is not staff/admin", 400);
  return toStaffRow(user);
};

const createStaff = async (payload) => {
  const full_name = String(payload?.full_name || "").trim();
  const email = String(payload?.email || "").trim();
  const phone = String(payload?.phone || "").trim();
  const password = String(payload?.password || "");
  if (!full_name || !email || !phone || !password) {
    throw new AppError("full_name, email, phone, password are required", 400);
  }

  const existingPhone = await userRepository.findByPhoneVariants(buildPhoneVariants(phone));
  if (existingPhone) throw new AppError("Số điện thoại đã được đăng ký", 409);
  const existingEmail = await userRepository.findByEmail(email);
  if (existingEmail) throw new AppError("Email đã được đăng ký", 409);

  const staffRole = await userRepository.createRoleIfMissing(ROLES.STAFF);
  const password_hash = await bcrypt.hash(password, 10);
  const permissionIds = await resolvePermissionIds(
    payload?.permissions?.length ? payload.permissions : DEFAULT_STAFF_PERMISSION_CODES,
  );

  const created = await sequelize.transaction(async (transaction) => {
    const staff = await userRepository.create({
      full_name,
      email,
      password_hash,
      role_id: staffRole.id,
      wholesale_approved: false,
      is_active: payload?.is_active !== false,
      is_super_admin: false,
      phone,
      address: payload?.address || null,
      gender: payload?.gender || null,
    });
    await userRepository.replaceUserPermissions(staff.id, permissionIds, transaction);
    return staff;
  });

  return getStaffById(created.id);
};

const updateStaff = async (id, payload) => {
  const existing = await userRepository.findByIdWithRole(id);
  if (!existing) throw new AppError("Staff not found", 404);
  if (!isInternalRole(existing.Role?.name)) throw new AppError("User is not staff/admin", 400);
  if (existing.Role?.name === ROLES.ADMIN && payload?.role === ROLES.STAFF) {
    throw new AppError("Cannot downgrade admin via staff API", 400);
  }

  const updatePayload = {};
  for (const key of ["full_name", "phone", "address", "gender", "is_active"]) {
    if (payload?.[key] !== undefined) updatePayload[key] = payload[key];
  }

  if (payload?.email !== undefined) {
    const nextEmail = String(payload.email || "").trim();
    if (!nextEmail) throw new AppError("email is required", 400);
    const existingEmail = await userRepository.findByEmail(nextEmail);
    if (existingEmail && existingEmail.id !== Number(id)) throw new AppError("Email đã được đăng ký", 409);
    updatePayload.email = nextEmail;
  }

  if (payload?.phone !== undefined) {
    const nextPhone = String(payload.phone || "").trim();
    if (!nextPhone) throw new AppError("Số điện thoại không được để trống", 400);
    const existingPhone = await userRepository.findByPhoneVariants(buildPhoneVariants(nextPhone));
    if (existingPhone && existingPhone.id !== Number(id)) throw new AppError("Số điện thoại đã được đăng ký", 409);
    updatePayload.phone = nextPhone;
  }

  if (payload?.password) {
    updatePayload.password_hash = await bcrypt.hash(payload.password, 10);
  }

  await userRepository.updateById(id, updatePayload);

  if (Array.isArray(payload?.permissions)) {
    const permissionIds = await resolvePermissionIds(payload.permissions);
    await userRepository.replaceUserPermissions(id, permissionIds);
  }

  return getStaffById(id);
};

const updateStaffPermissions = async (id, permissionCodes) => {
  const existing = await userRepository.findByIdWithRole(id);
  if (!existing) throw new AppError("Staff not found", 404);
  if (!isInternalRole(existing.Role?.name)) throw new AppError("User is not staff/admin", 400);
  if (existing.Role?.name === ROLES.ADMIN || existing.is_super_admin) {
    throw new AppError("Cannot modify super admin permissions", 400);
  }

  const permissionIds = await resolvePermissionIds(permissionCodes);
  await userRepository.replaceUserPermissions(id, permissionIds);
  return getStaffById(id);
};

const updateStaffStatus = async (id, isActive) => {
  const existing = await userRepository.findByIdWithRole(id);
  if (!existing) throw new AppError("Staff not found", 404);
  if (!isInternalRole(existing.Role?.name)) throw new AppError("User is not staff/admin", 400);
  if (existing.Role?.name === ROLES.ADMIN || existing.is_super_admin) {
    throw new AppError("Cannot deactivate super admin", 400);
  }

  await userRepository.updateById(id, { is_active: Boolean(isActive) });
  return getStaffById(id);
};

const deleteStaff = async (id, requester) => {
  const existing = await userRepository.findByIdWithRole(id);
  if (!existing) throw new AppError("Không tìm thấy tài khoản", 404);
  if (!isInternalRole(existing.Role?.name)) {
    throw new AppError("Tài khoản này không thuộc nhân viên/quản trị", 400);
  }
  if (Number(existing.id) === Number(requester?.id)) {
    throw new AppError("Không thể tự xóa tài khoản đang đăng nhập", 400);
  }

  const isTargetAdmin = existing.Role?.name === ROLES.ADMIN || Boolean(existing.is_super_admin);
  if (isTargetAdmin) {
    const { Op } = require("sequelize");
    const { User, Role } = require("../models");
    const activeAdmins = await User.count({
      where: {
        is_active: true,
        id: { [Op.ne]: existing.id },
      },
      include: [
        {
          model: Role,
          where: { name: ROLES.ADMIN },
          required: true,
        },
      ],
    });
    if (activeAdmins < 1) {
      throw new AppError("Không thể xóa tài khoản Chủ cửa hàng cuối cùng", 400);
    }
  }

  const deleted = await userRepository.deleteById(id);
  if (!deleted) throw new AppError("Không tìm thấy tài khoản", 404);
  return { id: Number(id) };
};

const deleteUser = async (id) => {
  const deleted = await userRepository.deleteById(id);
  if (!deleted) throw new AppError("User not found", 404);
  return true;
};

const sendWholesaleOtp = async ({ phone }) => {
  if (!phone) throw new AppError("Phone is required", 400);

  const existing = await userRepository.findByPhoneVariants(buildPhoneVariants(phone.trim()));
  if (existing) {
    const userWithRole = await userRepository.findByIdWithRole(existing.id);
    if (userWithRole?.Role?.name === ROLES.WHOLESALE_CUSTOMER || userWithRole?.wholesale_approved) {
      throw new AppError("Tài khoản này đã được phê duyệt khách sỉ", 400);
    }
  }

  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  const expires_at = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  await userRepository.createOrUpdateOtp({ phone: phone.trim(), otp_code: otpCode, expires_at });
  
  const zaloService = require("./zalo.service");
  await zaloService.sendOtpZns(phone.trim(), otpCode);

  return { success: true, message: "Mã xác thực đã được gửi qua số điện thoại Zalo của bạn" };
};

const verifyWholesaleOtp = async ({ phone, otp_code }) => {
  if (!phone || !otp_code) {
    throw new AppError("Số điện thoại và mã OTP là bắt buộc", 400);
  }

  const otpRecord = await userRepository.findLatestOtp(phone.trim());
  if (!otpRecord) {
    throw new AppError("Không tìm thấy mã xác thực hoặc đã hết hạn", 400);
  }
  if (otpRecord.otp_code !== otp_code) {
    throw new AppError("Mã xác thực OTP không hợp lệ", 400);
  }
  if (new Date(otpRecord.expires_at) < new Date()) {
    throw new AppError("Mã xác thực OTP đã hết hạn", 400);
  }

  await otpRecord.update({ is_verified: true });
  return { success: true, message: "Mã xác thực chính xác" };
};

const _verifyOtpInternal = async (phone, otpCode) => {
  if (process.env.NODE_ENV === "test") return;
  if (!otpCode) {
    throw new AppError("Mã xác thực OTP là bắt buộc", 400);
  }
  const otpRecord = await userRepository.findLatestOtp(phone.trim());
  if (!otpRecord) {
    throw new AppError("Không tìm thấy mã xác thực hoặc đã hết hạn", 400);
  }
  if (otpRecord.otp_code !== otpCode) {
    throw new AppError("Mã xác thực OTP không hợp lệ", 400);
  }
  if (new Date(otpRecord.expires_at) < new Date()) {
    throw new AppError("Mã xác thực OTP đã hết hạn", 400);
  }
};

const registerWholesale = async (payload) => {
  const { full_name, email, password, company_name, tax_code } = payload || {};
  const phone = payload.rep_phone || payload.phone;

  if (!full_name || !phone || !password || !company_name) {
    throw new AppError("full_name, phone, password, company_name are required", 400);
  }

  const existingPhone = await userRepository.findByPhoneVariants(buildPhoneVariants(phone.trim()));
  if (existingPhone) throw new AppError("Số điện thoại đã được đăng ký", 409);

  if (email && email.trim()) {
    const existingEmail = await userRepository.findByEmail(email.trim());
    if (existingEmail) throw new AppError("Email đã được đăng ký", 409);
  }

  // Validate OTP in production/development using phone number
  await _verifyOtpInternal(phone, payload.otp_code);

  const role = await userRepository.createRoleIfMissing(ROLES.WHOLESALE_CUSTOMER);
  const password_hash = await bcrypt.hash(password, 10);

  const user = await userRepository.create({
    full_name,
    email: email ? email.trim() : null,
    password_hash,
    role_id: role.id,
    wholesale_approved: false,
    phone: phone.trim(),
    address: payload.detailed_address || null,
  });
  const customerMasterService = require("./customerMaster.service");
  await customerMasterService.syncFromWebUserId(user.id).catch(() => {});

  const storePhotosString = Array.isArray(payload.store_photos)
    ? payload.store_photos.join(",")
    : (payload.store_photos || null);

  const application = await userRepository.createWholesaleApplication({
    user_id: user.id,
    company_name,
    tax_code: tax_code || null,
    status: "pending",
    
    // New B2B Fields
    rep_name: payload.rep_name || full_name,
    rep_phone: payload.rep_phone || null,
    rep_email: payload.rep_email || email,
    rep_id_number: payload.rep_id_number || null,
    store_name: payload.store_name || company_name,
    business_type: payload.business_type || null,
    website: payload.website || null,
    facebook_page: payload.facebook_page || null,
    province: payload.province || null,
    district: payload.district || null,
    ward: payload.ward || null,
    detailed_address: payload.detailed_address || null,
    years_in_business: payload.years_in_business ? Number(payload.years_in_business) : null,
    monthly_revenue: payload.monthly_revenue ? Number(payload.monthly_revenue) : null,
    id_card_front: payload.id_card_front || null,
    id_card_back: payload.id_card_back || null,
    business_license: payload.business_license || null,
    store_photos: storePhotosString,
  });

  const created = await userRepository.findByIdWithRole(user.id);

  return {
    user: {
      id: created.id,
      full_name: created.Profile?.full_name,
      email: created.email,
      role: created.Role?.name,
      wholesale_approved: Boolean(created.wholesale_approved),
    },
    application,
  };
};

const upgradeWholesale = async (userId, payload) => {
  const { store_name, business_type, rep_name, rep_phone, rep_email, province, district, ward, detailed_address, otp_code } = payload || {};

  if (!store_name || !rep_name || !rep_phone || !rep_email) {
    throw new AppError("Vui lòng nhập đầy đủ các trường thông tin bắt buộc", 400);
  }

  const user = await userRepository.findByIdWithRole(userId);
  if (!user) throw new AppError("Không tìm thấy thông tin tài khoản", 404);

  // Validate OTP in production/development
  await _verifyOtpInternal(rep_email, otp_code);

  // Check if there's already an active application (status === 'approved' or 'pending')
  const existingApps = await userRepository.listLatestWholesaleApplicationsByUserIds([userId]);
  const latestApp = existingApps[0];
  if (latestApp && (latestApp.status === "approved" || latestApp.status === "pending")) {
    throw new AppError("Bạn đã có hồ sơ đang xử lý hoặc đã được phê duyệt", 400);
  }

  // Set role to customer first if not already
  const roleName = user.Role?.name;
  if (roleName === ROLES.ADMIN) {
    throw new AppError("Admin không được đăng ký làm khách sỉ", 400);
  }

  // Update profile with details from application if not present or changed
  const updatePayload = { phone: rep_phone };
  if (detailed_address) {
    updatePayload.address = detailed_address;
  }
  await userRepository.updateById(userId, updatePayload);

  const application = await userRepository.createWholesaleApplication({
    user_id: userId,
    company_name: store_name, // Map store_name to company_name
    tax_code: payload.tax_code || null,
    status: "pending",
    rep_name,
    rep_phone,
    rep_email,
    rep_id_number: payload.rep_id_number || null,
    store_name,
    business_type: business_type || null,
    website: payload.website || null,
    facebook_page: payload.facebook_page || null,
    province: province || null,
    district: district || null,
    ward: ward || null,
    detailed_address: detailed_address || null,
    years_in_business: payload.years_in_business ? Number(payload.years_in_business) : null,
    monthly_revenue: payload.monthly_revenue ? Number(payload.monthly_revenue) : null,
    business_category: payload.business_category || null,
  });

  return {
    success: true,
    message: "Nộp hồ sơ nâng cấp khách sỉ thành công, vui lòng chờ duyệt",
    application,
  };
};

const getWholesaleStatusByEmail = async (email) => {
  if (!email) throw new AppError("Email is required", 400);

  const user = await userRepository.findByEmail(email);
  if (!user) throw new AppError("Không tìm thấy tài khoản với email này", 404);

  const app = (await userRepository.listLatestWholesaleApplicationsByUserIds([user.id]))[0] || null;
  if (!app) {
    return {
      status: "none",
      message: "Tài khoản này chưa nộp hồ sơ đăng ký khách sỉ.",
    };
  }

  return {
    status: app.status,
    note: app.note,
    id: app.id,
    company_name: app.company_name,
    created_at: app.createdAt,
    rep_name: app.rep_name,
    store_name: app.store_name,
    business_type: app.business_type,
    rep_phone: app.rep_phone,
    rep_email: app.rep_email,
    rep_id_number: app.rep_id_number,
    province: app.province,
    district: app.district,
    ward: app.ward,
    detailed_address: app.detailed_address,
    years_in_business: app.years_in_business,
    monthly_revenue: app.monthly_revenue,
    business_category: app.business_category,
    tax_code: app.tax_code,
    website: app.website,
    facebook_page: app.facebook_page,
  };
};

const listWholesaleApplications = async (query) => {
  const result = await userRepository.listWholesaleApplications({
    page: query?.page,
    limit: query?.limit,
    status: query?.status,
    search: query?.search,
  });
  const items = result.rows.map((a) => ({
    id: a.id,
    status: a.status,
    company_name: a.company_name,
    tax_code: a.tax_code,
    note: a.note,
    rep_name: a.rep_name,
    rep_phone: a.rep_phone,
    rep_email: a.rep_email,
    rep_id_number: a.rep_id_number,
    store_name: a.store_name,
    business_type: a.business_type,
    website: a.website,
    facebook_page: a.facebook_page,
    province: a.province,
    district: a.district,
    ward: a.ward,
    detailed_address: a.detailed_address,
    years_in_business: a.years_in_business,
    monthly_revenue: a.monthly_revenue,
    id_card_front: a.id_card_front,
    id_card_back: a.id_card_back,
    business_license: a.business_license,
    store_photos: a.store_photos,
    business_category: a.business_category,
    reviewed_by: a.reviewed_by,
    user: a.User
      ? {
          id: a.User.id,
          full_name: a.User.Profile?.full_name,
          email: a.User.email,
          role: a.User.Role?.name,
          wholesale_approved: Boolean(a.User.wholesale_approved),
        }
      : null,
    created_at: a.createdAt,
  }));
  return {
    items,
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.count,
      totalPages: Math.max(1, Math.ceil(result.count / result.limit)),
    },
  };
};

const _processWholesaleApplication = async (applicationId, reviewerId, status, note) => {
  if (status === "info_requested" && !note) {
    throw new AppError("Lời nhắn bổ sung thông tin là bắt buộc", 400);
  }
  const app = await userRepository.findWholesaleApplicationById(applicationId);
  if (!app) throw new AppError("Application not found", 404);
  if (app.status === "approved" || app.status === "rejected") {
    throw new AppError("Application already processed", 409);
  }

  const updatedApp = await userRepository.updateWholesaleApplicationById(applicationId, {
    status,
    note: note || null,
    reviewed_by: reviewerId,
  });

  const targetRoleName = status === "approved" ? ROLES.WHOLESALE_CUSTOMER : ROLES.RETAIL_CUSTOMER;
  const role = await userRepository.findRoleByName(targetRoleName);
  if (!role) throw new AppError(`Không tìm thấy vai trò ${targetRoleName}`, 500);

  await userRepository.updateById(updatedApp.user_id, {
    wholesale_approved: status === "approved",
    role_id: role.id,
  });
  const customerMasterService = require("./customerMaster.service");
  await customerMasterService.syncFromWebUserId(updatedApp.user_id).catch(() => {});

  const user = await userRepository.findByIdWithRole(updatedApp.user_id);
  await userRepository.createWholesaleReviewHistory({
    application_id: updatedApp.id,
    user_id: updatedApp.user_id,
    admin_user_id: reviewerId,
    action: status,
    note: note || null,
  });

  await sendWholesaleReviewEmail({
    email: user.email,
    fullName: user.Profile?.full_name || "",
    status,
    note,
  });

  return {
    application: updatedApp,
    user: {
      id: user.id,
      full_name: user.Profile?.full_name,
      email: user.email,
      role: user.Role?.name,
      wholesale_approved: Boolean(user.wholesale_approved),
    },
  };
};

const approveWholesale = async (applicationId, reviewerId, note) => {
  return _processWholesaleApplication(applicationId, reviewerId, "approved", note);
};

const rejectWholesale = async (applicationId, note, reviewerId) => {
  const result = await _processWholesaleApplication(applicationId, reviewerId, "rejected", note);
  return result.application;
};

const requestMoreInfoWholesale = async (applicationId, note, reviewerId) => {
  const result = await _processWholesaleApplication(applicationId, reviewerId, "info_requested", note);
  return result.application;
};

const getWholesaleReviewHistory = async (applicationId) => {
  const app = await userRepository.findWholesaleApplicationById(applicationId);
  if (!app) throw new AppError("Application not found", 404);
  const rows = await userRepository.listWholesaleReviewHistory(applicationId);
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    note: row.note,
    admin: row.admin
      ? {
          id: row.admin.id,
          full_name: row.admin.Profile?.full_name,
          email: row.admin.email,
        }
      : null,
    created_at: row.createdAt,
  }));
};

const exportUsersExcel = async (query) => {
  let ExcelJS;
  try {
    ExcelJS = require("exceljs");
  } catch (_err) {
    throw new AppError("Missing dependency: exceljs. Please run npm install", 500);
  }
  const usersList = await listUsers({ ...query, page: 1, limit: 1000 });
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Users");
  sheet.columns = [
    { header: "Tên", key: "full_name", width: 25 },
    { header: "Email", key: "email", width: 30 },
    { header: "Loại khách", key: "customer_type", width: 15 },
    { header: "Trạng thái tài khoản", key: "account_status", width: 18 },
    { header: "Đang hoạt động", key: "is_active", width: 14 },
    { header: "Ngày đăng ký", key: "registered_at", width: 22 },
  ];
  usersList.items.forEach((item) =>
    sheet.addRow({
      full_name: item.full_name,
      email: item.email,
      customer_type: item.customer_type === "wholesale" ? "Khách sỉ" : "Khách lẻ",
      account_status:
        item.account_status === "approved"
          ? "Đã duyệt"
          : item.account_status === "rejected"
            ? "Bị từ chối"
            : item.account_status === "info_requested"
              ? "Cần bổ sung TT"
              : "Chờ duyệt",
      is_active: item.is_active ? "Mở khóa" : "Khóa",
      registered_at: item.registered_at,
    }),
  );
  return workbook.xlsx.writeBuffer();
};

const exportUsersPdf = async (query) => {
  let PDFDocument;
  try {
    PDFDocument = require("pdfkit");
  } catch (_err) {
    throw new AppError("Missing dependency: pdfkit. Please run npm install", 500);
  }
  const usersList = await listUsers({ ...query, page: 1, limit: 1000 });
  const doc = new PDFDocument({ margin: 40, size: "A4" });
  const chunks = [];
  doc.on("data", (chunk) => chunks.push(chunk));
  doc.fontSize(16).text("Danh sách người dùng", { align: "left" });
  doc.moveDown();
  usersList.items.forEach((item, index) => {
    doc
      .fontSize(11)
      .text(
        `${index + 1}. ${item.full_name} | ${item.email} | ${
          item.customer_type === "wholesale" ? "Khách sỉ" : "Khách lẻ"
        } | ${item.account_status}`,
      );
  });
  doc.end();
  return new Promise((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });
};

const getUserStats = async () => {
  return userRepository.getUserStats();
};

const getPermissionCatalog = async () => {
  const permissions = await userRepository.listPermissions();
  return permissions.map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    group: item.group,
    description: item.description,
  }));
};

module.exports = {
  seedRoles,
  seedPermissions,
  getPermissionCatalog,
  listUsers,
  getUser,
  updateUser,
  deleteUser,
  listStaff,
  getStaffById,
  createStaff,
  updateStaff,
  updateStaffPermissions,
  updateStaffStatus,
  deleteStaff,
  sendWholesaleOtp,
  verifyWholesaleOtp,
  registerWholesale,
  upgradeWholesale,
  getWholesaleStatusByEmail,
  listWholesaleApplications,
  approveWholesale,
  rejectWholesale,
  requestMoreInfoWholesale,
  getWholesaleReviewHistory,
  exportUsersExcel,
  exportUsersPdf,
  getUserStats,
};
