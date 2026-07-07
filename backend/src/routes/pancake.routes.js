const express = require("express");
const pancakeController = require("../controllers/pancake.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

const router = express.Router();

// Tất cả các route pancake đều yêu cầu quyền ADMIN
router.get(
  "/admin/pancake/config",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.getConfig
);

router.post(
  "/admin/pancake/config",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.saveConfig
);

router.post(
  "/admin/pancake/test",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.testConnection
);

router.get(
  "/admin/pancake/preview",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.previewCustomers
);

router.post(
  "/admin/pancake/sync-selected",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.syncSelectedCustomers
);

router.post(
  "/admin/pancake/sync",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.syncCustomers
);

router.post(
  "/admin/pancake/sync-background",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.startBackgroundSync
);

router.get(
  "/admin/pancake/sync-status/:taskId",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.getSyncStatus
);

router.get(
  "/admin/pancake/active-task",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.getActiveTask
);

router.put(
  "/admin/pancake/sync-status/:taskId/pause",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.pauseTask
);

router.put(
  "/admin/pancake/sync-status/:taskId/resume",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.resumeTask
);

router.delete(
  "/admin/pancake/sync-status/:taskId",
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  pancakeController.cancelTask
);

// Route nhận webhook công khai từ Pancake POS (không qua Middleware Auth)
router.post(
  "/pancake/webhook",
  pancakeController.handleWebhook
);

module.exports = router;
