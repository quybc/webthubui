const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const userRepository = require("../repositories/user.repository");
const userService = require("./user.service");
const emailService = require("./email.service");
const AppError = require("../utils/appError");
const { ROLES } = require("../utils/constants");

const toSafeUser = (userWithRole) => {
  return {
    id: userWithRole.id,
    full_name: userWithRole.Profile?.full_name,
    email: userWithRole.email,
    phone: userWithRole.Profile?.phone,
    address: userWithRole.Profile?.address,
    gender: userWithRole.Profile?.gender,
    role: userWithRole.Role?.name,
    wholesale_approved: Boolean(userWithRole.wholesale_approved),
    is_active: Boolean(userWithRole.is_active),
    created_at: userWithRole.createdAt,
  };
};

const registerRetail = async (payload) => {
  const { full_name, email, password, phone } = payload || {};

  if (!full_name || !email || !password) {
    throw new AppError("full_name, email, password are required", 400);
  }

  const existing = await userRepository.findByEmail(email);
  if (existing) throw new AppError("Email đã được đăng ký", 409);

  if (phone) {
    const existingPhone = await userRepository.findByPhone(phone.trim());
    if (existingPhone) throw new AppError("Số điện thoại đã được đăng ký", 409);
  }

  const role = await userRepository.createRoleIfMissing(ROLES.RETAIL_CUSTOMER);
  const password_hash = await bcrypt.hash(password, 10);

  const user = await userRepository.create({
    full_name,
    email,
    password_hash,
    role_id: role.id,
    wholesale_approved: false,
    phone: phone ? phone.trim() : null,
  });

  const created = await userRepository.findByIdWithRole(user.id);
  return toSafeUser(created);
};

const register = async (payload) => {
  const customer_type = String(payload?.customer_type || "").toLowerCase();
  if (customer_type === "retail") {
    return registerRetail(payload);
  }
  if (customer_type === "wholesale") {
    return userService.registerWholesale(payload);
  }
  throw new AppError("customer_type must be one of: retail, wholesale", 400);
};

const login = async (payload) => {
  const { email, password } = payload || {};
  if (!email || !password) throw new AppError("email, password are required", 400);

  const user = await userRepository.findByEmail(email);
  if (!user) throw new AppError("Email hoặc mật khẩu không đúng", 401);
  if (!user.is_active) throw new AppError("Tài khoản của bạn đã bị khóa hoặc xóa", 401);

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new AppError("Invalid credentials", 401);

  const userWithRole = await userRepository.findByIdWithRole(user.id);
  const token = jwt.sign(
    { sub: user.id },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  return {
    token,
    user: toSafeUser(userWithRole),
  };
};

const logout = async () => {
  return true;
};

const sendForgotPasswordOtp = async (email) => {
  if (!email) throw new AppError("Email là bắt buộc", 400);
  
  const user = await userRepository.findByEmail(email.trim());
  if (!user) throw new AppError("Không tìm thấy tài khoản với email này", 404);

  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  const expires_at = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  await userRepository.createOrUpdateOtp({ email: email.trim(), otp_code: otpCode, expires_at });
  await emailService.sendResetPasswordOtpEmail({ email: email.trim(), otpCode });

  return { success: true, message: "Mã xác thực đã được gửi qua email" };
};

const verifyResetOtp = async ({ email, otp_code }) => {
  if (!email || !otp_code) {
    throw new AppError("Email và mã OTP là bắt buộc", 400);
  }

  const user = await userRepository.findByEmail(email.trim());
  if (!user) throw new AppError("Không tìm thấy tài khoản với email này", 404);

  const otpRecord = await userRepository.findLatestOtp(email.trim());
  if (!otpRecord) {
    throw new AppError("Không tìm thấy mã xác thực hoặc mã đã hết hạn", 400);
  }
  if (otpRecord.otp_code !== otp_code) {
    throw new AppError("Mã xác thực OTP không hợp lệ", 400);
  }
  if (new Date(otpRecord.expires_at) < new Date()) {
    throw new AppError("Mã xác thực OTP đã hết hạn", 400);
  }

  // Mark OTP as verified in database
  await otpRecord.update({ is_verified: true });

  return { success: true, message: "Mã xác thực chính xác" };
};

const resetPassword = async ({ email, otp_code, new_password }) => {
  if (!email || !otp_code || !new_password) {
    throw new AppError("Email, mã OTP và mật khẩu mới là bắt buộc", 400);
  }
  if (new_password.length < 6) {
    throw new AppError("Mật khẩu mới phải có tối thiểu 6 ký tự", 400);
  }

  const user = await userRepository.findByEmail(email.trim());
  if (!user) throw new AppError("Không tìm thấy tài khoản với email này", 404);

  const otpRecord = await userRepository.findLatestOtp(email.trim());
  if (!otpRecord) {
    throw new AppError("Không tìm thấy mã xác thực hoặc mã đã hết hạn", 400);
  }
  if (otpRecord.otp_code !== otp_code) {
    throw new AppError("Mã xác thực OTP không hợp lệ", 400);
  }
  if (new Date(otpRecord.expires_at) < new Date()) {
    throw new AppError("Mã xác thực OTP đã hết hạn", 400);
  }
  if (!otpRecord.is_verified) {
    throw new AppError("Mã xác thực OTP chưa được xác minh thành công", 400);
  }

  const password_hash = await bcrypt.hash(new_password, 10);
  await userRepository.updateById(user.id, { password_hash });

  // Delete OTP record so it cannot be used again
  await otpRecord.destroy();

  return { success: true, message: "Đặt lại mật khẩu thành công" };
};

module.exports = {
  register,
  registerRetail,
  login,
  logout,
  sendForgotPasswordOtp,
  verifyResetOtp,
  resetPassword,
};
