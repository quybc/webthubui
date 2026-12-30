const { Op } = require("sequelize");
const { SystemSetting, SystemErrorLog } = require("../models");
const securityService = require("./security.service");
const { recordSystemError } = require("./errorLog.service");

const ZALO_BOT_API_BASE = "https://bot-api.zaloplatforms.com";
const MAX_ZALO_TEXT_LEN = 1850;
const SETTING_KEYS = [
  "ZALO_BOT_ENABLED",
  "ZALO_BOT_MODE",
  "ZALO_BOT_ADMIN_CHAT_IDS",
  "ZALO_BOT_DAILY_REPORT_ENABLED",
  "ZALO_BOT_DAILY_REPORT_TIME",
  "ZALO_BOT_REALTIME_ALERT_ENABLED",
  "ZALO_BOT_LAST_DAILY_REPORT_DATE",
  "ZALO_BOT_LAST_ALERT_AT",
];

const normalizeText = (value = "") =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim();

const parseChatIds = (raw = "") =>
  Array.from(
    new Set(
      String(raw || "")
        .split(/[\s,;]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );

const chunkMessage = (text, maxLen = MAX_ZALO_TEXT_LEN) => {
  const clean = String(text || "").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks = [];
  let current = "";
  for (const line of clean.split("\n")) {
    if (line.length > maxLen) {
      if (current) {
        chunks.push(current.trim());
        current = "";
      }
      for (let i = 0; i < line.length; i += maxLen) {
        chunks.push(line.slice(i, i + maxLen));
      }
      continue;
    }
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length > maxLen) {
      chunks.push(current.trim());
      current = line;
    } else {
      current = candidate;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
};

class ZaloBotService {
  constructor() {
    this._processedMessageIds = new Set();
    this._isPolling = false;
  }

  rememberMessageId(messageId) {
    if (!messageId) return false;
    if (this._processedMessageIds.has(messageId)) return true;
    this._processedMessageIds.add(messageId);
    if (this._processedMessageIds.size > 500) {
      const first = this._processedMessageIds.values().next().value;
      this._processedMessageIds.delete(first);
    }
    return false;
  }

  async saveSetting(key, value) {
    const [row] = await SystemSetting.findOrCreate({
      where: { key },
      defaults: { value: String(value ?? "") },
    });
    row.value = String(value ?? "");
    await row.save();
    return row;
  }

  async getConfig({ includeSecrets = true } = {}) {
    const rows = await SystemSetting.findAll({ where: { key: SETTING_KEYS } });
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    const mode = String(map.ZALO_BOT_MODE || "webhook").toLowerCase() === "polling" ? "polling" : "webhook";
    const config = {
      enabled: map.ZALO_BOT_ENABLED === "true",
      mode,
      adminChatIds: parseChatIds(map.ZALO_BOT_ADMIN_CHAT_IDS || ""),
      adminChatIdsRaw: map.ZALO_BOT_ADMIN_CHAT_IDS || "",
      dailyReportEnabled: map.ZALO_BOT_DAILY_REPORT_ENABLED !== "false",
      dailyReportTime: /^\d{2}:\d{2}$/.test(String(map.ZALO_BOT_DAILY_REPORT_TIME || ""))
        ? String(map.ZALO_BOT_DAILY_REPORT_TIME)
        : "21:00",
      realtimeAlertEnabled: map.ZALO_BOT_REALTIME_ALERT_ENABLED !== "false",
      lastDailyReportDate: map.ZALO_BOT_LAST_DAILY_REPORT_DATE || "",
      lastAlertAt: map.ZALO_BOT_LAST_ALERT_AT || "",
    };

    if (includeSecrets) {
      config.botToken = await securityService.getSecretValue("ZALO_BOT_TOKEN");
      config.webhookSecret = await securityService.getSecretValue("ZALO_BOT_WEBHOOK_SECRET");
    }
    return config;
  }

  async getPublicAdminStatus() {
    const [cfg, secrets] = await Promise.all([
      this.getConfig({ includeSecrets: false }),
      securityService.listSecrets(),
    ]);
    const secretMap = Object.fromEntries(secrets.map((s) => [s.key, s]));
    return {
      ...cfg,
      bot_token_set: Boolean(secretMap.ZALO_BOT_TOKEN?.is_set),
      bot_token_masked: secretMap.ZALO_BOT_TOKEN?.masked_value || "",
      webhook_secret_set: Boolean(secretMap.ZALO_BOT_WEBHOOK_SECRET?.is_set),
      webhook_secret_masked: secretMap.ZALO_BOT_WEBHOOK_SECRET?.masked_value || "",
    };
  }

  async updateConfig(payload = {}) {
    if (payload.bot_token !== undefined) {
      const token = String(payload.bot_token || "").trim();
      if (token && !token.includes("***")) {
        await securityService.upsertSecret("ZALO_BOT_TOKEN", token);
      }
    }
    if (payload.webhook_secret !== undefined) {
      const secret = String(payload.webhook_secret || "").trim();
      if (secret && !secret.includes("***")) {
        if (secret.length < 8 || secret.length > 256) {
          throw new Error("Secret Token phải có độ dài từ 8 đến 256 ký tự.");
        }
        await securityService.upsertSecret("ZALO_BOT_WEBHOOK_SECRET", secret);
      }
    }
    if (payload.enabled !== undefined) {
      await this.saveSetting("ZALO_BOT_ENABLED", payload.enabled ? "true" : "false");
    }
    if (payload.mode !== undefined) {
      const mode = String(payload.mode).toLowerCase() === "webhook" ? "webhook" : "polling";
      await this.saveSetting("ZALO_BOT_MODE", mode);
    }
    if (payload.admin_chat_ids !== undefined) {
      const normalized = parseChatIds(
        Array.isArray(payload.admin_chat_ids) ? payload.admin_chat_ids.join(",") : payload.admin_chat_ids,
      ).join(",");
      await this.saveSetting("ZALO_BOT_ADMIN_CHAT_IDS", normalized);
    }
    if (payload.daily_report_enabled !== undefined) {
      await this.saveSetting("ZALO_BOT_DAILY_REPORT_ENABLED", payload.daily_report_enabled ? "true" : "false");
    }
    if (payload.daily_report_time !== undefined) {
      const time = String(payload.daily_report_time || "").trim();
      if (!/^\d{2}:\d{2}$/.test(time)) {
        throw new Error("Giờ gửi báo cáo phải theo định dạng HH:mm (ví dụ 21:00).");
      }
      await this.saveSetting("ZALO_BOT_DAILY_REPORT_TIME", time);
    }
    if (payload.realtime_alert_enabled !== undefined) {
      await this.saveSetting("ZALO_BOT_REALTIME_ALERT_ENABLED", payload.realtime_alert_enabled ? "true" : "false");
    }
    return this.getPublicAdminStatus();
  }

  async callBotApi(method, body = {}, tokenOverride = "") {
    const token = String(tokenOverride || (await securityService.getSecretValue("ZALO_BOT_TOKEN")) || "").trim();
    if (!token) {
      throw new Error("Chưa cấu hình ZALO_BOT_TOKEN.");
    }
    if (/[\s/?#]/.test(token)) {
      throw new Error("ZALO_BOT_TOKEN không hợp lệ.");
    }

    const res = await fetch(`${ZALO_BOT_API_BASE}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
      signal: AbortSignal.timeout(35000),
    });

    const data = await res.json().catch(() => null);
    const errorCode = data?.error_code ?? data?.error;
    if (errorCode === -32) {
      await recordSystemError({
        source: "zalo_bot",
        severity: "warning",
        route: `bot-api/${method}`,
        method: "POST",
        errorCode: "-32",
        message: "Zalo Bot API rate limit (-32)",
      });
      throw new Error("Zalo Bot API vượt giới hạn tốc độ (-32). Vui lòng thử lại sau 1 phút.");
    }

    if (!res.ok || data?.ok === false) {
      const msg = data?.description || data?.message || `Zalo Bot API lỗi HTTP ${res.status}`;
      throw new Error(msg);
    }

    return data?.result !== undefined ? data.result : data;
  }

  async getMe(tokenOverride = "") {
    return this.callBotApi("getMe", {}, tokenOverride);
  }

  async getWebhookInfo(tokenOverride = "") {
    return this.callBotApi("getWebhookInfo", {}, tokenOverride);
  }

  async setWebhook({ url, secretToken, token = "" }) {
    const cleanUrl = String(url || "").trim();
    if (!/^https:\/\/.+/i.test(cleanUrl)) {
      throw new Error("Webhook URL bắt buộc phải dùng HTTPS công khai (Zalo từ chối http/localhost).");
    }
    const cleanSecret = String(secretToken || (await securityService.getSecretValue("ZALO_BOT_WEBHOOK_SECRET")) || "").trim();
    if (cleanSecret.length < 8 || cleanSecret.length > 256) {
      throw new Error("Secret Token phải có từ 8 đến 256 ký tự.");
    }
    return this.callBotApi("setWebhook", { url: cleanUrl, secret_token: cleanSecret }, token);
  }

  async deleteWebhook(tokenOverride = "") {
    return this.callBotApi("deleteWebhook", {}, tokenOverride);
  }

  async sendMessage({ chatId, text, parseMode, token = "" }) {
    const targetChatId = String(chatId || "").trim();
    if (!targetChatId) throw new Error("Thiếu chat_id người nhận.");
    const chunks = chunkMessage(text);
    const results = [];
    for (const chunk of chunks) {
      const payload = {
        chat_id: targetChatId,
        text: chunk,
        ...(parseMode ? { parse_mode: parseMode } : {}),
      };
      results.push(await this.callBotApi("sendMessage", payload, token));
    }
    return results;
  }

  async broadcastToAdmins(text) {
    const cfg = await this.getConfig({ includeSecrets: true });
    if (!cfg.enabled) {
      return { sent: 0, skipped: true, reason: "bot_disabled" };
    }
    if (!cfg.botToken) {
      throw new Error("Chưa cấu hình ZALO_BOT_TOKEN.");
    }
    if (!cfg.adminChatIds.length) {
      throw new Error("Chưa cấu hình Chat ID Admin nhận báo cáo.");
    }

    const deliveries = [];
    for (const chatId of cfg.adminChatIds) {
      try {
        await this.sendMessage({ chatId, text, token: cfg.botToken });
        deliveries.push({ chatId, ok: true });
      } catch (err) {
        deliveries.push({ chatId, ok: false, error: err?.message || "Send failed" });
        await recordSystemError({
          source: "zalo_bot",
          severity: "error",
          route: "sendMessage",
          method: "POST",
          message: err?.message || "Zalo Bot sendMessage failed",
          metadata: { chatId },
        });
      }
    }
    return {
      sent: deliveries.filter((d) => d.ok).length,
      failed: deliveries.filter((d) => !d.ok).length,
      deliveries,
    };
  }

  normalizeUpdates(result) {
    if (!result) return [];
    if (Array.isArray(result)) return result;
    if (Array.isArray(result.updates)) return result.updates;
    if (result.message || result.event_name) return [result];
    return [];
  }

  async detectRecentChats() {
    const cfg = await this.getConfig({ includeSecrets: true });
    if (!cfg.botToken) throw new Error("Chưa cấu hình ZALO_BOT_TOKEN.");
    const result = await this.callBotApi("getUpdates", { timeout: 2 }, cfg.botToken);
    const updates = this.normalizeUpdates(result);
    const seen = new Map();
    for (const item of updates) {
      const msg = item?.message || item;
      const chatId = String(msg?.chat?.id || "").trim();
      if (!chatId) continue;
      seen.set(chatId, {
        chat_id: chatId,
        chat_type: msg?.chat?.type || "PRIVATE",
        from_id: String(msg?.from?.id || ""),
        display_name: String(msg?.from?.display_name || "Người dùng Zalo"),
        last_text: String(msg?.text || "").slice(0, 80),
      });
    }
    return Array.from(seen.values());
  }

  parseCommand(rawText = "") {
    const cleaned = normalizeText(rawText).toUpperCase().replace(/^\/+/, "");
    if (!cleaned) return { action: "UNKNOWN", ids: [] };

    if (["HELP", "START", "LENH", "MENU"].includes(cleaned)) {
      return { action: "HELP", ids: [] };
    }
    if (["BAOCAO", "REPORT", "BAO CAO"].includes(cleaned)) {
      return { action: "REPORT", ids: [] };
    }
    if (["CHODUYET", "CHO DUYET", "PENDING"].includes(cleaned)) {
      return { action: "PENDING", ids: [] };
    }
    if (["LOI", "ERRORS", "ERROR"].includes(cleaned)) {
      return { action: "ERRORS", ids: [] };
    }

    const approveMatch = cleaned.match(/^(?:DUYET|APPROVE)\s+(.+)$/);
    if (approveMatch) {
      const ids = approveMatch[1]
        .split(/[\s,;]+/)
        .map((s) => Number(String(s).replace(/[^\d]/g, "")))
        .filter((n) => Number.isInteger(n) && n > 0);
      return { action: "APPROVE", ids };
    }

    const rejectMatch = cleaned.match(/^(?:TUCHOI|TU CHOI|BOQUA|BO QUA|HUY|REJECT)\s+(.+)$/);
    if (rejectMatch) {
      const ids = rejectMatch[1]
        .split(/[\s,;]+/)
        .map((s) => Number(String(s).replace(/[^\d]/g, "")))
        .filter((n) => Number.isInteger(n) && n > 0);
      return { action: "REJECT", ids };
    }

    return { action: "UNKNOWN", ids: [] };
  }

  async handleIncomingUpdate(update = {}) {
    const msg = update?.message || update;
    const messageId = String(msg?.message_id || update?.update_id || "").trim();
    if (this.rememberMessageId(messageId)) {
      return { handled: false, reason: "duplicate" };
    }

    const chatId = String(msg?.chat?.id || "").trim();
    const fromId = String(msg?.from?.id || "").trim();
    const displayName = String(msg?.from?.display_name || "Admin").trim();
    const text = String(msg?.text || "").trim();
    if (!chatId || !text) {
      return { handled: false, reason: "empty_message" };
    }

    const cfg = await this.getConfig({ includeSecrets: true });
    if (!cfg.adminChatIds.length) {
      await this.sendMessage({
        chatId,
        token: cfg.botToken,
        text: [
          "👋 Bot đã nhận tin nhắn của bạn, nhưng chưa có Chat ID nào được cấp quyền Admin.",
          `• Chat ID của bạn: ${chatId}`,
          `• User ID: ${fromId || chatId}`,
          "Hãy dán Chat ID này vào Admin Web → Kết nối & Tích hợp → Quản lý Bot Zalo & AI để bật quyền duyệt.",
        ].join("\n"),
      }).catch(() => {});
      return { handled: true, onboarding: true, chatId, fromId };
    }

    const isAllowed = cfg.adminChatIds.includes(chatId) || (fromId && cfg.adminChatIds.includes(fromId));
    if (!isAllowed) {
      await securityService.recordEvent({
        event_type: "zalo_bot.unauthorized_sender",
        category: "integrations",
        severity: "warning",
        route: "/api/zalo-bot/webhook",
        method: "BOT",
        identifier: fromId || chatId,
        metadata: { chatId, fromId, displayName },
      });
      return { handled: false, reason: "unauthorized" };
    }

    const cmd = this.parseCommand(text);
    const aiMonitorService = require("./aiMonitor.service");
    const actor = `${displayName} (${fromId || chatId})`;

    if (cmd.action === "HELP") {
      await this.sendMessage({
        chatId,
        token: cfg.botToken,
        text: [
          "🤖 LỆNH QUẢN LÝ BOT THU BÙI",
          "• BAOCAO — Tạo & gửi báo cáo lỗi + chiến lược hôm nay",
          "• CHODUYET — Xem các đề xuất AI đang chờ bạn duyệt",
          "• LOI — Xem 5 lỗi hệ thống gần nhất (24h)",
          "• DUYET 12 hoặc DUYET 12,13 — Duyệt & thực thi đề xuất",
          "• TUCHOI 12 — Từ chối đề xuất",
        ].join("\n"),
      });
      return { handled: true, command: "HELP" };
    }

    if (cmd.action === "REPORT") {
      const report = await aiMonitorService.generateDailyReportAndProposals({
        triggerType: "manual_bot",
        sendToBot: false,
      });
      await this.sendMessage({ chatId, token: cfg.botToken, text: report.formattedMessage });
      return { handled: true, command: "REPORT", reportId: report.log.id };
    }

    if (cmd.action === "PENDING") {
      const list = await aiMonitorService.listPendingProposals();
      if (!list.length) {
        await this.sendMessage({ chatId, token: cfg.botToken, text: "✅ Hiện không có đề xuất nào đang chờ duyệt." });
      } else {
        const lines = list.map((p) => `• [#${p.id}] (${p.category}) ${p.title}\n  ${p.summary}`);
        await this.sendMessage({
          chatId,
          token: cfg.botToken,
          text: `📋 ĐỀ XUẤT CHỜ DUYỆT (${list.length}):\n${lines.join("\n")}\n\n👉 Nhắn: DUYET <mã> hoặc TUCHOI <mã>`,
        });
      }
      return { handled: true, command: "PENDING", count: list.length };
    }

    if (cmd.action === "ERRORS") {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const errors = await SystemErrorLog.findAll({
        where: { occurred_at: { [Op.gte]: since } },
        order: [["occurred_at", "DESC"]],
        limit: 5,
      });
      if (!errors.length) {
        await this.sendMessage({ chatId, token: cfg.botToken, text: "✅ 24h qua không ghi nhận lỗi hệ thống nào." });
      } else {
        const lines = errors.map(
          (e) => `• [${e.source}/${e.severity}] ${e.route || ""} — ${String(e.message || "").slice(0, 120)}`,
        );
        await this.sendMessage({ chatId, token: cfg.botToken, text: `🚨 5 LỖI GẦN NHẤT (24H):\n${lines.join("\n")}` });
      }
      return { handled: true, command: "ERRORS", count: errors.length };
    }

    if (cmd.action === "APPROVE") {
      if (!cmd.ids.length) {
        await this.sendMessage({ chatId, token: cfg.botToken, text: "⚠️ Cú pháp đúng: DUYET <mã số> (VD: DUYET 12)" });
        return { handled: true, command: "APPROVE", count: 0 };
      }
      const replies = [];
      for (const id of cmd.ids) {
        try {
          const res = await aiMonitorService.approveProposal(id, { source: "zalo_bot", decidedBy: actor });
          replies.push(`✅ [#${id}] Đã duyệt & thực thi: ${res.message}`);
        } catch (err) {
          replies.push(`❌ [#${id}] Không thể duyệt: ${err?.message || "Lỗi"}`);
        }
      }
      await this.sendMessage({ chatId, token: cfg.botToken, text: replies.join("\n") });
      return { handled: true, command: "APPROVE", ids: cmd.ids };
    }

    if (cmd.action === "REJECT") {
      if (!cmd.ids.length) {
        await this.sendMessage({ chatId, token: cfg.botToken, text: "⚠️ Cú pháp đúng: TUCHOI <mã số> (VD: TUCHOI 12)" });
        return { handled: true, command: "REJECT", count: 0 };
      }
      const replies = [];
      for (const id of cmd.ids) {
        try {
          await aiMonitorService.rejectProposal(id, { source: "zalo_bot", decidedBy: actor });
          replies.push(`🗑️ [#${id}] Đã từ chối đề xuất.`);
        } catch (err) {
          replies.push(`❌ [#${id}] Không thể từ chối: ${err?.message || "Lỗi"}`);
        }
      }
      await this.sendMessage({ chatId, token: cfg.botToken, text: replies.join("\n") });
      return { handled: true, command: "REJECT", ids: cmd.ids };
    }

    await this.sendMessage({
      chatId,
      token: cfg.botToken,
      text: "🤖 Không rõ lệnh. Nhắn HELP để xem các lệnh: BAOCAO, CHODUYET, LOI, DUYET <mã>, TUCHOI <mã>.",
    });
    return { handled: true, command: "UNKNOWN" };
  }

  async pollOnce() {
    if (this._isPolling) return;
    this._isPolling = true;
    try {
      const cfg = await this.getConfig({ includeSecrets: true });
      if (!cfg.enabled || cfg.mode !== "polling" || !cfg.botToken) return;
      const result = await this.callBotApi("getUpdates", { timeout: 10 }, cfg.botToken);
      const updates = this.normalizeUpdates(result);
      for (const update of updates) {
        await this.handleIncomingUpdate(update);
      }
    } catch (err) {
      await recordSystemError({
        source: "zalo_bot",
        severity: "warning",
        route: "polling/getUpdates",
        method: "POST",
        message: err?.message || "Polling getUpdates failed",
      });
    } finally {
      this._isPolling = false;
    }
  }
}

module.exports = new ZaloBotService();
