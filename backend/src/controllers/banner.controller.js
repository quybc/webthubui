const bannerService = require("../services/banner.service");
const env = require("../config/env");
const { sendSuccess } = require("../utils/response");

const getPublicBanners = async (req, res, next) => {
  try {
    const data = await bannerService.listPublicBanners();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getAdminBanners = async (req, res, next) => {
  try {
    const data = await bannerService.listAdminBanners();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const uploadBanners = async (req, res, next) => {
  try {
    const data = await bannerService.createBannersFromFiles({
      files: req.files || [],
      uploadDir: env.uploadDir,
    });
    return sendSuccess(res, data, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const updateBanner = async (req, res, next) => {
  try {
    const data = await bannerService.updateBanner(req.params.id, req.body || {});
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const deleteBanner = async (req, res, next) => {
  try {
    await bannerService.deleteBanner(req.params.id);
    return sendSuccess(res, {}, "success", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getPublicBanners,
  getAdminBanners,
  uploadBanners,
  updateBanner,
  deleteBanner,
};
