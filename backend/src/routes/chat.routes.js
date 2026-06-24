const express = require("express");
const router = express.Router();
const chatController = require("../controllers/chat.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

// POST /api/chat
router.post("/chat", chatController.sendMessage);

// GET /api/admin/chatbot/config
router.get(
  "/admin/chatbot/config",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  chatController.getGeminiKey
);

// POST /api/admin/chatbot/config
router.post(
  "/admin/chatbot/config",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  chatController.updateGeminiKey
);

module.exports = router;
