const express = require("express");
const router = express.Router();
const faqController = require("../controllers/faq.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

/**
 * FAQ Routes - Định tuyến URL
 */

// --- Public APIs ---
router.get("/faqs", faqController.getPublicFaqs);

// --- Admin APIs (Yêu cầu đăng nhập + Quyền Admin) ---
router.get(
  "/admin/faqs",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  faqController.getAllFaqs
);

router.post(
  "/admin/faqs",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  faqController.createFaq
);

router.put(
  "/admin/faqs/:id",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  faqController.updateFaq
);

router.delete(
  "/admin/faqs/:id",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  faqController.deleteFaq
);

module.exports = router;
