const chatService = require("../services/chat.service");
const { sendSuccess } = require("../utils/response");
const { SystemSetting } = require("../models");
const AppError = require("../utils/appError");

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
    const setting = await SystemSetting.findOne({ where: { key: "GEMINI_API_KEY" } });
    return sendSuccess(res, { key: setting?.value || "" }, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const updateGeminiKey = async (req, res, next) => {
  try {
    const { key } = req.body;
    if (key === undefined) throw new AppError("key is required", 400);

    const [setting] = await SystemSetting.findOrCreate({
      where: { key: "GEMINI_API_KEY" },
      defaults: { value: key }
    });
    
    if (setting) {
      setting.value = key;
      await setting.save();
    }

    return sendSuccess(res, { key: setting.value }, "success", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  sendMessage,
  getGeminiKey,
  updateGeminiKey,
};
