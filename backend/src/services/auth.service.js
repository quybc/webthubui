const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const userRepository = require("../repositories/user.repository");
const customerMasterRepository = require("../repositories/customerMaster.repository");
const userService = require("./user.service");
const customerMasterService = require("./customerMaster.service");
const AppError = require("../utils/appError");
const { ROLES } = require("../utils/constants");
const { buildPhoneVariants, normalizeVietnamesePhone } = require("../utils/phone");

const OTP_PURPOSES = {
  FORGOT_PASSWORD: "forgot_password",
  ACCOUNT_ACTIVATION: "account_activation",
  REGISTER_VERIFY: "register_verify",
  ADMIN_LOGIN: "admin_login",
};

const isInternalUserRecord = (userWithRole) => {
  const roleName = userWithRole?.Role?.name;
  return Boolean(userWithRole?.is_super_admin) || roleName === ROLES.ADMIN || roleName === ROLES.STAFF;
};

const maskPhone = (phone) => {
  const raw = String(phone || "").trim();
  if (raw.length <= 6) return raw;
  return `${raw.slice(0, 3)}****${raw.slice(-3)}`;
};

const isValidAdminTrustToken = (token, userId) => {
  if (!token) return false;
  try {
    const decoded = jwt.verify(String(token), env.jwt.secret);
    return decoded?.purpose === "admin_2fa_trust" && Number(decoded?.sub) === Number(userId);
  } catch {
    return false;
  }
};

const signAdminTrustToken = (userId, trustDays) => {
  const days = Math.max(1, Number(trustDays) || 3);
  return jwt.sign(
    { sub: userId, purpose: "admin_2fa_trust" },
    env.jwt.secret,
    { expiresIn: `${days}d` }
  );
};

const OTP_EXPIRES_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_SENDS_PER_WINDOW = 3;
const OTP_WINDOW_MS = 15 * 60 * 1000;

const toSafeUser = (userWithRole) => {
  const roleName = userWithRole.Role?.name;
  return {
    id: userWithRole.id,
    full_name: userWithRole.Profile?.full_name,
    email: userWithRole.email,
    phone: userWithRole.Profile?.phone,
    address: userWithRole.Profile?.address,
    gender: userWithRole.Profile?.gender,
    role: roleName,
    permissions: Array.isArray(userWithRole.Permissions) ? userWithRole.Permissions.map((item) => item.code) : [],
    is_super_admin: Boolean(userWithRole.is_super_admin) || roleName === ROLES.ADMIN,
    wholesale_approved: Boolean(userWithRole.wholesale_approved),
    is_active: Boolean(userWithRole.is_active),
    created_at: userWithRole.createdAt,
  };
};

const buildSupportDetails = (phone) => ({
  phone: phone.trim(),
  support_message:
    "Neu chua nhan duoc OTP qua Zalo, vui long kiem tra Zalo gan voi so nay hoac lien he CSKH de duoc ho tro xac minh va gui lai OTP.",
});

const buildOtp = () => Math.floor(100000 + Math.random() * 900000).toString();

const resolveOtpDeliveryStatus = (deliveryResult = {}) => {
  if (deliveryResult.success) return "sent";
  if (deliveryResult.stub) return "stub";
  if (deliveryResult.blocked) return "blocked";
  return "failed";
};

const registerRetail = async (payload) => {
  const { full_name, email, password, phone } = payload || {};

  if (!full_name || !phone || !password) {
    throw new AppError("full_name, phone, password are required", 400);
  }

  const existingPhone = await userRepository.findByPhoneVariants(buildPhoneVariants(phone.trim()));
  if (existingPhone) throw new AppError("So dien thoai da duoc dang ky", 409);

  if (email && email.trim()) {
    const existingEmail = await userRepository.findByEmail(email.trim());
    if (existingEmail) throw new AppError("Email da duoc dang ky", 409);
  }

  const role = await userRepository.createRoleIfMissing(ROLES.RETAIL_CUSTOMER);
  const password_hash = await bcrypt.hash(password, 10);

  const user = await userRepository.create({
    full_name,
    email: email ? email.trim() : null,
    password_hash,
    role_id: role.id,
    wholesale_approved: false,
    phone: phone.trim(),
  });

  const created = await userRepository.findByIdWithRole(user.id);
  await customerMasterService.syncFromWebUserId(user.id).catch(() => {});
  return toSafeUser(created);
};

const register = async (payload) => registerRetail(payload);

const sendOtpToPhone = async (phone, purpose = OTP_PURPOSES.FORGOT_PASSWORD) => {
  const safePhone = phone.trim();
  const now = Date.now();
  const existingOtp = await userRepository.findLatestOtp({ phone: safePhone, purpose });

  if (existingOtp?.last_sent_at) {
    const elapsed = now - new Date(existingOtp.last_sent_at).getTime();
    if (elapsed < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.max(1, Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000));
      throw new AppError(`Vui long cho ${retryAfterSeconds} giay truoc khi gui lai OTP`, 429, {
        code: "OTP_RESEND_COOLDOWN",
        details: {
          retry_after_seconds: retryAfterSeconds,
          ...buildSupportDetails(safePhone),
        },
      });
    }
  }

  const existingWindowStartedAt = existingOtp?.window_started_at ? new Date(existingOtp.window_started_at).getTime() : now;
  const isWithinWindow = now - existingWindowStartedAt < OTP_WINDOW_MS;
  const requestCount = isWithinWindow ? Number(existingOtp?.request_count || 0) : 0;

  if (requestCount >= OTP_MAX_SENDS_PER_WINDOW) {
    throw new AppError("Ban da vuot qua gioi han gui OTP. Vui long thu lai sau 15 phut hoac lien he CSKH.", 429, {
      code: "OTP_RATE_LIMIT_EXCEEDED",
      details: {
        retry_after_seconds: Math.ceil(OTP_WINDOW_MS / 1000),
        ...buildSupportDetails(safePhone),
      },
    });
  }

  const sentAt = new Date(now);
  const expires_at = new Date(now + OTP_EXPIRES_MS);
  const nextWindowStartedAt = isWithinWindow ? new Date(existingWindowStartedAt) : sentAt;
  const otpCode = buildOtp();

  const otpRecord = await userRepository.createOrUpdateOtp({
    phone: safePhone,
    purpose,
    otp_code: otpCode,
    expires_at,
    request_count: requestCount + 1,
    window_started_at: nextWindowStartedAt,
    last_sent_at: sentAt,
    verified_at: null,
    delivery_status: "pending",
    delivery_meta: {},
  });

  const zaloService = require("./zalo.service");
  const deliveryResult = await zaloService.sendOtpZns(safePhone, otpCode, {
    purpose,
    expiresInMinutes: Math.floor(OTP_EXPIRES_MS / 60000),
  });

  await otpRecord.update({
    delivery_status: resolveOtpDeliveryStatus(deliveryResult),
    delivery_meta: JSON.stringify(deliveryResult || {}),
  });

  if (!deliveryResult?.success && !deliveryResult?.stub) {
    throw new AppError("Khong the gui OTP qua Zalo luc nay. Vui long thu lai hoac lien he CSKH de duoc ho tro.", 503, {
      code: "OTP_ZALO_DELIVERY_FAILED",
      details: {
        purpose,
        delivery_status: resolveOtpDeliveryStatus(deliveryResult),
        zalo_message: deliveryResult?.message || deliveryResult?.error || null,
        ...buildSupportDetails(safePhone),
      },
    });
  }

  return {
    otpCode,
    delivery_status: resolveOtpDeliveryStatus(deliveryResult),
    expires_in_seconds: Math.floor(OTP_EXPIRES_MS / 1000),
    retry_after_seconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
  };
};

const verifyPhoneOtpOrThrow = async ({ phone, otp_code, purpose = OTP_PURPOSES.FORGOT_PASSWORD }) => {
  const otpRecord = await userRepository.findLatestOtp({ phone: phone.trim(), purpose });
  if (!otpRecord) {
    throw new AppError("Khong tim thay ma xac thuc hoac ma da het han", 400, {
      code: "OTP_NOT_FOUND",
    });
  }
  if (otpRecord.otp_code !== otp_code) {
    throw new AppError("Ma xac thuc OTP khong hop le", 400, {
      code: "OTP_INVALID",
    });
  }
  if (new Date(otpRecord.expires_at) < new Date()) {
    throw new AppError("Ma xac thuc OTP da het han", 400, {
      code: "OTP_EXPIRED",
    });
  }

  return otpRecord;
};

const login = async (payload, reqMeta = {}) => {
  const { phone, password, trusted_device_token } = payload || {};
  if (!phone || !password) throw new AppError("phone, password are required", 400);

  const user = await userRepository.findByPhoneVariants(buildPhoneVariants(phone.trim()));
  if (!user) {
    const phoneNormalized = normalizeVietnamesePhone(phone.trim());
    const customerMaster = phoneNormalized
      ? await customerMasterRepository.findByPhoneNormalized(phoneNormalized)
      : null;

    if (customerMaster && !customerMaster.has_web_account) {
      throw new AppError("So dien thoai nay da co du lieu mua hang. Vui long kich hoat tai khoan.", 403, {
        code: "ACCOUNT_ACTIVATION_REQUIRED",
        details: {
          next_step: "activate_account",
          activate_account_url: `/activate-account?phone=${encodeURIComponent(phone.trim())}`,
        },
      });
    }
    throw new AppError("So dien thoai chua duoc dang ky", 404);
  }
  if (!user.is_active) throw new AppError("Tai khoan cua ban da bi khoa hoac xoa", 401);

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new AppError("Mat khau khong chinh xac", 401);

  const userWithRole = await userRepository.findByIdWithRole(user.id);
  const securityService = require("./security.service");

  if (isInternalUserRecord(userWithRole)) {
    const ipCheck = await securityService.checkAndTrackAdminIp({
      ip: reqMeta.ip,
      userId: user.id,
      identifier: userWithRole.Profile?.phone || userWithRole.email || phone.trim(),
    });
    if (!ipCheck.allowed) {
      throw new AppError(
        `Đã vượt quá giới hạn truy cập quản trị (${ipCheck.max} IP). Vui lòng liên hệ quản trị viên để gỡ bớt IP cũ.`,
        403,
        { code: "ADMIN_IP_LIMIT_EXCEEDED" }
      );
    }

    const policy = await securityService.getPolicyConfig();
    if (policy.adminOtpEnabled && !isValidAdminTrustToken(trusted_device_token, user.id)) {
      const targetPhone = String(userWithRole.Profile?.phone || phone.trim()).trim();
      if (!targetPhone) {
        throw new AppError("Tài khoản quản trị chưa có số điện thoại Zalo để nhận OTP.", 400);
      }
      const otpResult = await issuePhoneOtp({
        phone: targetPhone,
        purpose: OTP_PURPOSES.ADMIN_LOGIN,
      });
      const challengeToken = jwt.sign(
        { sub: user.id, phone: targetPhone, purpose: "admin_login_challenge" },
        env.jwt.secret,
        { expiresIn: "10m" }
      );
      return {
        otp_required: true,
        challenge_token: challengeToken,
        phone_masked: maskPhone(targetPhone),
        trust_days: policy.adminOtpTrustDays,
        retry_after_seconds: otpResult.retry_after_seconds,
        expires_in_seconds: otpResult.expires_in_seconds,
      };
    }
  }

  const token = jwt.sign({ sub: user.id }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });

  return {
    token,
    user: toSafeUser(userWithRole),
  };
};

const verifyAdminLoginOtp = async ({ challenge_token, otp_code }, reqMeta = {}) => {
  if (!challenge_token || !otp_code) {
    throw new AppError("Vui lòng nhập đầy đủ mã xác thực OTP.", 400);
  }
  let decoded;
  try {
    decoded = jwt.verify(String(challenge_token), env.jwt.secret);
  } catch {
    throw new AppError("Phiên xác thực OTP đã hết hạn. Vui lòng đăng nhập lại.", 401, {
      code: "OTP_CHALLENGE_EXPIRED",
    });
  }
  if (decoded?.purpose !== "admin_login_challenge" || !decoded?.sub || !decoded?.phone) {
    throw new AppError("Phiên xác thực OTP không hợp lệ.", 401);
  }

  const otpRecord = await verifyPhoneOtpOrThrow({
    phone: String(decoded.phone),
    otp_code: String(otp_code).trim(),
    purpose: OTP_PURPOSES.ADMIN_LOGIN,
  });
  await otpRecord.update({ is_verified: true, verified_at: new Date() });

  const userWithRole = await userRepository.findByIdWithRole(decoded.sub);
  if (!userWithRole || !userWithRole.is_active) {
    throw new AppError("Tài khoản đã bị khóa hoặc không tồn tại.", 401);
  }

  const securityService = require("./security.service");
  const ipCheck = await securityService.checkAndTrackAdminIp({
    ip: reqMeta.ip,
    userId: userWithRole.id,
    identifier: userWithRole.Profile?.phone || userWithRole.email || decoded.phone,
  });
  if (!ipCheck.allowed) {
    throw new AppError(
      `Đã vượt quá giới hạn truy cập quản trị (${ipCheck.max} IP). Vui lòng liên hệ quản trị viên để gỡ bớt IP cũ.`,
      403,
      { code: "ADMIN_IP_LIMIT_EXCEEDED" }
    );
  }

  const policy = await securityService.getPolicyConfig();
  const token = jwt.sign({ sub: userWithRole.id }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
  const trusted_device_token = signAdminTrustToken(userWithRole.id, policy.adminOtpTrustDays);

  return {
    token,
    trusted_device_token,
    trust_days: policy.adminOtpTrustDays,
    user: toSafeUser(userWithRole),
  };
};

const resendAdminLoginOtp = async ({ challenge_token }) => {
  if (!challenge_token) throw new AppError("Phiên xác thực OTP không hợp lệ.", 400);
  let decoded;
  try {
    decoded = jwt.verify(String(challenge_token), env.jwt.secret);
  } catch {
    throw new AppError("Phiên xác thực OTP đã hết hạn. Vui lòng đăng nhập lại.", 401);
  }
  if (decoded?.purpose !== "admin_login_challenge" || !decoded?.phone) {
    throw new AppError("Phiên xác thực OTP không hợp lệ.", 401);
  }
  const otpResult = await issuePhoneOtp({
    phone: String(decoded.phone),
    purpose: OTP_PURPOSES.ADMIN_LOGIN,
  });
  return {
    success: true,
    phone_masked: maskPhone(decoded.phone),
    retry_after_seconds: otpResult.retry_after_seconds,
    expires_in_seconds: otpResult.expires_in_seconds,
  };
};

const logout = async () => true;

const sendForgotPasswordOtp = async (phone) => {
  if (!phone) throw new AppError("So dien thoai la bat buoc", 400);

  const safePhone = phone.trim();
  const user = await userRepository.findByPhoneVariants(buildPhoneVariants(safePhone));
  if (!user) {
    const phoneNormalized = normalizeVietnamesePhone(safePhone);
    const customerMaster = phoneNormalized
      ? await customerMasterRepository.findByPhoneNormalized(phoneNormalized)
      : null;

    if (customerMaster && !customerMaster.has_web_account) {
      throw new AppError("So dien thoai nay chua co mat khau dang nhap. Vui long kich hoat tai khoan truoc.", 403, {
        code: "ACCOUNT_ACTIVATION_REQUIRED",
        details: {
          next_step: "activate_account",
          activate_account_url: `/activate-account?phone=${encodeURIComponent(safePhone)}`,
          ...buildSupportDetails(safePhone),
        },
      });
    }
    throw new AppError("Khong tim thay tai khoan voi so dien thoai nay. Vui long kiem tra lai hoac dang ky tai khoan moi.", 404, {
      code: "ACCOUNT_NOT_FOUND",
      details: {
        next_step: "register",
      },
    });
  }

  const otpResult = await sendOtpToPhone(safePhone, OTP_PURPOSES.FORGOT_PASSWORD);

  return {
    success: true,
    message: "Ma OTP da duoc gui qua Zalo cua so dien thoai da dang ky",
    delivery_status: otpResult.delivery_status,
    expires_in_seconds: otpResult.expires_in_seconds,
    retry_after_seconds: otpResult.retry_after_seconds,
  };
};

const requestAccountActivationOtp = async (phone) => {
  if (!phone) throw new AppError("So dien thoai la bat buoc", 400);

  const safePhone = phone.trim();
  const phoneNormalized = normalizeVietnamesePhone(safePhone);
  if (!phoneNormalized) throw new AppError("So dien thoai khong hop le", 400);

  const user = await userRepository.findByPhoneVariants(buildPhoneVariants(safePhone));
  if (user) {
    throw new AppError("So dien thoai nay da co tai khoan. Ban co the dang nhap hoac dung quen mat khau.", 409);
  }

  const customerMaster = await customerMasterRepository.findByPhoneNormalized(phoneNormalized);
  if (!customerMaster) {
    throw new AppError("So dien thoai nay chua co du lieu khach hang de kich hoat.", 404);
  }

  await sendOtpToPhone(safePhone, OTP_PURPOSES.ACCOUNT_ACTIVATION);
  await customerMasterRepository.update(customerMaster.id, {
    activation_status: "invited",
    activation_invited_at: new Date(),
    last_sync_at: new Date(),
  });

  return {
    success: true,
    customer: {
      id: customerMaster.id,
      full_name: customerMaster.full_name || "",
      phone: customerMaster.phone,
      order_count: Number(customerMaster.order_count) || 0,
      purchased_amount: Number(customerMaster.purchased_amount) || 0,
    },
  };
};

const activateAccount = async ({ phone, otp_code, password }) => {
  if (!phone || !otp_code || !password) {
    throw new AppError("So dien thoai, ma OTP va mat khau la bat buoc", 400);
  }
  if (String(password).length < 6) {
    throw new AppError("Mat khau phai co toi thieu 6 ky tu", 400);
  }

  const safePhone = phone.trim();
  const phoneNormalized = normalizeVietnamesePhone(safePhone);
  if (!phoneNormalized) throw new AppError("So dien thoai khong hop le", 400);

  const existingUser = await userRepository.findByPhoneVariants(buildPhoneVariants(safePhone));
  if (existingUser) {
    throw new AppError("So dien thoai nay da co tai khoan. Vui long dang nhap.", 409);
  }

  const customerMaster = await customerMasterRepository.findByPhoneNormalized(phoneNormalized);
  if (!customerMaster) {
    throw new AppError("Khong tim thay du lieu khach hang de kich hoat tai khoan", 404);
  }

  const otpRecord = await verifyPhoneOtpOrThrow({
    phone: safePhone,
    otp_code,
    purpose: OTP_PURPOSES.ACCOUNT_ACTIVATION,
  });

  const role = await userRepository.createRoleIfMissing(ROLES.RETAIL_CUSTOMER);
  const password_hash = await bcrypt.hash(password, 10);
  const createdUser = await userRepository.create({
    full_name: customerMaster.full_name || `Khach ${safePhone}`,
    email: customerMaster.email || null,
    password_hash,
    role_id: role.id,
    wholesale_approved: false,
    is_active: true,
    phone: safePhone,
  });

  await customerMasterRepository.update(customerMaster.id, {
    has_web_account: true,
    activation_status: "activated",
    activated_at: new Date(),
    web_user_id: createdUser.id,
    last_sync_at: new Date(),
  });
  await customerMasterService.syncFromWebUserId(createdUser.id).catch(() => {});
  await otpRecord.destroy();

  const userWithRole = await userRepository.findByIdWithRole(createdUser.id);
  const token = jwt.sign({ sub: createdUser.id }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });

  return {
    token,
    user: toSafeUser(userWithRole),
  };
};

const verifyResetOtp = async ({ phone, otp_code }) => {
  if (!phone || !otp_code) {
    throw new AppError("So dien thoai va ma OTP la bat buoc", 400);
  }

  const safePhone = phone.trim();
  const user = await userRepository.findByPhoneVariants(buildPhoneVariants(safePhone));
  if (!user) throw new AppError("Khong tim thay tai khoan voi so dien thoai nay", 404);

  const otpRecord = await verifyPhoneOtpOrThrow({
    phone: safePhone,
    otp_code,
    purpose: OTP_PURPOSES.FORGOT_PASSWORD,
  });

  await otpRecord.update({ is_verified: true, verified_at: new Date() });

  return { success: true, message: "Ma xac thuc chinh xac" };
};

const resetPassword = async ({ phone, otp_code, new_password }) => {
  if (!phone || !otp_code || !new_password) {
    throw new AppError("So dien thoai, ma OTP va mat khau moi la bat buoc", 400);
  }
  if (new_password.length < 6) {
    throw new AppError("Mat khau moi phai co toi thieu 6 ky tu", 400);
  }

  const safePhone = phone.trim();
  const user = await userRepository.findByPhoneVariants(buildPhoneVariants(safePhone));
  if (!user) throw new AppError("Khong tim thay tai khoan voi so dien thoai nay", 404);

  const otpRecord = await verifyPhoneOtpOrThrow({
    phone: safePhone,
    otp_code,
    purpose: OTP_PURPOSES.FORGOT_PASSWORD,
  });
  if (!otpRecord.is_verified) {
    throw new AppError("Ma xac thuc OTP chua duoc xac minh thanh cong", 400, {
      code: "OTP_NOT_VERIFIED",
    });
  }

  const password_hash = await bcrypt.hash(new_password, 10);
  await userRepository.updateById(user.id, { password_hash });
  await otpRecord.destroy();

  if (!user.is_active) {
    return { success: true, message: "Dat lai mat khau thanh cong" };
  }

  const userWithRole = await userRepository.findByIdWithRole(user.id);
  const token = jwt.sign({ sub: user.id }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });

  return {
    success: true,
    message: "Dat lai mat khau thanh cong",
    token,
    user: toSafeUser(userWithRole),
  };
};

const sendRegisterOtp = async (phone) => {
  if (!phone) throw new AppError("So dien thoai la bat buoc", 400);

  const safePhone = phone.trim();
  const phoneNormalized = normalizeVietnamesePhone(safePhone);
  if (!phoneNormalized) throw new AppError("So dien thoai khong hop le", 400);

  const existingPhone = await userRepository.findByPhoneVariants(buildPhoneVariants(safePhone));
  if (existingPhone) throw new AppError("So dien thoai da duoc dang ky", 409);

  const otpResult = await sendOtpToPhone(safePhone, OTP_PURPOSES.REGISTER_VERIFY);

  return {
    success: true,
    message: "Ma OTP da duoc gui qua Zalo cua so dien thoai nay",
    delivery_status: otpResult.delivery_status,
    expires_in_seconds: otpResult.expires_in_seconds,
    retry_after_seconds: otpResult.retry_after_seconds,
  };
};

const verifyRegisterOtp = async ({ phone, otp_code }) => {
  if (!phone || !otp_code) {
    throw new AppError("So dien thoai va ma OTP la bat buoc", 400);
  }

  const otpRecord = await verifyPhoneOtpOrThrow({
    phone: phone.trim(),
    otp_code: String(otp_code).trim(),
    purpose: OTP_PURPOSES.REGISTER_VERIFY,
  });

  await otpRecord.update({ is_verified: true, verified_at: new Date() });

  return { success: true, message: "Xac thuc so dien thoai thanh cong" };
};

module.exports = {
  register,
  registerRetail,
  login,
  verifyAdminLoginOtp,
  resendAdminLoginOtp,
  logout,
  sendRegisterOtp,
  verifyRegisterOtp,
  requestAccountActivationOtp,
  activateAccount,
  sendForgotPasswordOtp,
  verifyResetOtp,
  resetPassword,
};
