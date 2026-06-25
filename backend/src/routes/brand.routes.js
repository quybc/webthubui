const express = require("express");
const path = require("path");
const multer = require("multer");
const env = require("../config/env");
const brandController = require("../controllers/brand.controller");
const { authenticate, optionalAuthenticate } = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

const optimizeImage = require("../middlewares/imageOptimizer");

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Lưu vào public/uploads/brands
    cb(null, path.join(env.uploadDir, "brands"));
  },
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const upload = multer({ storage });

// Public Routes
router.get("/brands", optionalAuthenticate, brandController.getBrands);
router.get("/brands/:id", optionalAuthenticate, brandController.getBrandById);

// Admin Routes (Yêu cầu Authentication & Role ADMIN)
router.post(
  "/admin/brands",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  upload.single("logo"),
  optimizeImage({ maxWidth: 300, quality: 85 }),
  brandController.createBrand
);

router.put(
  "/admin/brands/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  upload.single("logo"),
  optimizeImage({ maxWidth: 300, quality: 85 }),
  brandController.updateBrand
);

router.delete(
  "/admin/brands/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  brandController.deleteBrand
);

module.exports = router;
