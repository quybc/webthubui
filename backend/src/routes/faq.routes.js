const express = require("express");
const router = express.Router();
const faqController = require("../controllers/faq.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");

/**
 * FAQ Routes - Định tuyến URL
 */

// --- Public APIs ---
router.get("/faqs", faqController.getPublicFaqs);

// --- Admin APIs (Yêu cầu đăng nhập + Quyền Admin) ---
router.get(
  "/admin/faqs",
  authenticate,
  authorizePermissions(PERMISSIONS.FAQS_MANAGE),
  faqController.getAllFaqs
);

router.post(
  "/admin/faqs",
  authenticate,
  authorizePermissions(PERMISSIONS.FAQS_MANAGE),
  faqController.createFaq
);

router.put(
  "/admin/faqs/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.FAQS_MANAGE),
  faqController.updateFaq
);

router.delete(
  "/admin/faqs/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.FAQS_MANAGE),
  faqController.deleteFaq
);

module.exports = router;
