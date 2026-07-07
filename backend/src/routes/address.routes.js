const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const addressController = require("../controllers/address.controller");

// Tất cả các route sổ địa chỉ đều yêu cầu đăng nhập
router.get("/addresses", authenticate, addressController.listAddresses);
router.post("/addresses", authenticate, addressController.addAddress);
router.put("/addresses/:id", authenticate, addressController.updateAddress);
router.delete("/addresses/:id", authenticate, addressController.deleteAddress);
router.put("/addresses/:id/default", authenticate, addressController.setDefaultAddress);

module.exports = router;
