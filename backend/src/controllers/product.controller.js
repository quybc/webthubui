const productService = require("../services/product.service");
const { sendSuccess } = require("../utils/response");
const env = require("../config/env");
const logger = require("../utils/logger");

const getProducts = async (req, res, next) => {
  try {
    const products = await productService.listProducts(req.query, req.user);
    return sendSuccess(res, products, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getProductById = async (req, res, next) => {
  try {
    logger.info("product.controller.getProductById.start", {
      productId: req.params.id,
      requesterRole: req.user?.role || null,
    });
    const product = await productService.getProduct(req.params.id, req.user);
    logger.info("product.controller.getProductById.success", {
      productId: req.params.id,
      resolvedId: product.id,
    });
    return sendSuccess(res, product, "success", 200);
  } catch (err) {
    logger.error("product.controller.getProductById.error", {
      productId: req.params.id,
      error: err.message,
      statusCode: err.statusCode || 500,
    });
    return next(err);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const images = (req.files || []).map((f) =>
      `/${env.uploadDir}/products/${f.filename}`.replace(/\\/g, "/")
    );
    const payload = { ...req.body, images };
    const product = await productService.createProduct(payload);
    return sendSuccess(res, product, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const images = (req.files || []).map((f) =>
      `/${env.uploadDir}/products/${f.filename}`.replace(/\\/g, "/")
    );
    const payload = { ...req.body };
    if (images.length) payload.images = images;
    const product = await productService.updateProduct(req.params.id, payload);
    return sendSuccess(res, product, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    await productService.deleteProduct(req.params.id);
    return sendSuccess(res, {}, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getProductStats = async (req, res, next) => {
  try {
    const stats = await productService.getProductStats();
    return sendSuccess(res, stats, "success", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductStats,
};
