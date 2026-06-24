const categoryService = require("../services/category.service");
const { sendSuccess } = require("../utils/response");

const getCategories = async (req, res, next) => {
  try {
    const categories = await categoryService.listCategories(req.query, req.user);
    return sendSuccess(res, categories, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getCategoryTree = async (req, res, next) => {
  try {
    const tree = await categoryService.getCategoryTree();
    return sendSuccess(res, tree, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getCategoryById = async (req, res, next) => {
  try {
    const category = await categoryService.getCategory(req.params.id);
    return sendSuccess(res, category, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const category = await categoryService.createCategory(req.body);
    return sendSuccess(res, category, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const category = await categoryService.updateCategory(req.params.id, req.body);
    return sendSuccess(res, category, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    await categoryService.deleteCategory(req.params.id);
    return sendSuccess(res, {}, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getCategoryStats = async (req, res, next) => {
  try {
    const stats = await categoryService.getCategoryStats();
    return sendSuccess(res, stats, "success", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getCategories,
  getCategoryTree,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryStats,
};
