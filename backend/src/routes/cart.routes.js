const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const cartController = require("../controllers/cart.controller");

// Tất cả route giỏ hàng đều yêu cầu đăng nhập
router.get("/cart", authenticate, cartController.getCart);
router.post("/cart/items", authenticate, cartController.addToCart);
router.post("/cart/items/batch", authenticate, cartController.addBatchToCart);
router.put("/cart/items/:id", authenticate, cartController.updateCartItem);
router.delete("/cart/items/:id", authenticate, cartController.removeFromCart);
router.delete("/cart", authenticate, cartController.clearCart);

module.exports = router;
