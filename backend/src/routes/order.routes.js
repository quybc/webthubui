const express = require("express");
const orderController = require("../controllers/order.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");

const router = express.Router();

router.post("/orders", authenticate, orderController.createOrder);
router.get("/orders", authenticate, orderController.getOrders);
router.get("/orders/deleted-history", authenticate, orderController.getDeletedOrders);
router.get("/admin/dashboard-stats", authenticate, authorizePermissions(PERMISSIONS.DASHBOARD_VIEW), orderController.getDashboardStats);
router.get("/orders/:id", authenticate, orderController.getOrderById);
router.post("/orders/:id/cancel", authenticate, orderController.cancelOrder);
router.put("/orders/:id/status", authenticate, orderController.updateOrderStatus);
router.delete("/orders/:id", authenticate, orderController.deleteOrder);

module.exports = router;
