const chatService = require("../services/chat.service");
const { SystemSetting } = require("../models");
const { sendSuccess } = require("../utils/response");
const AppError = require("../utils/appError");
const securityService = require("../services/security.service");

const upsertSetting = async (key, value) => {
  const [setting] = await SystemSetting.findOrCreate({
    where: { key },
    defaults: { value: String(value ?? "") },
  });
  if (setting.value !== String(value ?? "")) {
    setting.value = String(value ?? "");
    await setting.save();
  }
};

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
    const [secrets, config] = await Promise.all([
      securityService.listSecrets(),
      chatService.getChatbotConfig(),
    ]);
    const chatbotSecret = secrets.find((item) => item.key === "CHATBOT_API_KEY") || null;
    const geminiSecret = secrets.find((item) => item.key === "GEMINI_API_KEY") || null;
    const activeSecret = config.provider === "gemini"
      ? (geminiSecret?.is_set ? geminiSecret : chatbotSecret)
      : (chatbotSecret?.is_set ? chatbotSecret : geminiSecret);

    return sendSuccess(
      res,
      {
        provider: config.provider,
        base_url: config.baseUrl,
        model: config.model,
        key: activeSecret?.masked_value || "",
        is_set: Boolean(activeSecret?.is_set),
      },
      "success",
      200
    );
  } catch (err) {
    return next(err);
  }
};

const updateGeminiKey = async (req, res, next) => {
  try {
    const provider = chatService.normalizeProvider(req.body?.provider);
    const rawBaseUrl = req.body?.base_url;
    const baseUrl = rawBaseUrl !== undefined ? chatService.validateHttpUrl(rawBaseUrl) : undefined;
    const model = req.body?.model !== undefined ? String(req.body.model).trim() : undefined;
    const trimmedKey = String(req.body?.key ?? "").trim();

    if (trimmedKey.includes("***")) {
      throw new AppError("Vui lòng nhập Key mới đầy đủ (không dùng giá trị đã che).", 400);
    }

    if (req.body?.provider !== undefined) {
      await upsertSetting("CHATBOT_PROVIDER", provider);
    }
    if (baseUrl !== undefined) {
      await upsertSetting("CHATBOT_BASE_URL", baseUrl);
    }
    if (model !== undefined) {
      await upsertSetting("CHATBOT_MODEL", model || chatService.DEFAULT_MODELS[provider]);
    }

    let secretResult = null;
    if (trimmedKey) {
      secretResult = await securityService.upsertSecret("CHATBOT_API_KEY", trimmedKey);
      if (provider === "gemini") {
        await securityService.upsertSecret("GEMINI_API_KEY", trimmedKey);
      }
    } else if (req.body?.provider === undefined && rawBaseUrl === undefined && model === undefined) {
      throw new AppError("Vui lòng nhập API Key hoặc thông tin cấu hình hợp lệ.", 400);
    }

    return sendSuccess(
      res,
      {
        provider,
        base_url: baseUrl ?? "",
        model: model || chatService.DEFAULT_MODELS[provider],
        key: secretResult?.masked_value || "",
        is_set: Boolean(secretResult?.is_set),
      },
      "success",
      200
    );
  } catch (err) {
    return next(err);
  }
};

const testGeminiKey = async (req, res, next) => {
  try {
    const saved = await chatService.getChatbotConfig();
    const provider = req.body?.provider ? chatService.normalizeProvider(req.body.provider) : saved.provider;
    const baseUrl = req.body?.base_url !== undefined ? String(req.body.base_url).trim() : saved.baseUrl;
    const model = String(req.body?.model || "").trim() || (provider === saved.provider ? saved.model : chatService.DEFAULT_MODELS[provider]);
    const providedKey = String(req.body?.key ?? "").trim();
    const apiKey = providedKey && !providedKey.includes("***") ? providedKey : saved.apiKey;
    const endpoint = chatService.buildEndpointUrl(provider, baseUrl);

    if (!apiKey) {
      return sendSuccess(
        res,
        { connected: false, provider, model, endpoint, message: "Chưa có API Key. Vui lòng nhập Key để kiểm tra." },
        "success",
        200
      );
    }

    const reply = await chatService.callChatbotAI({
      provider,
      baseUrl,
      model,
      apiKey,
      prompt: "Trả lời ngắn gọn đúng 1 chữ: OK",
    });

    return sendSuccess(
      res,
      {
        connected: true,
        provider,
        model,
        endpoint,
        message: `Kết nối thành công (${provider.toUpperCase()} • ${model})${reply ? ` — phản hồi: "${reply.slice(0, 30)}"` : ""}.`,
      },
      "success",
      200
    );
  } catch (err) {
    const provider = req.body?.provider ? chatService.normalizeProvider(req.body.provider) : "gemini";
    const model = String(req.body?.model || "").trim() || chatService.DEFAULT_MODELS[provider];
    const detail = String(err?.message || "Key hoặc URL không hợp lệ").slice(0, 220);
    return sendSuccess(
      res,
      {
        connected: false,
        provider,
        model,
        message: `Kết nối thất bại: ${detail}`,
      },
      "success",
      200
    );
  }
};

const listModels = async (req, res, next) => {
  try {
    const saved = await chatService.getChatbotConfig();
    const provider = req.body?.provider ? chatService.normalizeProvider(req.body.provider) : saved.provider;
    const baseUrl = req.body?.base_url !== undefined ? String(req.body.base_url).trim() : saved.baseUrl;
    const providedKey = String(req.body?.key ?? "").trim();
    const apiKey = providedKey && !providedKey.includes("***") ? providedKey : saved.apiKey;

    const models = await chatService.listAvailableModels({ provider, baseUrl, apiKey });
    return sendSuccess(res, { models, count: models.length }, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const generateProductSeo = async (req, res, next) => {
  try {
    const rawName = String(req.body?.name || "").trim();
    const category = String(req.body?.category || "").trim();
    const brand = String(req.body?.brand || "").trim();
    const mode = ["name", "description", "both"].includes(req.body?.mode) ? req.body.mode : "both";

    if (!rawName) {
      throw new AppError("Vui lòng nhập tên sản phẩm trước khi dùng AI.", 400);
    }

    const config = await chatService.getChatbotConfig();
    if (!config.apiKey) {
      throw new AppError("Chưa cấu hình API Key AI trong mục Kịch bản Chatbot FAQ.", 400);
    }

    const meta = [
      `Tên sản phẩm gốc: ${rawName}`,
      category ? `Danh mục: ${category}` : "",
      brand ? `Thương hiệu: ${brand}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const systemInstruction =
      "Bạn là chuyên gia viết nội dung SEO thương mại điện tử cho SHOP THU BÙI (mỹ phẩm chính hãng & đồ gia dụng). " +
      "Luôn trả lời bằng tiếng Việt tự nhiên, văn bản thuần (KHÔNG dùng ký tự markdown như **, ##, ```). " +
      "Không bịa đặt giá bán, giấy chứng nhận, số lượng hay khuyến mãi không được cung cấp.";

    let prompt = "";
    if (mode === "name") {
      prompt =
        `${meta}\n\n` +
        "Hãy viết lại 1 TÊN SẢN PHẨM chuẩn SEO ngắn gọn, dễ tìm kiếm, chuyên nghiệp (tối đa 75 ký tự, gồm tên chính + công dụng/đặc điểm nổi bật/dung tích nếu có). " +
        "Chỉ trả về đúng 1 dòng tên sản phẩm, không thêm giải thích hay dấu ngoặc kép.";
    } else if (mode === "description") {
      prompt =
        `${meta}\n\n` +
        "Hãy viết MÔ TẢ SẢN PHẨM chuẩn SEO ngắn gọn, thuyết phục (khoảng 90–140 từ) gồm:\n" +
        "- Giới thiệu ngắn & công dụng nổi bật.\n" +
        "- Phù hợp với ai / điểm đáng mua.\n" +
        "- Gợi ý cách dùng & bảo quản ngắn gọn.\n" +
        "Dùng xuống dòng rõ ràng, gạch đầu dòng bằng dấu '-', KHÔNG dùng markdown ** hay ##. Chỉ trả về nội dung mô tả.";
    } else {
      prompt =
        `${meta}\n\n` +
        "Trả về đúng định dạng sau:\n" +
        "TEN: <1 tên sản phẩm chuẩn SEO tối đa 75 ký tự>\n" +
        "MO_TA:\n<mô tả chuẩn SEO 90-140 từ, văn bản thuần>";
    }

    const text = (await chatService.callChatbotAI({ ...config, prompt, systemInstruction })).trim();

    if (mode === "name") {
      const cleanName = text.replace(/^["'“”]+|["'“”]+$/g, "").split(/\r?\n/)[0].trim();
      return sendSuccess(res, { name: cleanName, model: config.model }, "success", 200);
    }
    if (mode === "description") {
      const cleanDesc = text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "").trim();
      return sendSuccess(res, { description: cleanDesc, model: config.model }, "success", 200);
    }

    const nameMatch = text.match(/TEN:\s*(.+)/i);
    const descMatch = text.match(/MO_TA:\s*([\s\S]+)/i);
    return sendSuccess(
      res,
      {
        name: nameMatch ? nameMatch[1].trim() : rawName,
        description: descMatch ? descMatch[1].replace(/\*\*/g, "").replace(/^#+\s*/gm, "").trim() : text,
        model: config.model,
      },
      "success",
      200
    );
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  sendMessage,
  getGeminiKey,
  updateGeminiKey,
  testGeminiKey,
  listModels,
  generateProductSeo,
};
