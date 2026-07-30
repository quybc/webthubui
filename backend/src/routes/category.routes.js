const express = require("express");
const categoryController = require("../controllers/category.controller");
const { authenticate, optionalAuthenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");

const router = express.Router();

router.get("/categories", optionalAuthenticate, categoryController.getCategories);
router.get("/categories/tree", categoryController.getCategoryTree);
router.get("/categories/stats", authenticate, authorizePermissions(PERMISSIONS.CATEGORIES_MANAGE), categoryController.getCategoryStats);
router.get("/categories/:id", categoryController.getCategoryById);

router.post(
  "/categories",
  authenticate,
  authorizePermissions(PERMISSIONS.CATEGORIES_MANAGE),
  categoryController.createCategory
);
router.put(
  "/categories/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.CATEGORIES_MANAGE),
  categoryController.updateCategory
);
router.delete(
  "/categories/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.CATEGORIES_MANAGE),
  categoryController.deleteCategory
);

module.exports = router;
