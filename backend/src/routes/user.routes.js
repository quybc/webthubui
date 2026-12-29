const express = require("express");
const bcrypt = require("bcrypt");
const { Op } = require("sequelize");
const path = require("path");
const multer = require("multer");
const { ensureUploadSubdir } = require("../utils/uploadDir");
const userController = require("../controllers/user.controller");
const { OtpVerification, User, ZaloTriggerLog } = require("../models");
const AppError = require("../utils/appError");
const { sendSuccess } = require("../utils/response");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { authSensitiveRateLimit } = require("../middlewares/security.middleware");
const { PERMISSIONS } = require("../utils/constants");
const {
  normalizeEmail,
  normalizePhone,
  requireNonEmpty,
  sanitizeObject,
  validateWith,
} = require("../middlewares/validate.middleware");

const router = express.Router();

const ALLOWED_DOCUMENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, ensureUploadSubdir("documents"));
  },
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${file.fieldname}_${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_DOCUMENT_TYPES.has(file.mimetype)) {
      return cb(new Error("Only JPG, PNG, and PDF documents are allowed"));
    }
    return cb(null, true);
  },
});

const uploadDocuments = upload.fields([
  { name: "id_card_front", maxCount: 1 },
  { name: "id_card_back", maxCount: 1 },
  { name: "business_license", maxCount: 1 },
  { name: "store_photos", maxCount: 5 },
]);

const validateUserMeUpdate = validateWith((req) => ({
  body: sanitizeObject(req.body, ["full_name", "phone", "address", "gender"], {
    full_name: (value) => String(value || "").trim(),
    phone: (value) => normalizePhone(value),
    address: (value) => String(value || "").trim(),
    gender: (value) => String(value || "").trim(),
  }),
}));

const validateWholesaleSendOtp = validateWith((req) => ({
  body: {
    phone: requireNonEmpty(normalizePhone(req.body?.phone), "phone"),
  },
}));

const validateWholesaleVerifyOtp = validateWith((req) => ({
  body: {
    phone: requireNonEmpty(normalizePhone(req.body?.phone), "phone"),
    otp_code: requireNonEmpty(req.body?.otp_code, "otp_code"),
  },
}));

const validateWholesaleStatus = validateWith((req) => ({
  query: {
    email: requireNonEmpty(normalizeEmail(req.query?.email), "email"),
  },
}));

router.get("/users", authenticate, authorizePermissions(PERMISSIONS.CUSTOMERS_VIEW), userController.getUsers);
router.get("/users/me", authenticate, userController.getMe);
router.put("/users/me", authenticate, validateUserMeUpdate, userController.updateMe);
router.get("/users/export/excel", authenticate, authorizePermissions(PERMISSIONS.CUSTOMERS_MANAGE), userController.exportUsersExcel);
router.get("/users/export/pdf", authenticate, authorizePermissions(PERMISSIONS.CUSTOMERS_MANAGE), userController.exportUsersPdf);
router.get("/users/stats", authenticate, authorizePermissions(PERMISSIONS.CUSTOMERS_VIEW), userController.getUserStats);
router.get("/users/:id", authenticate, authorizePermissions(PERMISSIONS.CUSTOMERS_VIEW), userController.getUserById);
router.put("/users/:id", authenticate, authorizePermissions(PERMISSIONS.CUSTOMERS_MANAGE), userController.updateUser);
router.delete("/users/:id", authenticate, authorizePermissions(PERMISSIONS.CUSTOMERS_DELETE), userController.deleteUser);

// Admin: đổi mật khẩu trực tiếp cho khách hàng
router.post(
  "/admin/users/:id/reset-password",
  authenticate,
  authorizePermissions(PERMISSIONS.CUSTOMERS_MANAGE),
  async (req, res, next) => {
    try {
      const userId = Number(req.params.id);
      const newPassword = String(req.body?.new_password || "");
      if (!Number.isInteger(userId) || userId <= 0) {
        throw new AppError("ID người dùng không hợp lệ", 400);
      }
      if (newPassword.length < 6) {
        throw new AppError("Mật khẩu mới phải có tối thiểu 6 ký tự", 400);
      }
      const user = await User.findByPk(userId);
      if (!user) throw new AppError("Không tìm thấy người dùng", 404);
      const password_hash = await bcrypt.hash(newPassword, 10);
      await user.update({ password_hash });
      return sendSuccess(res, { id: userId }, "Đã đổi mật khẩu cho khách hàng", 200);
    } catch (err) {
      return next(err);
    }
  },
);

// Admin: cảnh báo hệ thống (token Zalo hết hạn/lỗi & OTP/ZNS gửi thất bại 24h)
router.get(
  "/admin/alerts",
  authenticate,
  authorizePermissions(PERMISSIONS.ADMIN_ACCESS),
  async (_req, res, next) => {
    try {
      const alerts = [];
      const zaloService = require("../services/zalo.service");

      try {
        await zaloService.getTemplates();
      } catch (err) {
        alerts.push({
          id: "zalo_token_invalid",
          level: "critical",
          title: "Zalo Access Token hết hạn hoặc không hợp lệ",
          message: err?.message || "Vui lòng cập nhật Access Token mới trong cấu hình ZNS.",
          href: "/quan-li-thu-bui-shop/zns/settings",
        });
      }

      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const [failedOtpCount, failedZnsCount] = await Promise.all([
        OtpVerification.count({
          where: {
            delivery_status: { [Op.in]: ["failed", "blocked"] },
            updated_at: { [Op.gte]: since },
          },
        }).catch(() => 0),
        ZaloTriggerLog.count({
          where: {
            status: "failed",
            created_at: { [Op.gte]: since },
          },
        }).catch(() => 0),
      ]);

      const totalFailed = failedOtpCount + failedZnsCount;
      if (totalFailed > 0) {
        alerts.push({
          id: "zalo_send_failed_24h",
          level: "warning",
          title: `${totalFailed} lần gửi OTP / ZNS thất bại (24h)`,
          message: "Khách có thể chưa nhận được mã OTP hoặc thông báo điểm. Bấm để xem lịch sử gửi.",
          href: "/quan-li-thu-bui-shop/zns/messages",
        });
      }

      return sendSuccess(res, { count: alerts.length, items: alerts }, "success", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/wholesale/send-otp",
  validateWholesaleSendOtp,
  authSensitiveRateLimit({ scope: "wholesale_send_otp", identifier: (req) => req.body?.phone }),
  userController.sendWholesaleOtp,
);
router.post(
  "/wholesale/verify-otp",
  validateWholesaleVerifyOtp,
  authSensitiveRateLimit({ scope: "wholesale_verify_otp", identifier: (req) => req.body?.phone }),
  userController.verifyWholesaleOtp,
);
router.post("/wholesale/upgrade", authenticate, userController.upgradeWholesale);
router.post("/wholesale/register", uploadDocuments, userController.registerWholesale);
router.get("/wholesale/status", validateWholesaleStatus, userController.getWholesaleStatusByEmail);
router.get(
  "/wholesale/applications",
  authenticate,
  authorizePermissions(PERMISSIONS.WHOLESALE_REVIEW),
  userController.getWholesaleApplications,
);
router.put(
  "/wholesale/request-info/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.WHOLESALE_REVIEW),
  userController.requestMoreInfoWholesale,
);
router.put(
  "/wholesale/approve/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.WHOLESALE_REVIEW),
  userController.approveWholesale,
);
router.put(
  "/wholesale/reject/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.WHOLESALE_REVIEW),
  userController.rejectWholesale,
);
router.get(
  "/wholesale/history/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.WHOLESALE_REVIEW),
  userController.getWholesaleReviewHistory,
);

router.get("/admin/staff", authenticate, authorizePermissions(PERMISSIONS.STAFF_MANAGE), userController.listStaff);
router.post("/admin/staff", authenticate, authorizePermissions(PERMISSIONS.STAFF_MANAGE), userController.createStaff);
router.get("/admin/staff/permissions", authenticate, authorizePermissions(PERMISSIONS.STAFF_MANAGE), userController.getPermissionCatalog);
router.get("/admin/staff/:id", authenticate, authorizePermissions(PERMISSIONS.STAFF_MANAGE), userController.getStaffById);
router.put("/admin/staff/:id", authenticate, authorizePermissions(PERMISSIONS.STAFF_MANAGE), userController.updateStaff);
router.put("/admin/staff/:id/permissions", authenticate, authorizePermissions(PERMISSIONS.STAFF_MANAGE), userController.updateStaffPermissions);
router.put("/admin/staff/:id/status", authenticate, authorizePermissions(PERMISSIONS.STAFF_MANAGE), userController.updateStaffStatus);
router.delete("/admin/staff/:id", authenticate, authorizePermissions(PERMISSIONS.STAFF_MANAGE), userController.deleteStaff);

module.exports = router;
