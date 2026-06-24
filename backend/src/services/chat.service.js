const { GoogleGenAI } = require("@google/genai");
const AppError = require("../utils/appError");
const { FAQ, SystemSetting } = require("../models");

const SYSTEM_INSTRUCTION = `
Bạn là trợ lý ảo bán hàng thông minh của "SHOP THU BÙI" (chuyên kinh doanh Mỹ phẩm chính hãng và Đồ gia dụng).
Nhiệm vụ của bạn:
1. Chỉ trả lời, hỗ trợ khách hàng các câu hỏi liên quan đến sản phẩm, giá bán, phí vận chuyển, chính sách đổi trả, hoặc thông tin liên hệ của Shop Thu Bùi.
2. Giữ thái độ lể phép, tư vấn nhiệt tình, kết thúc trả lời lịch sự.
3. Tuyệt đối KHÔNG trả lời bất kỳ câu hỏi nào ngoài phạm vi của shop (ví dụ: giải toán, viết code, tư vấn học tập, tâm sự đời sống...). Nếu gặp các câu hỏi này, hãy đáp lại: "Dạ, em là trợ lý ảo của Shop Thu Bùi và chỉ có thể hỗ trợ các thông tin mua sắm tại đây thôi ạ! Chị/Anh cần tư vấn gì về sản phẩm của shop không ạ?".
`;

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
    const keySetting = await SystemSetting.findOne({ where: { key: "GEMINI_API_KEY" } });
    const apiKey = keySetting?.value || process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new AppError("Không thể kết nối với chatbot do chưa được cấu hình API Key. Vui lòng cấu hình lại trong trang quản lý.", 500);
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: String(message).trim(),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        // Optional parameters: temperature, maxOutputTokens etc.
        temperature: 0.7,
      },
    });

    return response.text;
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new AppError("Không thể kết nối với trí tuệ nhân tạo lúc này. Vui lòng thử lại.", 500);
  }
};

module.exports = {
  processMessage,
};
