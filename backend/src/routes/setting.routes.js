const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const env = require("../config/env");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");
const { SystemSetting } = require("../models");
const { sendSuccess } = require("../utils/response");
const customerMasterService = require("../services/customerMaster.service");
const zaloCampaignService = require("../services/zaloCampaign.service");
const securityService = require("../services/security.service");
const { PUBLIC_SAFE_SETTING_KEYS, SECRET_SETTING_KEYS } = require("../utils/security-config");

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const normalizeZaloMode = (mode, fallback = "development") => {
  const normalized = String(mode || fallback).trim().toLowerCase();
  return ["development", "production"].includes(normalized) ? normalized : null;
};

// GET /api/settings/public
router.get("/settings/public", async (req, res, next) => {
  try {
    const keys = PUBLIC_SAFE_SETTING_KEYS;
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
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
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
        const apiKey = await securityService.getSecretValue("GEMINI_API_KEY");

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
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
  async (req, res, next) => {
    try {
      const settings = await SystemSetting.findAll();
      const result = {};
      settings.forEach(s => {
        if (!SECRET_SETTING_KEYS.includes(s.key)) {
          result[s.key] = s.value;
        }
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
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
  async (req, res, next) => {
    try {
      const payload = req.body || {};
      for (const [key, value] of Object.entries(payload)) {
        if (SECRET_SETTING_KEYS.includes(key)) {
          continue;
        }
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

// Cấu hình Multer upload favicon
const settingsUploadDir = path.join(env.uploadDir, "settings");
if (!fs.existsSync(settingsUploadDir)) {
  fs.mkdirSync(settingsUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, settingsUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `favicon_${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // Giới hạn 2MB
  fileFilter: (req, file, cb) => {
    const allowed = ["image/png", "image/jpeg", "image/x-icon", "image/vnd.microsoft.icon", "image/svg+xml"];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Chỉ chấp nhận file ảnh PNG, JPG, ICO, SVG làm Favicon."));
    }
    cb(null, true);
  },
});

// POST /api/admin/settings/upload-favicon
router.post(
  "/admin/settings/upload-favicon",
  authenticate,
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
  upload.single("favicon"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: "Vui lòng chọn file favicon" });
      }
      const fileUrl = `/uploads/settings/${req.file.filename}`.replace(/\\/g, "/");
      
      const [setting] = await SystemSetting.findOrCreate({
        where: { key: "FAVICON_URL" },
        defaults: { value: fileUrl }
      });
      if (setting) {
        setting.value = fileUrl;
        await setting.save();
      }
      
      return sendSuccess(res, { url: fileUrl }, "success", 200);
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/admin/settings/test-email
router.post(
  "/admin/settings/test-email",
  authenticate,
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
  async (req, res, next) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ success: false, message: "Email nhận test là bắt buộc" });
      }
      const emailService = require("../services/email.service");
      const result = await emailService.sendResetPasswordOtpEmail({
        email: email.trim(),
        otpCode: "123456",
      });
      if (result.stub) {
        return res.status(200).json({
          success: true,
          message: "Email SMTP chưa được cấu hình đầy đủ. Tin nhắn được ghi vào log (MAIL_STUB).",
          data: result
        });
      }
      return sendSuccess(res, result, "Gửi thử email xác thực thành công!", 200);
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/admin/settings/test-zalo
router.post(
  "/admin/settings/test-zalo",
  authenticate,
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
  async (req, res, next) => {
    try {
      const { phone, mode } = req.body;
      if (!phone) {
        return res.status(400).json({ success: false, message: "Số điện thoại nhận test là bắt buộc" });
      }
      const normalizedMode = normalizeZaloMode(mode);
      if (!normalizedMode) {
        return res.status(400).json({ success: false, message: "mode chi nhan development hoac production" });
      }
      const zaloService = require("../services/zalo.service");
      const binding = await zaloService.getBinding("forgot_password_otp");
      const config = await zaloService.getZaloConfig();
      const templateId = binding?.zalo_template_id || config.ZALO_TEMPLATE_ID_OTP;
      if (!templateId) {
        return res.status(400).json({ success: false, message: "Chua cau hinh template OTP de gui test ZBS." });
      }
      const result = await zaloService.sendZnsNotification(
        phone.trim(),
        templateId,
        { otp: "123456", code: "123456", otp_code: "123456", expiry_minutes: "5" },
        { forceDevelopmentMode: normalizedMode === "development" },
      );
      if (result.stub) {
        return res.status(200).json({
          success: true,
          message: "Zalo chưa được cấu hình. Tin nhắn được ghi vào log (ZALO_OTP_STUB).",
          data: result
        });
      }
      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message || "Gửi thử tin nhắn Zalo thất bại",
          error: result
        });
      }
      return sendSuccess(res, result, "Gửi thử tin nhắn Zalo thành công!", 200);
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/admin/settings/zalo-templates
router.get(
  "/admin/settings/zalo-templates",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      const templates = await zaloService.getTemplates();
      return sendSuccess(res, templates, "Lấy danh sách Zalo templates thành công", 200);
    } catch (err) {
      console.warn("[ZALO] Failed to fetch templates:", err.message);
      return res.status(200).json({
        success: true,
        data: [],
        message: err.message || "Không có quyền truy cập danh sách mẫu tin nhắn từ Zalo",
        error: true
      });
    }
  }
);

router.get(
  "/admin/zalo/setup-overview",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (_req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.getSetupOverview();
      return sendSuccess(res, result, "Lay tong quan cau hinh Zalo thanh cong", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.put(
  "/admin/zalo/secrets",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const payload = req.body || {};
      const updates = [];
      if (payload.access_token !== undefined) updates.push(securityService.upsertSecret("ZALO_ACCESS_TOKEN", payload.access_token));
      if (payload.refresh_token !== undefined) updates.push(securityService.upsertSecret("ZALO_REFRESH_TOKEN", payload.refresh_token));
      if (payload.app_secret !== undefined) updates.push(securityService.upsertSecret("ZALO_APP_SECRET", payload.app_secret));
      await Promise.all(updates);
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.getSetupOverview();
      return sendSuccess(res, result, "Da luu secret Zalo thanh cong", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/admin/zalo/apply-standard-setup",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.applyStandardSetup(req.body || {});
      return sendSuccess(res, result, "Da ap dung cau hinh Zalo chuan", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  "/admin/zalo/activity",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.listActivity(Number(req.query.limit || 20));
      return sendSuccess(res, result, "Lấy lịch sử Zalo thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  "/admin/zalo/logs",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.listLogs({
        limit: Number(req.query.limit || 50),
        trigger_code: req.query.trigger_code,
        status: req.query.status,
        date_from: req.query.date_from,
        date_to: req.query.date_to,
        search: req.query.search,
      });
      return sendSuccess(res, result, "Lay log Zalo thanh cong", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  "/admin/zalo/stats",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.getStats({
        date_from: req.query.date_from,
        date_to: req.query.date_to,
      });
      return sendSuccess(res, result, "Lay thong ke Zalo thanh cong", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.post("/zalo/webhook", async (req, res, next) => {
  try {
    const event = req.body || {};
    if (String(event.event_name || "").trim() === "user_received_message") {
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.handleDeliveryWebhook(event);
      return sendSuccess(res, result, "Webhook Zalo da duoc ghi nhan", 200);
    }
    return sendSuccess(res, { ignored: true }, "Webhook Zalo da duoc ghi nhan", 200);
  } catch (err) {
    return next(err);
  }
});

router.post(
  "/admin/zalo/test-template",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const { phone, template_id, payload, mode } = req.body || {};
      if (!phone || !template_id) {
        return res.status(400).json({ success: false, message: "phone và template_id là bắt buộc" });
      }
      const normalizedMode = normalizeZaloMode(mode);
      if (!normalizedMode) {
        return res.status(400).json({ success: false, message: "mode chi nhan development hoac production" });
      }
      if (!isPlainObject(payload || {})) {
        return res.status(400).json({ success: false, message: "payload phai la JSON object" });
      }
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.testTemplate({
        phone: String(phone).trim(),
        template_id: String(template_id).trim(),
        payload: payload || {},
        mode: normalizedMode,
      });
      if (!result.success && !result.stub) {
        const rawMessage = result.message || result.error || "Gửi test template thất bại";
        const message = /does not have permission|khong co quyen|không có quyền|permission/i.test(String(rawMessage))
          ? `${rawMessage}. Token có thể đúng nhưng OA/app hiện tại chưa được Zalo cấp quyền gọi API gửi Template Message/ZNS.`
          : rawMessage;
        return res.status(400).json({ success: false, message, error: result });
      }
      return sendSuccess(res, result, "Gửi test template Zalo thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/admin/zalo/test-trigger",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const { binding_code, phone, runtime_context, mode } = req.body || {};
      if (!binding_code || !phone) {
        return res.status(400).json({ success: false, message: "binding_code va phone la bat buoc" });
      }
      const normalizedMode = normalizeZaloMode(mode);
      if (!normalizedMode) {
        return res.status(400).json({ success: false, message: "mode chi nhan development hoac production" });
      }
      if (!isPlainObject(runtime_context || {})) {
        return res.status(400).json({ success: false, message: "runtime_context phai la JSON object" });
      }
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.testTrigger({
        binding_code: String(binding_code).trim(),
        phone: String(phone).trim(),
        runtime_context: runtime_context || {},
        mode: normalizedMode,
      });
      if (!result.success && !result.stub) {
        return res.status(400).json({ success: false, message: result.message || "Test trigger Zalo that bai", error: result });
      }
      return sendSuccess(res, result, "Test trigger Zalo thanh cong", 200);
    } catch (err) {
      return next(err);
    }
  },
);

// POST /api/admin/settings/zalo-broadcast
router.post(
  "/admin/settings/zalo-broadcast",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const { target, templateId, templateData } = req.body;
      if (!templateId) {
        return res.status(400).json({ success: false, message: "Template ID là bắt buộc" });
      }

      const { User, Profile, Role } = require("../models");
      const whereClause = {};
      const include = [{ model: Profile, as: "Profile" }];
      if (target === "retail") {
        include.push({ model: Role, where: { name: ROLES.RETAIL_CUSTOMER }, required: true });
      } else if (target === "wholesale") {
        include.push({ model: Role, where: { name: ROLES.WHOLESALE_CUSTOMER }, required: true });
      }

      const customers = await User.findAll({
        where: whereClause,
        include,
      });

      const targets = customers
        .map(c => ({
          phone: c.Profile?.phone ? c.Profile.phone.trim() : null,
          name: c.Profile?.full_name || "Khách hàng"
        }))
        .filter(t => t.phone);

      if (targets.length === 0) {
        return res.status(200).json({
          success: true,
          message: "Không tìm thấy khách hàng nào có số điện thoại phù hợp bộ lọc.",
          data: { successCount: 0, failCount: 0, stubCount: 0, total: 0 }
        });
      }

      const zaloService = require("../services/zalo.service");
      let successCount = 0;
      let failCount = 0;
      let stubCount = 0;
      const details = [];

      for (const t of targets) {
        try {
          const personalizedData = { ...templateData };
          // Thay thế động tên khách hàng
          if (personalizedData.customer_name !== undefined) {
            personalizedData.customer_name = t.name;
          }
          if (personalizedData.name !== undefined) {
            personalizedData.name = t.name;
          }

          const resZalo = await zaloService.sendZnsNotification(t.phone, templateId, personalizedData);
          if (resZalo.stub) {
            stubCount++;
          } else if (resZalo.success) {
            successCount++;
          } else {
            failCount++;
          }
          details.push({ phone: t.phone, success: resZalo.success || false, stub: resZalo.stub || false });
        } catch (err) {
          failCount++;
          details.push({ phone: t.phone, success: false, error: err.message });
        }
      }

      return sendSuccess(
        res,
        { successCount, failCount, stubCount, total: targets.length, details },
        `Đã gửi chiến dịch thành công đến ${successCount + stubCount}/${targets.length} khách hàng`,
        200
      );
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  "/admin/customer-masters",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const result = await customerMasterService.listCustomers(req.query || {});
      return sendSuccess(res, result, "Lấy danh sách khách hợp nhất thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.patch(
  "/admin/customer-masters/:id",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const result = await customerMasterService.updateCustomer(Number(req.params.id), req.body || {});
      return sendSuccess(res, result, "Cập nhật khách hợp nhất thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/admin/customer-masters/invite-activation",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((item) => Number(item)).filter(Boolean) : [];
      if (!ids.length) {
        return res.status(400).json({ success: false, message: "Danh sách khách hàng cần mời kích hoạt là bắt buộc" });
      }

      const authService = require("../services/auth.service");
      const customers = await customerMasterService.findCustomersByIds(ids);
      const details = [];
      let success_count = 0;
      let fail_count = 0;

      for (const customer of customers) {
        try {
          if (customer.has_web_account || customer.activation_status === "activated") {
            details.push({
              id: customer.id,
              phone: customer.phone,
              success: false,
              message: "Khách hàng đã có tài khoản web",
            });
            fail_count++;
            continue;
          }

          await authService.requestAccountActivationOtp(customer.phone);
          details.push({
            id: customer.id,
            phone: customer.phone,
            success: true,
            message: "Đã gửi OTP kích hoạt qua Zalo",
          });
          success_count++;
        } catch (err) {
          details.push({
            id: customer.id,
            phone: customer.phone,
            success: false,
            message: err?.message || "Gửi lời mời kích hoạt thất bại",
          });
          fail_count++;
        }
      }

      return sendSuccess(
        res,
        { success_count, fail_count, details },
        `Đã xử lý lời mời kích hoạt cho ${success_count}/${customers.length} khách hàng`,
        200,
      );
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/admin/zalo/preview-recipients",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const result = await zaloCampaignService.previewRecipients(req.body || {});
      return sendSuccess(res, result, "Preview số lượng người nhận thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  "/admin/zalo/template-bindings",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (_req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.listBindings();
      return sendSuccess(res, result, "Lấy danh sách template binding thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/admin/zalo/template-bindings",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      const result = await zaloService.saveBinding(req.body || {});
      return sendSuccess(res, result, "Lưu template binding thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.delete(
  "/admin/zalo/template-bindings/:code",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const zaloService = require("../services/zalo.service");
      await zaloService.deleteBinding(req.params.code);
      return sendSuccess(res, { code: req.params.code }, "Xóa template binding thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/admin/zalo/preview-payload",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const result = await zaloCampaignService.previewPayload(req.body || {});
      return sendSuccess(res, result, "Preview payload thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/admin/zalo/send-campaign",
  authenticate,
  authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE),
  async (req, res, next) => {
    try {
      const result = await zaloCampaignService.sendCampaign({
        ...req.body,
        executed_by_user_id: req.user?.id || null,
      });
      return sendSuccess(res, result, "Gửi chiến dịch Zalo thành công", 200);
    } catch (err) {
      return next(err);
    }
  },
);

module.exports = router;
