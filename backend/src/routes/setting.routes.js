const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");
const { ROLES } = require("../utils/constants");
const { SystemSetting } = require("../models");
const { sendSuccess } = require("../utils/response");

// GET /api/settings/public
router.get("/settings/public", async (req, res, next) => {
  try {
    const keys = [
      "NOTIFICATION_ENABLED",
      "NOTIFICATION_CONTENT",
      "REVIEW_ENABLED",
      "REVIEW_COUNT",
      "AI_GENERATED_REVIEWS",
      "FREESHIP_TITLE",
      "FREESHIP_SUBTITLE",
      "FREESHIP_ENABLED",
      "THEME_PRIMARY_COLOR"
    ];
    const settings = await SystemSetting.findAll({ where: { key: keys } });
    const result = {};
    keys.forEach(k => {
      const match = settings.find(s => s.key === k);
      result[k] = match ? match.value : "";
    });
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
});

// POST /api/admin/settings/generate-reviews
router.post(
  "/admin/settings/generate-reviews",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  async (req, res, next) => {
    try {
      const count = Number(req.body.count || 3);
      const fallbackReviews = [
        { id: 1, name: "Thảo My", rating: 5, content: "Đóng gói rất kỹ, mỹ phẩm dùng hợp da, giao hàng nhanh và có nhiều deal." },
        { id: 2, name: "Lan Chi", rating: 5, content: "Mua nồi chiên và son cùng lúc, giá tốt hơn các shop khác, hỗ trợ nhiệt tình." },
        { id: 3, name: "Như Quỳnh", rating: 4, content: "Website dễ dùng trên điện thoại, lọc sản phẩm nhanh, thanh toán thuận tiện." },
        { id: 4, name: "Minh Đăng", rating: 5, content: "Máy sấy tóc dùng êm, sấy nhanh khô mà không xơ tóc, rất hài lòng!" },
        { id: 5, name: "Bảo Trâm", rating: 5, content: "Serum thấm nhanh, không bết rít. Shop đóng gói cẩn thận, phục vụ 10 điểm." },
        { id: 6, name: "Hoàng Nam", rating: 4, content: "Nồi chiên không dầu dung tích lớn, chiên gà giòn ngon, cả nhà ai cũng thích." },
        { id: 7, name: "Phương Thảo", rating: 5, content: "Mua mỹ phẩm ở shop nhiều lần rồi, lúc nào cũng an tâm về chất lượng chính hãng." },
        { id: 8, name: "Tuấn Hải", rating: 5, content: "Bộ nồi inox dày dặn, sáng bóng, đun nấu nhanh. Giao hàng siêu nhanh." },
        { id: 9, name: "Mai Anh", rating: 4, content: "Kem chống nắng kiềm dầu ổn, nâng tông nhẹ tự nhiên. Sẽ ủng hộ tiếp." },
        { id: 10, name: "Khánh Linh", rating: 5, content: "Shop phản hồi tin nhắn siêu nhanh, tư vấn nhiệt tình, ship hỏa tốc 1h luôn." }
      ];

      let generatedReviews = [];

      try {
        const keySetting = await SystemSetting.findOne({ where: { key: "GEMINI_API_KEY" } });
        const apiKey = keySetting?.value || process.env.GEMINI_API_KEY;

        if (apiKey) {
          const { GoogleGenAI } = require("@google/genai");
          const ai = new GoogleGenAI({ apiKey });
          
          const SYSTEM_INSTRUCTION = `
Bạn là trợ lý AI chuyên tạo đánh giá (reviews) khách hàng ngẫu nhiên nhưng cực kỳ thực tế cho "SHOP THU BÙI" (chuyên kinh doanh Mỹ phẩm chính hãng và Đồ gia dụng).
Hãy tạo ra danh sách gồm đúng ${count} đánh giá khách hàng khác nhau. Mỗi đánh giá phải là một đối tượng JSON chứa các thuộc tính:
- "id": số thứ tự tăng dần bắt đầu từ 1.
- "name": tên tiếng Việt của khách hàng (ví dụ: Thảo My, Lan Chi, Hoàng Nam, Quốc Huy...).
- "rating": số sao từ 4 đến 5.
- "content": nội dung đánh giá ngắn gọn (1-2 câu), thực tế, khen ngợi sản phẩm mỹ phẩm hoặc gia dụng của shop (như giao nhanh, đóng gói kỹ, mỹ phẩm lành tính, nồi chiên dùng thích, nhân viên tư vấn nhiệt tình).

Hãy trả về duy nhất một chuỗi JSON là mảng chứa các đối tượng đánh giá này. Tuyệt đối không thêm bất kỳ văn bản giải thích hay thẻ markdown \`\`\`json.
`;
          const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Tạo đúng ${count} đánh giá khách hàng ngẫu nhiên.`,
            config: {
              systemInstruction: SYSTEM_INSTRUCTION,
              temperature: 0.8,
            },
          });

          let text = response.text.trim();
          if (text.startsWith("```")) {
            text = text.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
          }
          generatedReviews = JSON.parse(text);
        } else {
          generatedReviews = fallbackReviews.slice(0, count);
        }
      } catch (err) {
        console.error("AI Generation Error, using fallback:", err);
        generatedReviews = fallbackReviews.slice(0, count);
      }

      // Save to SystemSetting
      const [setting] = await SystemSetting.findOrCreate({
        where: { key: "AI_GENERATED_REVIEWS" },
        defaults: { value: JSON.stringify(generatedReviews) }
      });

      if (setting) {
        setting.value = JSON.stringify(generatedReviews);
        await setting.save();
      }

      return sendSuccess(res, generatedReviews, "success", 200);
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/admin/settings
router.get(
  "/admin/settings",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  async (req, res, next) => {
    try {
      const settings = await SystemSetting.findAll();
      const result = {};
      settings.forEach(s => {
        result[s.key] = s.value;
      });
      return sendSuccess(res, result, "success", 200);
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/admin/settings
router.put(
  "/admin/settings",
  authenticate,
  roleMiddleware(ROLES.ADMIN),
  async (req, res, next) => {
    try {
      const payload = req.body;
      for (const [key, value] of Object.entries(payload)) {
        const [setting] = await SystemSetting.findOrCreate({
          where: { key },
          defaults: { value: String(value) }
        });
        if (setting) {
          setting.value = String(value);
          await setting.save();
        }
      }
      return sendSuccess(res, payload, "success", 200);
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
