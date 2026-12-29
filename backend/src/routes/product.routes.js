const express = require("express");
const path = require("path");
const multer = require("multer");
const { ensureUploadSubdir } = require("../utils/uploadDir");
const productController = require("../controllers/product.controller");
const { authenticate, optionalAuthenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");
const optimizeImage = require("../middlewares/imageOptimizer");

const router = express.Router();
const MAX_PRODUCT_IMAGES = 5;
const ALLOWED_PRODUCT_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, ensureUploadSubdir("products"));
  },
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_PRODUCT_MIME_TYPES.has(file.mimetype)) {
      return cb(new Error("Only JPG, PNG, and WebP product images are allowed"));
    }
    return cb(null, true);
  },
});

router.get("/products", optionalAuthenticate, productController.getProducts);
router.get("/products/stats", authenticate, authorizePermissions(PERMISSIONS.PRODUCTS_VIEW), productController.getProductStats);
router.get("/products/:id", optionalAuthenticate, productController.getProductById);

router.post(
  "/products",
  authenticate,
  authorizePermissions(PERMISSIONS.PRODUCTS_MANAGE),
  upload.array("images", MAX_PRODUCT_IMAGES),
  optimizeImage({ maxWidth: 800, quality: 80 }),
  productController.createProduct,
);
router.put(
  "/products/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.PRODUCTS_MANAGE),
  upload.array("images", MAX_PRODUCT_IMAGES),
  optimizeImage({ maxWidth: 800, quality: 80 }),
  productController.updateProduct,
);
router.delete(
  "/products/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.PRODUCTS_MANAGE),
  productController.deleteProduct,
);

module.exports = router;
