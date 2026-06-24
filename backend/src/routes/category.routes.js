const express = require("express");
const categoryController = require("../controllers/category.controller");
const { authenticate, optionalAuthenticate } = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

const router = express.Router();

router.get("/categories", optionalAuthenticate, categoryController.getCategories);
router.get("/categories/tree", categoryController.getCategoryTree);
router.get("/categories/stats", authenticate, authorizeRoles(ROLES.ADMIN), categoryController.getCategoryStats);
router.get("/categories/:id", categoryController.getCategoryById);

router.post(
  "/categories",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  categoryController.createCategory
);
router.put(
  "/categories/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  categoryController.updateCategory
);
router.delete(
  "/categories/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  categoryController.deleteCategory
);

module.exports = router;
