const express = require("express");
const path = require("path");
const multer = require("multer");
const { ensureUploadSubdir } = require("../utils/uploadDir");
const bannerController = require("../controllers/banner.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");

const optimizeImage = require("../middlewares/imageOptimizer");

const router = express.Router();
const MAX_BANNER_FILES = 5;

const MAX_FILE_SIZE = 300 * 1024 * 1024;
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime",
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, ensureUploadSubdir("banners"));
  },
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error("Định dạng tệp không hợp lệ. Chỉ chấp nhận JPEG/PNG/WebP/MP4/WebM/MOV"));
    }
    return cb(null, true);
  },
});

router.get("/banners", bannerController.getPublicBanners);
router.get("/banners/admin", authenticate, authorizePermissions(PERMISSIONS.BANNERS_MANAGE), bannerController.getAdminBanners);
router.post(
  "/banners/upload",
  authenticate,
  authorizePermissions(PERMISSIONS.BANNERS_MANAGE),
  upload.array("images", MAX_BANNER_FILES),
  optimizeImage({ maxWidth: 1920, quality: 92 }),
  bannerController.uploadBanners
);
router.put("/banners/:id", authenticate, authorizePermissions(PERMISSIONS.BANNERS_MANAGE), bannerController.updateBanner);
router.delete("/banners/:id", authenticate, authorizePermissions(PERMISSIONS.BANNERS_MANAGE), bannerController.deleteBanner);

module.exports = router;
