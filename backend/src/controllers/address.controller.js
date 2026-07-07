const addressService = require("../services/address.service");

/**
 * GET /api/addresses
 * Lấy tất cả địa chỉ của user đăng nhập.
 */
const listAddresses = async (req, res, next) => {
  try {
    const data = await addressService.listAddresses(req.user.id);
    res.json({ success: true, message: "success", data });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/addresses
 * Thêm địa chỉ mới.
 */
const addAddress = async (req, res, next) => {
  try {
    const data = await addressService.addAddress(req.user.id, req.body);
    res.status(201).json({ success: true, message: "Đã thêm địa chỉ thành công", data });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/addresses/:id
 * Cập nhật địa chỉ.
 */
const updateAddress = async (req, res, next) => {
  try {
    const addressId = Number(req.params.id);
    const data = await addressService.updateAddress(req.user.id, addressId, req.body);
    res.json({ success: true, message: "Đã cập nhật địa chỉ thành công", data });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/addresses/:id
 * Xóa địa chỉ.
 */
const deleteAddress = async (req, res, next) => {
  try {
    const addressId = Number(req.params.id);
    const data = await addressService.deleteAddress(req.user.id, addressId);
    res.json({ success: true, message: "Đã xóa địa chỉ thành công", data });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/addresses/:id/default
 * Đặt làm địa chỉ mặc định.
 */
const setDefaultAddress = async (req, res, next) => {
  try {
    const addressId = Number(req.params.id);
    const data = await addressService.setDefaultAddress(req.user.id, addressId);
    res.json({ success: true, message: "Đã đặt địa chỉ mặc định thành công", data });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
