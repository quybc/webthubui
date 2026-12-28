const express = require("express");
const router = express.Router();
const chatController = require("../controllers/chat.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");

// POST /api/chat
router.post("/chat", chatController.sendMessage);

// GET /api/admin/chatbot/config
router.get(
  "/admin/chatbot/config",
  authenticate,
  authorizePermissions(PERMISSIONS.CHATBOT_MANAGE),
  chatController.getGeminiKey
);

// POST /api/admin/chatbot/config
router.post(
  "/admin/chatbot/config",
  authenticate,
  authorizePermissions(PERMISSIONS.CHATBOT_MANAGE),
  chatController.updateGeminiKey
);

// POST /api/admin/chatbot/test
router.post(
  "/admin/chatbot/test",
  authenticate,
  authorizePermissions(PERMISSIONS.CHATBOT_MANAGE),
  chatController.testGeminiKey
);

// POST /api/admin/chatbot/models
router.post(
  "/admin/chatbot/models",
  authenticate,
  authorizePermissions(PERMISSIONS.CHATBOT_MANAGE),
  chatController.listModels
);

// POST /api/admin/products/ai-seo
router.post(
  "/admin/products/ai-seo",
  authenticate,
  authorizePermissions(PERMISSIONS.PRODUCTS_MANAGE),
  chatController.generateProductSeo
);

module.exports = router;
