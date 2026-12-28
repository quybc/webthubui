const authService = require("../services/auth.service");
const AppError = require("../utils/appError");
const { sendSuccess } = require("../utils/response");
const { clearAuthFailureState, registerAuthFailure } = require("../middlewares/security.middleware");
const { getClientIp } = require("../utils/request");

const CUSTOMER_TYPES = ["retail", "wholesale"];

const validateRegisterPayload = (payload) => {
  const full_name = String(payload?.full_name || "").trim();
  const phone = String(payload?.phone || "").trim();
  const password = String(payload?.password || "");

  if (!full_name || !phone || !password) {
    return "full_name, phone, password are required";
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
    const result = await authService.login(req.body, { ip: getClientIp(req) });
    if (!result?.otp_required) {
      await clearAuthFailureState(req);
    }
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    if (err?.statusCode === 401 || err?.statusCode === 404 || err?.statusCode === 403) {
      await registerAuthFailure(req, { action: "login", code: err?.code || null });
    }
    return next(err);
  }
};

const verifyAdminLoginOtp = async (req, res, next) => {
  try {
    const result = await authService.verifyAdminLoginOtp(req.body || {}, { ip: getClientIp(req) });
    await clearAuthFailureState(req);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    if (err?.statusCode >= 400 && err?.statusCode < 500) {
      await registerAuthFailure(req, { action: "admin_login_otp", code: err?.code || null });
    }
    return next(err);
  }
};

const resendAdminLoginOtp = async (req, res, next) => {
  try {
    const result = await authService.resendAdminLoginOtp(req.body || {});
    return sendSuccess(res, result, "Đã gửi lại OTP qua Zalo", 200);
  } catch (err) {
    return next(err);
  }
};

const requestAccountActivationOtp = async (req, res, next) => {
  try {
    const { phone } = req.body || {};
    const result = await authService.requestAccountActivationOtp(phone);
    return sendSuccess(res, result, "Activation OTP sent", 200);
  } catch (err) {
    if (err?.statusCode >= 400 && err?.statusCode < 500) {
      await registerAuthFailure(req, { action: "request_activation_otp", code: err?.code || null });
    }
    return next(err);
  }
};

const activateAccount = async (req, res, next) => {
  try {
    const result = await authService.activateAccount(req.body || {});
    await clearAuthFailureState(req);
    return sendSuccess(res, result, "Account activated successfully", 200);
  } catch (err) {
    if (err?.statusCode >= 400 && err?.statusCode < 500) {
      await registerAuthFailure(req, { action: "activate_account", code: err?.code || null });
    }
    return next(err);
  }
};

const logout = async (_req, res, next) => {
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
    return sendSuccess(res, result, "OTP sent to your registered Zalo number", 200);
  } catch (err) {
    if (err?.statusCode >= 400 && err?.statusCode < 500) {
      await registerAuthFailure(req, { action: "forgot_password", code: err?.code || null });
    }
    return next(err);
  }
};

const verifyResetOtp = async (req, res, next) => {
  try {
    const { phone, otp_code } = req.body || {};
    const result = await authService.verifyResetOtp({ phone, otp_code });
    await clearAuthFailureState(req);
    return sendSuccess(res, result, "OTP verified", 200);
  } catch (err) {
    if (err?.statusCode >= 400 && err?.statusCode < 500) {
      await registerAuthFailure(req, { action: "verify_reset_otp", code: err?.code || null });
    }
    return next(err);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { phone, otp_code, new_password } = req.body || {};
    const result = await authService.resetPassword({ phone, otp_code, new_password });
    await clearAuthFailureState(req);
    return sendSuccess(res, result, "Password reset successful", 200);
  } catch (err) {
    if (err?.statusCode >= 400 && err?.statusCode < 500) {
      await registerAuthFailure(req, { action: "reset_password", code: err?.code || null });
    }
    return next(err);
  }
};

const sendRegisterOtp = async (req, res, next) => {
  try {
    const { phone } = req.body || {};
    const result = await authService.sendRegisterOtp(phone);
    return sendSuccess(res, result, "OTP sent to your Zalo number", 200);
  } catch (err) {
    if (err?.statusCode >= 400 && err?.statusCode < 500) {
      await registerAuthFailure(req, { action: "register_send_otp", code: err?.code || null });
    }
    return next(err);
  }
};

const verifyRegisterOtp = async (req, res, next) => {
  try {
    const { phone, otp_code } = req.body || {};
    const result = await authService.verifyRegisterOtp({ phone, otp_code });
    await clearAuthFailureState(req);
    return sendSuccess(res, result, "OTP verified", 200);
  } catch (err) {
    if (err?.statusCode >= 400 && err?.statusCode < 500) {
      await registerAuthFailure(req, { action: "register_verify_otp", code: err?.code || null });
    }
    return next(err);
  }
};

module.exports = {
  register,
  login,
  verifyAdminLoginOtp,
  resendAdminLoginOtp,
  sendRegisterOtp,
  verifyRegisterOtp,
  requestAccountActivationOtp,
  activateAccount,
  logout,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
};
