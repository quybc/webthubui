const express = require("express");
const orderController = require("../controllers/order.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");

const router = express.Router();

router.post("/orders", authenticate, orderController.createOrder);
router.get("/orders", authenticate, orderController.getOrders);
router.get("/admin/dashboard-stats", authenticate, authorizeRoles(ROLES.ADMIN), orderController.getDashboardStats);
router.get("/orders/:id", authenticate, orderController.getOrderById);
router.put("/orders/:id/status", authenticate, orderController.updateOrderStatus);

module.exports = router;

