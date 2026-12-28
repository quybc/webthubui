const express = require("express");
const authController = require("../controllers/auth.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authSensitiveRateLimit } = require("../middlewares/security.middleware");
const {
  ensureEnum,
  normalizePhone,
  requireNonEmpty,
  sanitizeObject,
  validateWith,
} = require("../middlewares/validate.middleware");

const router = express.Router();

const validateRegister = validateWith((req) => ({
  body: {
    ...sanitizeObject(req.body, ["full_name", "email", "password", "phone", "company_name"], {
      full_name: (value) => requireNonEmpty(value, "full_name"),
      email: (value) => String(value || "").trim().toLowerCase() || null,
      password: (value) => requireNonEmpty(value, "password"),
      phone: (value) => requireNonEmpty(normalizePhone(value), "phone"),
      company_name: (value) => String(value || "").trim(),
    }),
    customer_type: req.body?.customer_type
      ? ensureEnum(req.body?.customer_type, "customer_type", ["retail", "wholesale"])
      : "retail",
  },
}));

const validateLogin = validateWith((req) => ({
  body: {
    phone: requireNonEmpty(normalizePhone(req.body?.phone), "phone"),
    password: requireNonEmpty(req.body?.password, "password"),
    trusted_device_token: req.body?.trusted_device_token ? String(req.body.trusted_device_token).trim() : "",
  },
}));

const validatePhonePayload = validateWith((req) => ({
  body: {
    phone: requireNonEmpty(normalizePhone(req.body?.phone), "phone"),
  },
}));

const validateOtpVerification = validateWith((req) => ({
  body: {
    phone: requireNonEmpty(normalizePhone(req.body?.phone), "phone"),
    otp_code: requireNonEmpty(req.body?.otp_code, "otp_code"),
  },
}));

const validateResetPassword = validateWith((req) => ({
  body: {
    phone: requireNonEmpty(normalizePhone(req.body?.phone), "phone"),
    otp_code: requireNonEmpty(req.body?.otp_code, "otp_code"),
    new_password: requireNonEmpty(req.body?.new_password, "new_password"),
  },
}));

router.post("/register", validateRegister, authController.register);
router.post(
  "/register/send-otp",
  validatePhonePayload,
  authSensitiveRateLimit({ scope: "auth_register_send_otp", identifier: (req) => req.body?.phone }),
  authController.sendRegisterOtp,
);
router.post(
  "/register/verify-otp",
  validateOtpVerification,
  authSensitiveRateLimit({ scope: "auth_register_verify_otp", identifier: (req) => req.body?.phone }),
  authController.verifyRegisterOtp,
);
router.post(
  "/login",
  validateLogin,
  authSensitiveRateLimit({ scope: "auth_login", identifier: (req) => req.body?.phone }),
  authController.login,
);
router.post(
  "/login/verify-admin-otp",
  authSensitiveRateLimit({ scope: "auth_admin_otp", identifier: (req) => req.ip || "admin_otp" }),
  authController.verifyAdminLoginOtp,
);
router.post(
  "/login/resend-admin-otp",
  authSensitiveRateLimit({ scope: "auth_admin_otp_resend", identifier: (req) => req.ip || "admin_otp" }),
  authController.resendAdminLoginOtp,
);
router.post(
  "/activate/request-otp",
  validatePhonePayload,
  authSensitiveRateLimit({ scope: "auth_activate_request", identifier: (req) => req.body?.phone }),
  authController.requestAccountActivationOtp,
);
router.post(
  "/activate/complete",
  validateResetPassword,
  authSensitiveRateLimit({ scope: "auth_activate_complete", identifier: (req) => req.body?.phone }),
  authController.activateAccount,
);
router.post("/logout", authenticate, authController.logout);
router.post(
  "/forgot-password",
  validatePhonePayload,
  authSensitiveRateLimit({ scope: "auth_forgot_password", identifier: (req) => req.body?.phone }),
  authController.forgotPassword,
);
router.post(
  "/verify-reset-otp",
  validateOtpVerification,
  authSensitiveRateLimit({ scope: "auth_verify_reset_otp", identifier: (req) => req.body?.phone }),
  authController.verifyResetOtp,
);
router.post(
  "/reset-password",
  validateResetPassword,
  authSensitiveRateLimit({ scope: "auth_reset_password", identifier: (req) => req.body?.phone }),
  authController.resetPassword,
);

module.exports = router;
