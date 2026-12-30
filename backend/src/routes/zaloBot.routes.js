const crypto = require("crypto");
const express = require("express");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");
const { sendSuccess } = require("../utils/response");
const AppError = require("../utils/appError");
const securityService = require("../services/security.service");
const zaloBotService = require("../services/zaloBot.service");
const aiMonitorService = require("../services/aiMonitor.service");

const router = express.Router();
const requireIntegrations = [authenticate, authorizePermissions(PERMISSIONS.INTEGRATIONS_MANAGE)];

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a || ""));
  const bufB = Buffer.from(String(b || ""));
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

// Public Zalo Bot Platform webhook
router.post("/zalo-bot/webhook", async (req, res, next) => {
  try {
    const expectedSecret = await securityService.getSecretValue("ZALO_BOT_WEBHOOK_SECRET");
    if (!expectedSecret) {
      throw new AppError("Chưa cấu hình ZALO_BOT_WEBHOOK_SECRET", 503);
    }
    const providedSecret = String(req.headers["x-bot-api-secret-token"] || "").trim();
    if (!safeEqual(providedSecret, expectedSecret)) {
      await securityService.recordEvent({
        event_type: "zalo_bot.invalid_webhook_secret",
        category: "integrations",
        severity: "warning",
        route: req.originalUrl,
        method: req.method,
        ip_address: req.ip,
        request_id: req.requestId,
      });
      throw new AppError("Invalid webhook secret token", 401);
    }

    const result = await zaloBotService.handleIncomingUpdate(req.body || {});
    return res.status(200).json({ ok: true, result });
  } catch (err) {
    return next(err);
  }
});

router.get("/admin/zalo-bot/config", ...requireIntegrations, async (_req, res, next) => {
  try {
    const data = await zaloBotService.getPublicAdminStatus();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.put("/admin/zalo-bot/config", ...requireIntegrations, async (req, res, next) => {
  try {
    const data = await zaloBotService.updateConfig(req.body || {});
    return sendSuccess(res, data, "Đã lưu cấu hình Bot Zalo", 200);
  } catch (err) {
    return next(new AppError(err?.message || "Không thể lưu cấu hình Bot Zalo", 400));
  }
});

router.post("/admin/zalo-bot/test", ...requireIntegrations, async (req, res, next) => {
  try {
    const botInfo = await zaloBotService.getMe();
    let testSend = null;
    if (req.body?.send_test_message) {
      const cfg = await zaloBotService.getConfig({ includeSecrets: true });
      const targetChatId = String(req.body?.chat_id || cfg.adminChatIds[0] || "").trim();
      if (!targetChatId) {
        throw new AppError("Chưa có Chat ID Admin để gửi tin nhắn thử.", 400);
      }
      await zaloBotService.sendMessage({
        chatId: targetChatId,
        token: cfg.botToken,
        text: "✅ Kết nối thành công Bot Shop Thu Bùi! Bạn có thể nhắn BAOCAO hoặc CHODUYET tại đây.",
      });
      testSend = { sent: true, chat_id: targetChatId };
    }
    return sendSuccess(res, { bot: botInfo, test_send: testSend }, "Kết nối Zalo Bot thành công", 200);
  } catch (err) {
    return next(new AppError(err?.message || "Kết nối Zalo Bot thất bại", 400));
  }
});

router.post("/admin/zalo-bot/detect-chats", ...requireIntegrations, async (_req, res, next) => {
  try {
    const chats = await zaloBotService.detectRecentChats();
    return sendSuccess(res, { chats }, "success", 200);
  } catch (err) {
    return next(new AppError(err?.message || "Không lấy được danh sách chat gần nhất (lưu ý: nếu đang bật Webhook thì phải xóa Webhook trước khi quét Polling)", 400));
  }
});

router.post("/admin/zalo-bot/webhook/sync", ...requireIntegrations, async (req, res, next) => {
  try {
    const action = String(req.body?.action || "set").toLowerCase();
    if (action === "delete") {
      const result = await zaloBotService.deleteWebhook();
      await zaloBotService.updateConfig({ mode: "polling" });
      return sendSuccess(res, result, "Đã xóa Webhook và chuyển về chế độ Polling", 200);
    }
    const result = await zaloBotService.setWebhook({
      url: req.body?.url,
      secretToken: req.body?.secret_token,
    });
    await zaloBotService.updateConfig({ mode: "webhook" });
    return sendSuccess(res, result, "Đã đăng ký Webhook lên Zalo Bot Platform", 200);
  } catch (err) {
    return next(new AppError(err?.message || "Đồng bộ Webhook thất bại", 400));
  }
});

router.get("/admin/zalo-bot/overview", ...requireIntegrations, async (_req, res, next) => {
  try {
    const data = await aiMonitorService.getAdminOverview();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.post("/admin/zalo-bot/run-report", ...requireIntegrations, async (req, res, next) => {
  try {
    const sendToBot = req.body?.send_to_bot !== false;
    const data = await aiMonitorService.generateDailyReportAndProposals({
      triggerType: "manual_admin",
      sendToBot,
    });
    return sendSuccess(
      res,
      {
        report_id: data.log.id,
        delivery_status: data.log.delivery_status,
        delivery_error: data.log.delivery_error,
        proposals_count: data.proposals.length,
        formatted_message: data.formattedMessage,
      },
      sendToBot && data.log.delivery_status === "sent"
        ? "Đã tạo và gửi báo cáo về Bot Zalo"
        : "Đã tạo báo cáo & đề xuất (chưa gửi hoặc bot đang tắt)",
      200,
    );
  } catch (err) {
    return next(err);
  }
});

router.post("/admin/zalo-bot/proposals/:id/approve", ...requireIntegrations, async (req, res, next) => {
  try {
    const decidedBy = req.user?.email || `admin#${req.user?.id || ""}`;
    const result = await aiMonitorService.approveProposal(req.params.id, {
      source: "web_admin",
      decidedBy,
    });
    return sendSuccess(res, result, result.message || "Đã duyệt và thực thi đề xuất", 200);
  } catch (err) {
    return next(err);
  }
});

router.post("/admin/zalo-bot/proposals/:id/reject", ...requireIntegrations, async (req, res, next) => {
  try {
    const decidedBy = req.user?.email || `admin#${req.user?.id || ""}`;
    const proposal = await aiMonitorService.rejectProposal(req.params.id, {
      source: "web_admin",
      decidedBy,
    });
    return sendSuccess(res, { proposal }, "Đã từ chối đề xuất", 200);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
