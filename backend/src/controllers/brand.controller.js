const brandService = require("../services/brand.service");
const { sendSuccess } = require("../utils/response");

/**
 * Brand Controller - Tiếp nhận Request & trả về Response cho Thương hiệu
 */
const getBrands = async (req, res, next) => {
  try {
    const brands = await brandService.listBrands(req.query);
    return sendSuccess(res, brands, "success");
  } catch (error) {
    next(error);
  }
};

const getBrandById = async (req, res, next) => {
  try {
    const brand = await brandService.getBrandDetail(req.params.id);
    return sendSuccess(res, brand, "success");
  } catch (error) {
    next(error);
  }
};

const createBrand = async (req, res, next) => {
  try {
    const payload = { ...req.body };

    if (req.file) {
      payload.logo = `/uploads/brands/${req.file.filename}`;
    }

    const brand = await brandService.createBrand(payload);
    return sendSuccess(res, brand, "Thêm thương hiệu thành công");
  } catch (error) {
    next(error);
  }
};

const updateBrand = async (req, res, next) => {
  try {
    const payload = { ...req.body };

    if (req.file) {
      payload.logo = `/uploads/brands/${req.file.filename}`;
    }

    const brand = await brandService.updateBrand(req.params.id, payload);
    return sendSuccess(res, brand, "Cập nhật thương hiệu thành công");
  } catch (error) {
    next(error);
  }
};

const deleteBrand = async (req, res, next) => {
  try {
    await brandService.deleteBrand(req.params.id);
    return sendSuccess(res, {}, "Xóa thương hiệu thành công");
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getBrands,
  getBrandById,
  createBrand,
  updateBrand,
  deleteBrand,
};
