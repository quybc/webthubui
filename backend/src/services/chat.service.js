const { GoogleGenAI } = require("@google/genai");
const AppError = require("../utils/appError");
const { FAQ, SystemSetting, Product, Category, Brand } = require("../models");
const securityService = require("./security.service");
const { recordSystemError } = require("./errorLog.service");

const DEFAULT_ZALO_URL = "https://zalo.me/3940307219464861732";
const DEFAULT_FB_URL = "https://www.facebook.com/shopthubui123?locale=vi_VN";

const formatVND = (val) => `${Math.round(Number(val || 0)).toLocaleString("vi-VN")}đ`;

const buildSystemInstruction = async () => {
  const [products, settings] = await Promise.all([
    Product.findAll({
      where: { is_active: true },
      include: [
        { model: Category, attributes: ["name"] },
        { model: Brand, attributes: ["name"] },
      ],
      order: [["id", "DESC"]],
      limit: 60,
    }),
    SystemSetting.findAll({
      where: {
        key: [
          "shipping_fee_flat",
          "shipping_free_enabled",
          "shipping_free_threshold",
          "SOCIAL_ZL_LINK",
          "SOCIAL_FB_LINK",
        ],
      },
    }),
  ]);

  const map = Object.fromEntries(settings.map((s) => [s.key, String(s.value || "").trim()]));
  const shipFee = Number(map.shipping_fee_flat) > 0 ? formatVND(map.shipping_fee_flat) : "30.000đ";
  const freeShipEnabled = map.shipping_free_enabled !== "false";
  const freeShipThreshold = Number(map.shipping_free_threshold) > 0 ? formatVND(map.shipping_free_threshold) : "500.000đ";
  const zaloLink = map.SOCIAL_ZL_LINK || DEFAULT_ZALO_URL;
  const fbLink = map.SOCIAL_FB_LINK || DEFAULT_FB_URL;

  const productLines = products.length
    ? products.map((p) => {
        const parts = [`- ${p.name}`];
        if (p.Category?.name) parts.push(`Danh mục: ${p.Category.name}`);
        if (p.Brand?.name) parts.push(`Thương hiệu: ${p.Brand.name}`);
        parts.push(`Giá: ${formatVND(p.price_retail)}`);
        if (p.is_flash_sale) parts.push("Đang Flash Sale");
        parts.push(Number(p.stock) > 0 ? `Còn hàng (${p.stock})` : "Hết hàng");
        return parts.join(" | ");
      })
    : ["- Hiện chưa có sản phẩm đang bán trên hệ thống."];

  return `Bạn là trợ lý ảo bán hàng của "SHOP THU BÙI" (mỹ phẩm chính hãng và đồ gia dụng).

QUY TẮC BẮT BUỘC:
1. CHỈ trả lời các câu hỏi liên quan trực tiếp đến:
   - Sản phẩm đang bán trên website SHOP THU BÙI (theo danh sách bên dưới).
   - Phí vận chuyển, chính sách đổi trả và thông tin liên hệ chính thức của shop (theo dữ liệu bên dưới).
2. TUYỆT ĐỐI KHÔNG bịa đặt sản phẩm, giá bán, tồn kho, số điện thoại, khuyến mãi hay chính sách không có trong dữ liệu bên dưới.
3. Nếu khách hỏi về sản phẩm KHÔNG có trên web, hoặc bất kỳ chủ đề nào ngoài phạm vi mua sắm tại SHOP THU BÙI (giải toán, viết code, tin tức, tư vấn y tế/chuyên sâu, đời sống...), hãy trả lời lịch sự đúng ý sau:
   "Dạ, em là trợ lý ảo của Shop Thu Bùi và chỉ hỗ trợ tư vấn sản phẩm đang bán trên web cũng như thông tin liên hệ, vận chuyển, đổi trả của shop thôi ạ! Anh/Chị có thể nhắn Zalo/Facebook của shop để được nhân viên hỗ trợ thêm."
4. Trả lời ngắn gọn (2–4 câu), lễ phép, tự nhiên bằng tiếng Việt.

DANH SÁCH SẢN PHẨM ĐANG BÁN TRÊN WEB:
${productLines.join("\n")}

THÔNG TIN VẬN CHUYỂN, ĐỔI TRẢ & LIÊN HỆ:
- Phí vận chuyển đồng giá: ${shipFee}.
- Miễn phí vận chuyển: ${freeShipEnabled ? `Có, cho đơn từ ${freeShipThreshold}.` : "Hiện chưa áp dụng."}
- Đổi trả: Hỗ trợ đổi trả trong 30 ngày (sản phẩm chính hãng 100%). Nếu cần xử lý đổi trả cụ thể, khách vui lòng liên hệ nhân viên qua Zalo/Facebook.
- Zalo hỗ trợ: ${zaloLink}
- Facebook hỗ trợ: ${fbLink}`;
};

const DEFAULT_MODELS = {
  gemini: "gemini-2.5-flash",
  claude: "claude-sonnet-4-20250514",
  openai: "gpt-4o-mini",
};

const DEFAULT_URLS = {
  gemini: "https://generativelanguage.googleapis.com",
  claude: "https://api.anthropic.com",
  openai: "https://api.openai.com",
};

const VALID_PROVIDERS = ["gemini", "claude", "openai"];

const normalizeProvider = (raw) => {
  const val = String(raw || "").trim().toLowerCase();
  return VALID_PROVIDERS.includes(val) ? val : "gemini";
};

const validateHttpUrl = (raw) => {
  const trimmed = String(raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("URL API không hợp lệ. Vui lòng nhập URL đầy đủ bắt đầu bằng https:// hoặc http://", 400);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new AppError("URL API chỉ hỗ trợ giao thức http:// hoặc https://", 400);
  }
  return trimmed;
};

const buildEndpointUrl = (provider, baseUrl) => {
  const clean = validateHttpUrl(baseUrl) || DEFAULT_URLS[provider];
  if (provider === "claude") {
    if (/\/messages$/i.test(clean)) return clean;
    if (/\/v1$/i.test(clean)) return `${clean}/messages`;
    return `${clean}/v1/messages`;
  }
  if (provider === "openai") {
    if (/\/chat\/completions$/i.test(clean)) return clean;
    if (/\/v1$/i.test(clean)) return `${clean}/chat/completions`;
    return `${clean}/v1/chat/completions`;
  }
  return clean;
};

const getChatbotConfig = async () => {
  const rows = await SystemSetting.findAll({
    where: { key: ["CHATBOT_PROVIDER", "CHATBOT_BASE_URL", "CHATBOT_MODEL"] },
  });
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const provider = normalizeProvider(map.CHATBOT_PROVIDER);
  const baseUrl = String(map.CHATBOT_BASE_URL || "").trim();
  const model = String(map.CHATBOT_MODEL || "").trim() || DEFAULT_MODELS[provider];
  const chatbotKey = await securityService.getSecretValue("CHATBOT_API_KEY");
  const geminiKey = await securityService.getSecretValue("GEMINI_API_KEY");
  const apiKey = provider === "gemini" ? (geminiKey || chatbotKey) : (chatbotKey || geminiKey);

  return { provider, baseUrl, model, apiKey };
};

const callChatbotAI = async ({ provider, baseUrl, model, apiKey, prompt, systemInstruction }) => {
  const safeProvider = normalizeProvider(provider);
  const safeModel = String(model || "").trim() || DEFAULT_MODELS[safeProvider];

  if (!apiKey) {
    throw new AppError("Chưa cấu hình API Key cho Chatbot. Vui lòng nhập Key trong trang quản lý.", 400);
  }

  if (safeProvider === "gemini") {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: safeModel,
      contents: String(prompt).trim(),
      config: {
        ...(systemInstruction ? { systemInstruction } : {}),
        temperature: 0.7,
      },
    });
    return String(response?.text || "").trim();
  }

  const endpoint = buildEndpointUrl(safeProvider, baseUrl);
  const headers =
    safeProvider === "claude"
      ? {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          Authorization: `Bearer ${apiKey}`,
          "anthropic-version": "2023-06-01",
        }
      : {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        };

  const body =
    safeProvider === "claude"
      ? {
          model: safeModel,
          max_tokens: 1024,
          ...(systemInstruction ? { system: systemInstruction } : {}),
          messages: [{ role: "user", content: String(prompt).trim() }],
        }
      : {
          model: safeModel,
          temperature: 0.7,
          messages: [
            ...(systemInstruction ? [{ role: "system", content: systemInstruction }] : []),
            { role: "user", content: String(prompt).trim() },
          ],
        };

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });

  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {}

  if (!res.ok) {
    const errMsg =
      data?.error?.message ||
      (typeof data?.error === "string" ? data.error : "") ||
      data?.message ||
      text.slice(0, 180) ||
      `HTTP ${res.status}`;
    throw new AppError(`${safeProvider.toUpperCase()} API (${res.status}): ${errMsg}`, 502);
  }

  if (safeProvider === "claude") {
    const block = Array.isArray(data?.content) ? data.content.find((c) => c?.type === "text") : null;
    return String(block?.text || data?.choices?.[0]?.message?.content || "").trim();
  }
  return String(data?.choices?.[0]?.message?.content || "").trim();
};

const processMessage = async (message) => {
  if (!message || String(message).trim() === "") {
    throw new AppError("Message cannot be empty", 400);
  }

  const msgClean = String(message).trim().toLowerCase();

  try {
    // 1. Kiểm tra từ Database trước (Fuzzy/Exact Match)
    const faqs = await FAQ.findAll({ where: { is_active: true } });
    const sortedFaqs = faqs.sort((a, b) => b.question.length - a.question.length);

    for (const faq of sortedFaqs) {
      const qClean = String(faq.question).trim().toLowerCase();
      if (msgClean === qClean || msgClean.includes(qClean)) {
        return faq.answer;
      }
    }

    // 2. Nếu không khớp DB, gọi AI giải đáp
    const config = await getChatbotConfig();
    if (!config.apiKey) {
      throw new AppError("Không thể kết nối với chatbot do chưa được cấu hình API Key. Vui lòng cấu hình lại trong trang quản lý.", 500);
    }

    const systemInstruction = await buildSystemInstruction();
    return await callChatbotAI({
      ...config,
      prompt: String(message).trim(),
      systemInstruction,
    });
  } catch (error) {
    console.error("Chatbot AI Error:", error);
    recordSystemError({
      source: "chatbot_ai",
      severity: "warning",
      route: "/api/chat",
      method: "POST",
      statusCode: error?.statusCode || 500,
      errorCode: error?.code || "CHATBOT_AI_ERROR",
      message: error?.message || "Chatbot AI connection failed",
    });
    throw new AppError("Không thể kết nối với trí tuệ nhân tạo lúc này. Vui lòng thử lại.", 500);
  }
};

const listAvailableModels = async ({ provider, baseUrl, apiKey }) => {
  const safeProvider = normalizeProvider(provider);
  if (!apiKey) {
    throw new AppError("Chưa có API Key để tải danh sách model.", 400);
  }

  if (safeProvider === "gemini") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(10000) }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new AppError(data?.error?.message || `Gemini API (${res.status})`, 502);
    }
    const items = Array.isArray(data?.models) ? data.models : [];
    return items
      .filter((m) => Array.isArray(m?.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map((m) => {
        const id = String(m.name || "").replace(/^models\//, "");
        return { id, label: m.displayName ? `${id} (${m.displayName})` : id };
      })
      .filter((m) => m.id);
  }

  const rawBase = validateHttpUrl(baseUrl) || DEFAULT_URLS[safeProvider];
  const rootBase = rawBase
    .replace(/\/v1\/(?:messages|chat\/completions)$/i, "")
    .replace(/\/(?:messages|chat\/completions)$/i, "")
    .replace(/\/v1$/i, "")
    .replace(/\/+$/, "");

  const headers =
    safeProvider === "claude"
      ? {
          "x-api-key": apiKey,
          Authorization: `Bearer ${apiKey}`,
          "anthropic-version": "2023-06-01",
        }
      : {
          Authorization: `Bearer ${apiKey}`,
        };

  const res = await fetch(`${rootBase}/v1/models`, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(10000),
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {}
  if (!res.ok) {
    const errMsg = data?.error?.message || data?.message || text.slice(0, 160) || `HTTP ${res.status}`;
    throw new AppError(`Không tải được model (${res.status}): ${errMsg}`, 502);
  }

  const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
  const seen = new Set();
  const models = [];
  for (const item of list) {
    const id = String(item?.id || item?.name || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const display = String(item?.display_name || item?.displayName || "").trim();
    models.push({ id, label: display && display !== id ? `${id} (${display})` : id });
  }
  return models;
};

module.exports = {
  processMessage,
  getChatbotConfig,
  callChatbotAI,
  listAvailableModels,
  buildEndpointUrl,
  validateHttpUrl,
  normalizeProvider,
  DEFAULT_MODELS,
  DEFAULT_URLS,
};
