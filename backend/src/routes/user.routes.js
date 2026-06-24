const express = require("express");
const path = require("path");
const multer = require("multer");
const env = require("../config/env");
const userController = require("../controllers/user.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

const router = express.Router();

// Multer storage for documents
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(env.uploadDir, "documents"));
  },
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${file.fieldname}_${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

const uploadDocuments = upload.fields([
  { name: "id_card_front", maxCount: 1 },
  { name: "id_card_back", maxCount: 1 },
  { name: "business_license", maxCount: 1 },
  { name: "store_photos", maxCount: 5 },
]);

router.get("/users", authenticate, authorizeRoles(ROLES.ADMIN), userController.getUsers);
router.get("/users/me", authenticate, userController.getMe);
router.put("/users/me", authenticate, userController.updateMe);
router.get("/users/export/excel", authenticate, authorizeRoles(ROLES.ADMIN), userController.exportUsersExcel);
router.get("/users/export/pdf", authenticate, authorizeRoles(ROLES.ADMIN), userController.exportUsersPdf);
router.get("/users/stats", authenticate, authorizeRoles(ROLES.ADMIN), userController.getUserStats);
router.get("/users/:id", authenticate, authorizeRoles(ROLES.ADMIN), userController.getUserById);
router.put("/users/:id", authenticate, authorizeRoles(ROLES.ADMIN), userController.updateUser);
router.delete("/users/:id", authenticate, authorizeRoles(ROLES.ADMIN), userController.deleteUser);

// Wholesale B2B Routes
router.post("/wholesale/send-otp", userController.sendWholesaleOtp);
router.post("/wholesale/verify-otp", userController.verifyWholesaleOtp);
router.post("/wholesale/upgrade", authenticate, userController.upgradeWholesale);
router.post("/wholesale/register", uploadDocuments, userController.registerWholesale);
router.get("/wholesale/status", userController.getWholesaleStatusByEmail);
router.get(
  "/wholesale/applications",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  userController.getWholesaleApplications
);
router.put(
  "/wholesale/request-info/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  userController.requestMoreInfoWholesale
);
router.put(
  "/wholesale/approve/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  userController.approveWholesale
);
router.put(
  "/wholesale/reject/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  userController.rejectWholesale
);
router.get(
  "/wholesale/history/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  userController.getWholesaleReviewHistory
);

module.exports = router;
