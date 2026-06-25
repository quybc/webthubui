const express = require("express");
const path = require("path");
const multer = require("multer");
const env = require("../config/env");
const productController = require("../controllers/product.controller");
const { authenticate, optionalAuthenticate } = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

const optimizeImage = require("../middlewares/imageOptimizer");

const router = express.Router();
const MAX_PRODUCT_IMAGES = 5;

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(env.uploadDir, "products"));
  },
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const upload = multer({ storage });

router.get("/products", optionalAuthenticate, productController.getProducts);
router.get("/products/stats", authenticate, authorizeRoles(ROLES.ADMIN), productController.getProductStats);
router.get("/products/:id", optionalAuthenticate, productController.getProductById);

router.post(
  "/products",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  upload.array("images", MAX_PRODUCT_IMAGES),
  optimizeImage({ maxWidth: 800, quality: 80 }),
  productController.createProduct
);
router.put(
  "/products/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  upload.array("images", MAX_PRODUCT_IMAGES),
  optimizeImage({ maxWidth: 800, quality: 80 }),
  productController.updateProduct
);
router.delete(
  "/products/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  productController.deleteProduct
);

module.exports = router;
