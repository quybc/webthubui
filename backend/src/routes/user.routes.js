const express = require("express");
const path = require("path");
const multer = require("multer");
const env = require("../config/env");
const userController = require("../controllers/user.controller");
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
    cb(null, path.join(env.uploadDir, "documents"));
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

module.exports = router;
