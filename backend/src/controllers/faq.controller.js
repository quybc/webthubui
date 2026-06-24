const faqService = require("../services/faq.service");
const { sendSuccess } = require("../utils/response");

/**
 * FAQ Controller - Định tuyến nhận gửi dữ liệu request/response
 */
const getPublicFaqs = async (req, res, next) => {
  try {
    const faqs = await faqService.listPublicFaqs();
    return sendSuccess(res, faqs, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getAllFaqs = async (req, res, next) => {
  try {
    const faqs = await faqService.listAllFaqs();
    return sendSuccess(res, faqs, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const createFaq = async (req, res, next) => {
  try {
    const faq = await faqService.createFaq(req.body);
    return sendSuccess(res, faq, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const updateFaq = async (req, res, next) => {
  try {
    const faq = await faqService.updateFaq(req.params.id, req.body);
    return sendSuccess(res, faq, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const deleteFaq = async (req, res, next) => {
  try {
    await faqService.deleteFaq(req.params.id);
    return sendSuccess(res, {}, "success", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getPublicFaqs,
  getAllFaqs,
  createFaq,
  updateFaq,
  deleteFaq,
};
