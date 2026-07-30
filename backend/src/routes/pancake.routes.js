const express = require("express");
const pancakeController = require("../controllers/pancake.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");

const router = express.Router();

// Tất cả các route pancake đều yêu cầu quyền ADMIN
router.get(
  "/admin/pancake/config",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.getConfig
);

router.post(
  "/admin/pancake/config",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.saveConfig
);

router.post(
  "/admin/pancake/test",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.testConnection
);

router.get(
  "/admin/pancake/products/staged",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.listStagedProducts
);

router.post(
  "/admin/pancake/products/sync",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.startProductSync
);

router.get(
  "/admin/pancake/product-sync-tasks/active",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.getActiveProductSyncTask
);

router.get(
  "/admin/pancake/product-sync-tasks/:taskId",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.getProductSyncTask
);

router.post(
  "/admin/pancake/products/:id/approve",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.approveProduct
);

router.post(
  "/admin/pancake/products/bulk-approve",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.bulkApproveProducts
);

router.get(
  "/admin/pancake/product-category-mappings",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.listProductCategoryMappings
);

router.post(
  "/admin/pancake/product-category-mappings",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.saveProductCategoryMappings
);

router.get(
  "/admin/pancake/preview",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.previewCustomers
);

router.post(
  "/admin/pancake/sync-selected",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.syncSelectedCustomers
);

router.post(
  "/admin/pancake/sync",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.syncCustomers
);

router.post(
  "/admin/pancake/sync-background",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.startBackgroundSync
);

router.get(
  "/admin/pancake/sync-status/:taskId",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.getSyncStatus
);

router.get(
  "/admin/pancake/active-task",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.getActiveTask
);

router.put(
  "/admin/pancake/sync-status/:taskId/pause",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.pauseTask
);

router.put(
  "/admin/pancake/sync-status/:taskId/resume",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.resumeTask
);

router.delete(
  "/admin/pancake/sync-status/:taskId",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  pancakeController.cancelTask
);

// Route nhận webhook công khai từ Pancake POS (không qua Middleware Auth)
router.post(
  "/pancake/webhook",
  pancakeController.handleWebhook
);

module.exports = router;
