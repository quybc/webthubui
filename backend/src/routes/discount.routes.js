const express = require("express");
const discountController = require("../controllers/discount.controller");
const { authenticate, optionalAuthenticate } = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

const router = express.Router();

// Public / Client Routes
router.get("/discounts", optionalAuthenticate, discountController.getActiveDiscounts);
router.post("/discounts/validate", optionalAuthenticate, discountController.validateDiscount);

// Admin Routes (Yêu cầu Authentication & Role ADMIN)
router.get(
  "/admin/discounts",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  discountController.getDiscounts
);

router.get(
  "/admin/discounts/stats",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  discountController.getPromotionKPIs
);

router.get(
  "/admin/discounts/analytics",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  discountController.getPromotionAnalyticsReport
);

router.get(
  "/admin/discounts/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  discountController.getDiscountById
);

router.post(
  "/admin/discounts",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  discountController.createDiscount
);

router.put(
  "/admin/discounts/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  discountController.updateDiscount
);

router.delete(
  "/admin/discounts/:id",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  discountController.deleteDiscount
);

module.exports = router;
