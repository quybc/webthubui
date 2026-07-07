const authService = require("../services/auth.service");
const AppError = require("../utils/appError");
const { sendSuccess } = require("../utils/response");

const CUSTOMER_TYPES = ["retail", "wholesale"];

const validateRegisterPayload = (payload) => {
  const full_name = String(payload?.full_name || "").trim();
  const phone = String(payload?.phone || "").trim();
  const password = String(payload?.password || "");
  const customer_type = String(payload?.customer_type || "").trim().toLowerCase();
  const company_name = String(payload?.company_name || "").trim();

  if (!full_name || !phone || !password) {
    return "full_name, phone, password are required";
  }

  if (!customer_type) return "customer_type is required";
  if (!CUSTOMER_TYPES.includes(customer_type)) {
    return "customer_type must be one of: retail, wholesale";
  }

  if (customer_type === "wholesale" && !company_name) {
    return "company_name is required for wholesale customer";
  }

  return null;
};

const register = async (req, res, next) => {
  try {
    const errorMessage = validateRegisterPayload(req.body);
    if (errorMessage) throw new AppError(errorMessage, 400);
    const user = await authService.register(req.body);
    return sendSuccess(res, user, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    await authService.logout();
    return sendSuccess(res, {}, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const { phone } = req.body || {};
    const result = await authService.sendForgotPasswordOtp(phone);
    return sendSuccess(res, result, "Mã OTP đã được gửi về số điện thoại Zalo của bạn", 200);
  } catch (err) {
    return next(err);
  }
};

const verifyResetOtp = async (req, res, next) => {
  try {
    const { phone, otp_code } = req.body || {};
    const result = await authService.verifyResetOtp({ phone, otp_code });
    return sendSuccess(res, result, "Mã xác thực chính xác", 200);
  } catch (err) {
    return next(err);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { phone, otp_code, new_password } = req.body || {};
    const result = await authService.resetPassword({ phone, otp_code, new_password });
    return sendSuccess(res, result, "Đặt lại mật khẩu thành công", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  register,
  login,
  logout,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
};
