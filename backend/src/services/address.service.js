const addressRepository = require("../repositories/address.repository");
const AppError = require("../utils/appError");

/**
 * Lấy danh sách địa chỉ của người dùng.
 */
const listAddresses = async (userId) => {
  return addressRepository.findAllByUserId(userId);
};

/**
 * Thêm địa chỉ mới cho người dùng.
 */
const addAddress = async (userId, payload) => {
  const { full_name, phone, province, district, ward, detailed_address, is_default } = payload || {};

  if (!full_name || !phone || !province || !district || !ward || !detailed_address) {
    throw new AppError("Vui lòng nhập đầy đủ các trường bắt buộc", 400);
  }

  const existingAddresses = await addressRepository.findAllByUserId(userId);
  const shouldBeDefault = existingAddresses.length === 0 || is_default === true;

  const address = await addressRepository.create({
    user_id: userId,
    full_name,
    phone,
    province,
    district,
    ward,
    detailed_address,
    is_default: shouldBeDefault,
  });

  if (shouldBeDefault && existingAddresses.length > 0) {
    await addressRepository.clearDefaultExcept(userId, address.id);
  }

  return address;
};

/**
 * Cập nhật địa chỉ hiện tại.
 */
const updateAddress = async (userId, addressId, payload) => {
  const address = await addressRepository.findById(addressId);
  if (!address || address.user_id !== userId) {
    throw new AppError("Không tìm thấy địa chỉ này hoặc bạn không có quyền chỉnh sửa", 404);
  }

  const { full_name, phone, province, district, ward, detailed_address, is_default } = payload || {};

  const updateData = {};
  if (full_name !== undefined) updateData.full_name = full_name;
  if (phone !== undefined) updateData.phone = phone;
  if (province !== undefined) updateData.province = province;
  if (district !== undefined) updateData.district = district;
  if (ward !== undefined) updateData.ward = ward;
  if (detailed_address !== undefined) updateData.detailed_address = detailed_address;
  if (is_default !== undefined) updateData.is_default = is_default;

  await addressRepository.update(addressId, updateData);

  if (updateData.is_default === true) {
    await addressRepository.clearDefaultExcept(userId, addressId);
  }

  return addressRepository.findById(addressId);
};

/**
 * Xóa một địa chỉ.
 */
const deleteAddress = async (userId, addressId) => {
  const address = await addressRepository.findById(addressId);
  if (!address || address.user_id !== userId) {
    throw new AppError("Không tìm thấy địa chỉ này hoặc bạn không có quyền xóa", 404);
  }

  const wasDefault = address.is_default;
  await addressRepository.delete(addressId);

  // Nếu xóa địa chỉ mặc định, tự động đặt địa chỉ còn lại làm mặc định
  if (wasDefault) {
    const remaining = await addressRepository.findAllByUserId(userId);
    if (remaining.length > 0) {
      await addressRepository.update(remaining[0].id, { is_default: true });
    }
  }

  return { success: true };
};

/**
 * Đặt một địa chỉ làm mặc định.
 */
const setDefaultAddress = async (userId, addressId) => {
  const address = await addressRepository.findById(addressId);
  if (!address || address.user_id !== userId) {
    throw new AppError("Không tìm thấy địa chỉ này", 404);
  }

  await addressRepository.update(addressId, { is_default: true });
  await addressRepository.clearDefaultExcept(userId, addressId);

  return addressRepository.findAllByUserId(userId);
};

module.exports = {
  listAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
