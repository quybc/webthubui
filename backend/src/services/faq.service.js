const faqRepository = require("../repositories/faq.repository");
const AppError = require("../utils/appError");

/**
 * FAQ Service - Xử lý nghiệp vụ logic
 */
const listPublicFaqs = async () => {
  return await faqRepository.listPublic();
};

const listAllFaqs = async () => {
  return await faqRepository.listAll();
};

const createFaq = async (payload) => {
  const { question, answer } = payload;
  if (!question || !answer) {
    throw new AppError("Câu hỏi và Câu trả lời đều bắt buộc", 400);
  }
  return await faqRepository.create({
    question: String(question).trim(),
    answer: String(answer).trim(),
    is_active: payload.is_active !== undefined ? Boolean(payload.is_active) : true,
  });
};

const updateFaq = async (id, payload) => {
  const existing = await faqRepository.findById(id);
  if (!existing) throw new AppError("Không tìm thấy câu hỏi gợi ý", 404);

  const updateData = {};
  if (payload.question !== undefined) updateData.question = String(payload.question).trim();
  if (payload.answer !== undefined) updateData.answer = String(payload.answer).trim();
  if (payload.is_active !== undefined) updateData.is_active = Boolean(payload.is_active);

  return await faqRepository.updateById(id, updateData);
};

const deleteFaq = async (id) => {
  const deleted = await faqRepository.deleteById(id);
  if (!deleted) throw new AppError("Không tìm thấy câu hỏi gợi ý", 404);
  return true;
};

module.exports = {
  listPublicFaqs,
  listAllFaqs,
  createFaq,
  updateFaq,
  deleteFaq,
};
