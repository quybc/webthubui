const chatService = require("../services/chat.service");
const { sendSuccess } = require("../utils/response");
const AppError = require("../utils/appError");
const securityService = require("../services/security.service");

const sendMessage = async (req, res, next) => {
  try {
    const { message } = req.body;
    const reply = await chatService.processMessage(message);
    return sendSuccess(res, { reply }, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getGeminiKey = async (req, res, next) => {
  try {
    const [secret] = await Promise.all([securityService.listSecrets()]);
    const gemini = secret.find((item) => item.key === "GEMINI_API_KEY") || null;
    return sendSuccess(res, { key: gemini?.masked_value || "", is_set: Boolean(gemini?.is_set) }, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const updateGeminiKey = async (req, res, next) => {
  try {
    const { key } = req.body;
    if (key === undefined) throw new AppError("key is required", 400);

    const result = await securityService.upsertSecret("GEMINI_API_KEY", key);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  sendMessage,
  getGeminiKey,
  updateGeminiKey,
};
