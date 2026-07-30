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

module.exports = router;
