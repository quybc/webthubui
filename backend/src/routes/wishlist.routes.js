const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const wishlistController = require("../controllers/wishlist.controller");

// Tất cả các route yêu thích đều yêu cầu đăng nhập
router.post("/wishlist/toggle", authenticate, wishlistController.toggleWishlist);
router.get("/wishlist", authenticate, wishlistController.getWishlist);
router.get("/wishlist/ids", authenticate, wishlistController.getWishlistItemIds);

module.exports = router;
