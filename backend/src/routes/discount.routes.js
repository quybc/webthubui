const express = require("express");
const discountController = require("../controllers/discount.controller");
const { authenticate, optionalAuthenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");

const router = express.Router();

// Public / Client Routes
router.get("/discounts", optionalAuthenticate, discountController.getActiveDiscounts);
router.post("/discounts/validate", optionalAuthenticate, discountController.validateDiscount);

// Admin Routes (Yêu cầu Authentication & Role ADMIN)
router.get(
  "/admin/discounts",
  authenticate,
  authorizePermissions(PERMISSIONS.PROMOTIONS_MANAGE),
  discountController.getDiscounts
);

router.get(
  "/admin/discounts/stats",
  authenticate,
  authorizePermissions(PERMISSIONS.PROMOTIONS_MANAGE),
  discountController.getPromotionKPIs
);

router.get(
  "/admin/discounts/analytics",
  authenticate,
  authorizePermissions(PERMISSIONS.PROMOTIONS_MANAGE),
  discountController.getPromotionAnalyticsReport
);

router.get(
  "/admin/discounts/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.PROMOTIONS_MANAGE),
  discountController.getDiscountById
);

router.post(
  "/admin/discounts",
  authenticate,
  authorizePermissions(PERMISSIONS.PROMOTIONS_MANAGE),
  discountController.createDiscount
);

router.put(
  "/admin/discounts/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.PROMOTIONS_MANAGE),
  discountController.updateDiscount
);

router.delete(
  "/admin/discounts/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.PROMOTIONS_MANAGE),
  discountController.deleteDiscount
);

module.exports = router;
