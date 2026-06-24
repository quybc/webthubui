const brandRepository = require("../repositories/brand.repository");
const AppError = require("../utils/appError");

/**
 * Brand Service - Xử lý Logic Business cho Thương hiệu
 */
const listBrands = async (query = {}) => {
  return await brandRepository.findAll(query);
};

const getBrandDetail = async (id) => {
  const brand = await brandRepository.findById(id);
  if (!brand) throw new AppError("Không tìm thấy thương hiệu", 404);
  return brand;
};

const createBrand = async (payload) => {
  if (!payload.name) throw new AppError("Tên thương hiệu không được để trống", 400);

  if (!payload.slug) {
    payload.slug = payload.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, ""); // Xóa gạch ngang thừa ở đầu/cuối
  }

  const existing = await brandRepository.findBySlug(payload.slug);
  if (existing) throw new AppError("Slug thương hiệu hoặc logo đã tồn tại trùng khớp", 400);

  return await brandRepository.create(payload);
};

const updateBrand = async (id, payload) => {
  const brand = await brandRepository.findById(id);
  if (!brand) throw new AppError("Không tìm thấy thương hiệu", 404);

  if (payload.slug && payload.slug !== brand.slug) {
    const existing = await brandRepository.findBySlug(payload.slug);
    if (existing) throw new AppError("Slug thương hiệu đã tồn tại", 400);
  }

  return await brandRepository.updateById(id, payload);
};

const deleteBrand = async (id) => {
  const deleted = await brandRepository.deleteById(id);
  if (!deleted) throw new AppError("Không tìm thấy thương hiệu để xóa", 404);
  return true;
};

module.exports = {
  listBrands,
  getBrandDetail,
  createBrand,
  updateBrand,
  deleteBrand,
};
