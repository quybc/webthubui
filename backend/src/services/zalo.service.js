const { SystemSetting } = require("../models");
const templateBindingRepository = require("../repositories/messageTemplateBinding.repository");
const zaloTriggerLogRepository = require("../repositories/zaloTriggerLog.repository");
const zaloCampaignRunRepository = require("../repositories/zaloCampaignRun.repository");
const { normalizeVietnamesePhone } = require("../utils/phone");
const securityService = require("./security.service");
const { recordSystemError } = require("./errorLog.service");

/**
 * Zalo Integration Service
 */
class ZaloService {
  normalizeText(value = "") {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .trim();
  }

  normalizeTemplateStatus(item = {}) {
    const raw = this.normalizeText(
      item.status ??
      item.template_status ??
      item.state ??
      item.approval_status ??
      item.review_status ??
      item.status_name ??
      "",
    );
    const numeric = Number(item.status ?? item.template_status ?? item.state);

    if (["approved", "approve", "enabled", "enable", "active", "success", "valid", "da duyet"].includes(raw)) {
      return "approved";
    }
    if ([1, 2].includes(numeric)) {
      return "approved";
    }
    if (raw.includes("reject") || raw.includes("tu choi") || raw.includes("fail")) {
      return "rejected";
    }
    if (raw.includes("lock") || raw.includes("khoa") || raw.includes("block")) {
      return "locked";
    }
    if (raw.includes("draft") || raw.includes("nhap")) {
      return "draft";
    }
    return "pending";
  }

  normalizeTemplateCategory(item = {}) {
    const raw = this.normalizeText(
      item.category ??
      item.template_type ??
      item.type ??
      item.template_tag ??
      item.tag ??
      item.name ??
      item.templateName ??
      item.template_name ??
      "",
    );

    if (raw.includes("otp") || raw.includes("password") || raw.includes("mat khau")) return "otp";
    if (raw.includes("voucher") || raw.includes("coupon") || raw.includes("khuyen mai")) return "voucher";
    if (raw.includes("campaign") || raw.includes("chien dich")) return "campaign";
    if (raw.includes("point") || raw.includes("diem") || raw.includes("tich luy")) return "loyalty";
    return "order";
  }

  extractTemplateVariables(item = {}) {
    const candidates = [
      item.variables,
      item.params,
      item.list_params,
      item.listParams,
      item.template_params,
      item.templateParams,
      item.template_data,
      item.templateData,
      item.data,
    ];
    const names = new Set();

    const addName = (value) => {
      if (!value) return;
      const raw =
        typeof value === "string"
          ? value
          : value.name ?? value.key ?? value.param_name ?? value.paramName ?? value.variable ?? value.field ?? "";
      const name = String(raw || "").replace(/[{}]/g, "").trim();
      if (name) names.add(name);
    };

    candidates.forEach((candidate) => {
      if (Array.isArray(candidate)) {
        candidate.forEach(addName);
      } else if (candidate && typeof candidate === "object") {
        Object.keys(candidate).forEach(addName);
      }
    });

    const textCandidates = [item.preview, item.content, item.template_preview, item.template_content, item.message, item.template_text];
    textCandidates.forEach((text) => {
      String(text || "").replace(/{{\s*([^}]+)\s*}}/g, (_, name) => {
        addName(name);
        return "";
      });
    });

    return Array.from(names);
  }

  normalizeTemplateItem(item = {}) {
    const templateId =
      item.templateId ??
      item.template_id ??
      item.zns_template_id ??
      item.id ??
      item.templateID ??
      "";

    const templateName =
      item.templateName ??
      item.template_name ??
      item.name ??
      item.title ??
      item.template_title ??
      `Template ${templateId || ""}`.trim();

    return {
      templateId: String(templateId || ""),
      templateName: String(templateName || ""),
      status: this.normalizeTemplateStatus(item),
      rawStatus: String(item.status ?? item.template_status ?? item.state ?? item.approval_status ?? ""),
      category: this.normalizeTemplateCategory(item),
      variables: this.extractTemplateVariables(item),
      lastSyncedAt: new Date().toISOString(),
      preview:
        item.preview ??
        item.content ??
        item.template_preview ??
        item.template_content ??
        item.message ??
        item.template_text ??
        item.template_data ??
        "",
      raw: item,
    };
  }

  normalizeTemplateList(payload) {
    const candidates = [
      payload?.data,
      payload?.data?.items,
      payload?.data?.templates,
      payload?.data?.list,
      payload?.items,
      payload?.templates,
      payload?.list,
    ];

    const firstArray = candidates.find((value) => Array.isArray(value));
    if (!Array.isArray(firstArray)) {
      return [];
    }

    return firstArray
      .map((item) => this.normalizeTemplateItem(item))
      .filter((item) => item.templateId);
  }

  parseJson(value, fallback = {}) {
    try {
      return JSON.parse(String(value || ""));
    } catch (err) {
      return fallback;
    }
  }

  resolvePath(source, path) {
    if (!path) return undefined;
    const chunks = String(path).split(".");
    let current = source;
    for (const key of chunks) {
      if (current === null || current === undefined) return undefined;
      current = current[key];
    }
    return current;
  }

  async listBindings() {
    return templateBindingRepository.list();
  }

  async listActivity(limit = 20) {
    const [triggerLogs, campaignRuns] = await Promise.all([
      zaloTriggerLogRepository.listRecent(limit),
      zaloCampaignRunRepository.listRecent(limit),
    ]);

    return {
      trigger_logs: triggerLogs,
      campaign_runs: campaignRuns,
    };
  }

  async listLogs(filters = {}) {
    return zaloTriggerLogRepository.listFiltered(filters);
  }

  async getStats(filters = {}) {
    return zaloTriggerLogRepository.getStats(filters);
  }

  async saveBinding(payload) {
    return templateBindingRepository.upsert(payload);
  }

  buildWorkflowStatus({ code, title, binding, templateId, required = true, autoRequired = false }) {
    const issues = [];
    if (!templateId) issues.push("missing_template_id");
    if (!binding) issues.push("missing_binding");
    if (binding && !binding.is_active) issues.push("binding_inactive");
    if (autoRequired && binding && !binding.is_auto_enabled) issues.push("auto_disabled");
    if (required && !binding?.zalo_template_id && templateId) issues.push("binding_missing_template_map");

    return {
      code,
      title,
      template_id: templateId || binding?.zalo_template_id || "",
      binding_code: binding?.code || code,
      binding_name: binding?.name || title,
      is_binding_present: Boolean(binding),
      is_active: Boolean(binding?.is_active),
      is_auto_enabled: Boolean(binding?.is_auto_enabled),
      ready: issues.length === 0,
      issues,
    };
  }

  async deleteBinding(code) {
    return templateBindingRepository.removeByCode(code);
  }

  async getBinding(code) {
    return templateBindingRepository.findByCode(code);
  }

  async previewBindingPayload({ code, customer = {}, context = {} }) {
    const binding = await this.getBinding(code);
    if (!binding || !binding.is_active) {
      throw new Error("Không tìm thấy template binding đang hoạt động");
    }

    const defaults = binding.default_values || {};
    const mapping = binding.variable_mapping || {};
    const payload = { ...defaults };

    for (const [templateKey, sourcePath] of Object.entries(mapping)) {
      const value =
        this.resolvePath({ customer, context }, sourcePath) ??
        this.resolvePath(customer, sourcePath) ??
        this.resolvePath(context, sourcePath);

      if (value !== undefined && value !== null && value !== "") {
        payload[templateKey] = value;
      }
    }

    return {
      binding,
      template_id: binding.zalo_template_id,
      payload,
    };
  }

  getPointsDivisor(config = {}) {
    const divisor = Number(config.ZALO_POINTS_DIVISOR || 1000);
    return divisor > 0 ? divisor : 1000;
  }

  calculatePoints(amount, config = {}) {
    const safeAmount = Math.max(0, Number(amount || 0));
    const divisor = this.getPointsDivisor(config);
    return Math.floor(safeAmount / divisor);
  }

  /**
   * Helper to fetch Zalo configuration keys from Database
   */
  async getZaloConfig() {
    const keys = [
      "ZALO_APP_ID",
      "ZALO_APP_SECRET",
      "ZALO_OA_ID",
      "ZALO_ACCESS_TOKEN",
      "ZALO_REFRESH_TOKEN",
      "ZALO_TOKEN_EXPIRES_AT",
      "ZALO_TEMPLATE_ID_OTP",
      "ZALO_TEMPLATE_ID_ORDER_SUCCESS",
      "ZALO_NOTIFY_ON_ORDER_SUCCESS",
      "ZALO_MODE_DEVELOPMENT",
      "ZALO_DEV_TEST_PHONES",
      "ZALO_POINTS_DIVISOR",
    ];

    const settings = await SystemSetting.findAll({ where: { key: keys } });
    const config = {};
    settings.forEach((s) => {
      config[s.key] = s.value;
    });

    const secretKeys = ["ZALO_APP_SECRET", "ZALO_ACCESS_TOKEN", "ZALO_REFRESH_TOKEN"];
    await Promise.all(secretKeys.map(async (key) => {
      const value = await securityService.getSecretValue(key);
      if (value) config[key] = value;
    }));

    return config;
  }

  async getSetupOverview() {
    const [config, bindings, secrets] = await Promise.all([
      this.getZaloConfig(),
      this.listBindings(),
      securityService.listSecrets(),
    ]);

    const secretMap = Object.fromEntries(secrets.map((item) => [item.key, item]));
    const otpBinding = bindings.find((item) => item.code === "forgot_password_otp") || null;
    const deliveryBinding = bindings.find((item) => item.code === "delivery_completed_points") || null;
    const orderSuccessBinding = bindings.find((item) => item.code === "order_success") || null;

    const workflows = [
      this.buildWorkflowStatus({
        code: "forgot_password_otp",
        title: "Quen mat khau qua Zalo OTP",
        binding: otpBinding,
        templateId: otpBinding?.zalo_template_id || config.ZALO_TEMPLATE_ID_OTP,
        autoRequired: true,
      }),
      this.buildWorkflowStatus({
        code: "delivery_completed_points",
        title: "Da giao hang + tich diem",
        binding: deliveryBinding,
        templateId: deliveryBinding?.zalo_template_id || "",
        autoRequired: true,
      }),
      this.buildWorkflowStatus({
        code: "order_success",
        title: "Thong bao don hang thanh cong",
        binding: orderSuccessBinding,
        templateId: orderSuccessBinding?.zalo_template_id || config.ZALO_TEMPLATE_ID_ORDER_SUCCESS,
        autoRequired: config.ZALO_NOTIFY_ON_ORDER_SUCCESS === "true",
      }),
    ];

    const recommendations = [];
    if (!config.ZALO_APP_ID) recommendations.push("Thieu ZALO_APP_ID.");
    if (!secretMap.ZALO_ACCESS_TOKEN?.is_set) recommendations.push("Thieu ZALO_ACCESS_TOKEN.");
    if (!config.ZALO_DEV_TEST_PHONES) recommendations.push("Chua cau hinh so admin test cho development mode.");
    if (config.ZALO_MODE_DEVELOPMENT !== "false") recommendations.push("Dang o development mode, chi gui toi so admin test.");
    workflows.filter((item) => !item.ready).forEach((item) => {
      recommendations.push(`Workflow ${item.title} chua ready.`);
    });

    return {
      connection: {
        app_id_set: Boolean(config.ZALO_APP_ID),
        access_token_set: Boolean(secretMap.ZALO_ACCESS_TOKEN?.is_set),
        refresh_token_set: Boolean(secretMap.ZALO_REFRESH_TOKEN?.is_set),
        app_secret_set: Boolean(secretMap.ZALO_APP_SECRET?.is_set),
        mode: config.ZALO_MODE_DEVELOPMENT === "false" ? "production" : "development",
        dev_test_phones: this.parseDevTestPhones(config.ZALO_DEV_TEST_PHONES || ""),
        points_divisor: Number(config.ZALO_POINTS_DIVISOR || 1000),
      },
      secrets: {
        access_token: secretMap.ZALO_ACCESS_TOKEN || null,
        refresh_token: secretMap.ZALO_REFRESH_TOKEN || null,
        app_secret: secretMap.ZALO_APP_SECRET || null,
      },
      bindings,
      workflows,
      recommendations,
    };
  }

  async applyStandardSetup(payload = {}) {
    const mode = String(payload.mode || "development") === "production" ? "false" : "true";
    await this.saveManyConfig({
      ZALO_APP_ID: String(payload.app_id || "").trim(),
      ZALO_TEMPLATE_ID_OTP: String(payload.otp_template_id || "").trim(),
      ZALO_TEMPLATE_ID_ORDER_SUCCESS: String(payload.order_success_template_id || "").trim(),
      ZALO_NOTIFY_ON_ORDER_SUCCESS: String(Boolean(payload.enable_order_success)),
      ZALO_MODE_DEVELOPMENT: mode,
      ZALO_DEV_TEST_PHONES: String(payload.dev_test_phones || "").trim(),
      ZALO_POINTS_DIVISOR: String(payload.points_divisor || "1000").trim() || "1000",
    });

    await this.saveBinding({
      code: "forgot_password_otp",
      name: "OTP quen mat khau",
      category: "transactional",
      trigger_type: "otp",
      zalo_template_id: String(payload.otp_template_id || "").trim(),
      description: "Template ZBS dung cho OTP quen mat khau.",
      send_mode: mode === "false" ? "production" : "development",
      is_auto_enabled: true,
      variable_mapping: {
        otp: "context.otp",
        code: "context.code",
        otp_code: "context.otp_code",
        expiry_minutes: "context.expiry_minutes",
      },
      default_values: {},
      is_active: Boolean(String(payload.otp_template_id || "").trim()),
    });

    await this.saveBinding({
      code: "delivery_completed_points",
      name: "Da giao hang + nhan diem",
      category: "transactional",
      trigger_type: "delivery_completed",
      zalo_template_id: String(payload.delivery_template_id || "").trim(),
      description: "Template tu dong khi don hang hoan tat, kem so diem nhan duoc.",
      send_mode: mode === "false" ? "production" : "development",
      is_auto_enabled: Boolean(payload.enable_delivery_completed),
      variable_mapping: {
        customer_name: "context.customer_name",
        customer_code: "context.customer_code",
        order_code: "context.order_code",
        order_date: "context.order_date",
        price: "context.price",
        point: "context.point",
        total_point: "context.total_point",
        note: "context.note",
      },
      default_values: {
        note: "Cam on ban da mua hang tai SHOP THU BUI.",
      },
      is_active: Boolean(String(payload.delivery_template_id || "").trim()),
    });

    await this.saveBinding({
      code: "order_success",
      name: "Thong bao don hang thanh cong",
      category: "transactional",
      trigger_type: "transactional",
      zalo_template_id: String(payload.order_success_template_id || "").trim(),
      description: "Template thong bao don hang thanh cong.",
      send_mode: mode === "false" ? "production" : "development",
      is_auto_enabled: Boolean(payload.enable_order_success),
      variable_mapping: {
        order_code: "context.order_code",
        customer_name: "context.customer_name",
        total_amount: "context.total_amount",
        order_date: "context.order_date",
      },
      default_values: {},
      is_active: Boolean(String(payload.order_success_template_id || "").trim()),
    });

    return this.getSetupOverview();
  }

  async saveManyConfig(entries = {}) {
    for (const [key, value] of Object.entries(entries)) {
      await this.saveConfigKey(key, value);
    }
  }

  /**
   * Helper to save configuration key
   */
  async saveConfigKey(key, value) {
    if (["ZALO_APP_SECRET", "ZALO_ACCESS_TOKEN", "ZALO_REFRESH_TOKEN"].includes(key)) {
      await securityService.upsertSecret(key, value);
      return;
    }
    const [setting] = await SystemSetting.findOrCreate({
      where: { key },
      defaults: { value: String(value) },
    });
    if (setting) {
      setting.value = String(value);
      await setting.save();
    }
  }

  /**
   * Refresh Zalo Access Token if expired or near expiry
   */
  async refreshAccessTokenIfNeeded(config) {
    const appId = config.ZALO_APP_ID;
    const appSecret = config.ZALO_APP_SECRET;
    const refreshToken = config.ZALO_REFRESH_TOKEN;
    const expiresAt = Number(config.ZALO_TOKEN_EXPIRES_AT || 0);

    if (!appId || !appSecret || !refreshToken) {
      console.warn("[ZALO] Missing APP_ID, APP_SECRET, or REFRESH_TOKEN. Cannot refresh token.");
      return config.ZALO_ACCESS_TOKEN;
    }

    // Refresh if expired or expiring within 5 minutes
    if (Date.now() + 5 * 60 * 1000 > expiresAt) {
      if (!this._refreshPromise) {
        console.log("[ZALO] Access token expired or near expiry. Refreshing...");
        this._refreshPromise = (async () => {
          try {
            const response = await fetch("https://oauth.zaloapp.com/v4/oa/access_token", {
              method: "POST",
              headers: {
                "secret_key": appSecret,
                "Content-Type": "application/x-www-form-urlencoded",
              },
              body: new URLSearchParams({
                refresh_token: refreshToken,
                app_id: appId,
                grant_type: "refresh_token",
              }).toString(),
            });

            const data = await response.json();
            if (data.error) {
              console.error("[ZALO] Error refreshing token:", data);
              throw new Error(data.error_description || data.message || "Failed to refresh Zalo access token");
            }

            const newAccessToken = data.access_token;
            const newRefreshToken = data.refresh_token;
            const newExpiresIn = Number(data.expires_in || 90000); // typically 25 hours
            const newExpiresAt = Date.now() + (newExpiresIn - 300) * 1000; // 5 mins buffer

            await this.saveConfigKey("ZALO_ACCESS_TOKEN", newAccessToken);
            await this.saveConfigKey("ZALO_REFRESH_TOKEN", newRefreshToken);
            await this.saveConfigKey("ZALO_TOKEN_EXPIRES_AT", String(newExpiresAt));

            console.log("[ZALO] Token refreshed successfully.");
            return {
              accessToken: newAccessToken,
              refreshToken: newRefreshToken,
              expiresAt: String(newExpiresAt),
            };
          } catch (err) {
            console.error("[ZALO] Token refresh request failed:", err);
            await recordSystemError({
              source: "zalo_token",
              severity: "critical",
              route: "oauth.zaloapp.com/v4/oa/access_token",
              method: "POST",
              errorCode: "ZALO_REFRESH_FAILED",
              message: err?.message || "Failed to refresh Zalo access token",
            });
            return null;
          } finally {
            this._refreshPromise = null;
          }
        })();
      }

      const refreshed = await this._refreshPromise;
      if (refreshed) {
        config.ZALO_ACCESS_TOKEN = refreshed.accessToken;
        config.ZALO_REFRESH_TOKEN = refreshed.refreshToken;
        config.ZALO_TOKEN_EXPIRES_AT = refreshed.expiresAt;
      }
    }

    return config.ZALO_ACCESS_TOKEN;
  }

  /**
   * Format phone number to Zalo format (Vietnamese country code 84)
   * Example: 0912345678 -> 84912345678
   */
  formatPhone(phone) {
    return normalizeVietnamesePhone(phone);
  }

  parseDevTestPhones(value = "") {
    return String(value || "")
      .split(/[\s,;]+/)
      .map((phone) => this.formatPhone(phone))
      .filter(Boolean);
  }

  assertDevelopmentRecipientAllowed({ phone, formattedPhone, config }) {
    const allowedPhones = this.parseDevTestPhones(config.ZALO_DEV_TEST_PHONES);
    if (!allowedPhones.length) {
      return {
        allowed: false,
        message: "Chưa cấu hình ZALO_DEV_TEST_PHONES. Development mode chỉ được gửi tới số quản trị viên app/OA.",
        allowedPhones,
      };
    }
    if (!allowedPhones.includes(formattedPhone)) {
      return {
        allowed: false,
        message: `Số ${phone} không nằm trong danh sách admin test. Theo Zalo, development mode chỉ hỗ trợ gửi tới quản trị viên app hoặc OA.`,
        allowedPhones,
      };
    }
    return { allowed: true, allowedPhones };
  }

  /**
   * Send generic ZNS Template Notification
   */
  async sendZnsNotification(phone, templateId, templateData, options = {}) {
    const formattedPhone = this.formatPhone(phone);
    if (!formattedPhone) {
      throw new Error("Invalid phone number");
    }

    const config = await this.getZaloConfig();
    let accessToken = await this.refreshAccessTokenIfNeeded(config);
    const shouldUseDevelopmentMode =
      typeof options.forceDevelopmentMode === "boolean"
        ? options.forceDevelopmentMode
        : config.ZALO_MODE_DEVELOPMENT === "true";
    const mode = shouldUseDevelopmentMode ? "development" : "production";
    const trackingId = options.trackingId || "zns_track_" + Date.now();

    if (shouldUseDevelopmentMode) {
      const guard = this.assertDevelopmentRecipientAllowed({ phone, formattedPhone, config });
      if (!guard.allowed) {
        return {
          success: false,
          blocked: true,
          mode,
          formattedPhone,
          template_id: templateId,
          tracking_id: trackingId,
          message: guard.message,
          allowedPhones: guard.allowedPhones,
        };
      }
    }

    if (!accessToken) {
      console.warn("[ZALO_STUB] Missing Access Token. Logging ZNS notification:", {
        phone: formattedPhone,
        templateId,
        templateData,
      });
      return {
        success: false,
        stub: true,
        mode,
        formattedPhone,
        template_id: templateId,
        tracking_id: trackingId,
        message: "Missing Zalo token configuration",
      };
    }

    const executeSend = async (token) => {
      const payload = {
        phone: formattedPhone,
        template_id: templateId,
        template_data: templateData,
        tracking_id: trackingId,
      };

      if (shouldUseDevelopmentMode) {
        payload.mode = "development";
      }

      const response = await fetch("https://business.openapi.zalo.me/message/template", {
        method: "POST",
        headers: {
          "access_token": token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      return response.json();
    };

    try {
      let result = await executeSend(accessToken);

      // Handle token expired error (-216 or similar) by refreshing and retrying once
      if (result.error === -216 || result.error === 453 || (result.message && result.message.toLowerCase().includes("token"))) {
        console.log("[ZALO] Token expired error returned from ZNS API. Retrying token refresh...");
        // Force refresh by setting expiration time to 0
        config.ZALO_TOKEN_EXPIRES_AT = "0";
        accessToken = await this.refreshAccessTokenIfNeeded(config);
        if (accessToken) {
          result = await executeSend(accessToken);
        }
      }

      if (result.error !== 0) {
        console.error("[ZALO] ZNS API error response:", result);
        return {
          success: false,
          mode,
          formattedPhone,
          template_id: templateId,
          tracking_id: trackingId,
          msg_id: result?.data?.msg_id || null,
          error: result.error,
          message: result.message,
          zalo_error: result.error,
          zalo_message: result.message,
          data: result.data || null,
        };
      }

      console.log("[ZALO] ZNS Notification sent successfully:", result);
      return {
        success: true,
        mode,
        formattedPhone,
        template_id: templateId,
        tracking_id: trackingId,
        msg_id: result?.data?.msg_id || null,
        data: result,
        zalo_error: result.error,
        zalo_message: result.message,
      };
    } catch (err) {
      console.error("[ZALO] ZNS API call failed:", err);
      return {
        success: false,
        mode,
        formattedPhone,
        template_id: templateId,
        tracking_id: trackingId,
        error: err.message,
        message: err.message,
      };
    }
  }

  /**
   * Send OTP via Zalo ZNS
   */
  async sendOtpZns(phone, otpCode, options = {}) {
    const purpose = String(options.purpose || "forgot_password");
    const expiryMinutes = Number(options.expiresInMinutes || 5);
    const sourceEventKey = `OTP:${purpose}:${phone}:${Date.now()}`;
    let log = null;
    const otpBinding = await this.getBinding("forgot_password_otp");
    if (otpBinding?.is_active) {
      const preview = await this.previewBindingPayload({
        code: "forgot_password_otp",
        customer: { phone },
        context: {
          otp_code: otpCode,
          otp: otpCode,
          code: otpCode,
          expiry_minutes: expiryMinutes,
        },
      });
      log = await zaloTriggerLogRepository.create({
        source: "WEB",
        source_event_key: sourceEventKey,
        trigger_code: purpose,
        template_binding_code: preview.binding.code,
        template_id: preview.template_id,
        tracking_id: null,
        msg_id: null,
        phone,
        customer_name: null,
        payload: preview.payload,
        status: "pending",
      });
      const result = await this.sendZnsNotification(phone, preview.template_id, preview.payload, {
        trackingId: `otp_${purpose}_${log.id}_${Date.now()}`,
      });
      await zaloTriggerLogRepository.updateById(log.id, {
        status: result.success ? "sent" : result.stub ? "stub" : result.blocked ? "blocked" : "failed",
        tracking_id: result.tracking_id || null,
        msg_id: result.msg_id || result.data?.msg_id || null,
        response_data: result,
        error_message: result.success || result.stub ? null : result.message || result.error || "Send failed",
        sent_at: result.success || result.stub ? new Date() : null,
      });
      return { ...result, log_id: log.id, payload: preview.payload };
    }

    const config = await this.getZaloConfig();
    const templateId = config.ZALO_TEMPLATE_ID_OTP;

    if (!templateId) {
      console.log(`[ZALO_OTP_STUB] Gửi OTP ${otpCode} tới số ${phone} (Chưa cấu hình ZALO_TEMPLATE_ID_OTP)`);
      return { success: false, stub: true, otpCode, purpose };
    }

    // Adapt these parameters to match your specific ZNS template requirements.
    // Standard Zalo OTP templates usually accept parameters like "otp", "code", "otp_code", etc.
    const templateData = {
      otp: otpCode,
      code: otpCode,
      otp_code: otpCode,
      expiry_minutes: expiryMinutes,
    };
    log = await zaloTriggerLogRepository.create({
      source: "WEB",
      source_event_key: sourceEventKey,
      trigger_code: purpose,
      template_binding_code: "forgot_password_otp",
      template_id: templateId,
      tracking_id: null,
      msg_id: null,
      phone,
      customer_name: null,
      payload: templateData,
      status: "pending",
    });
    const result = await this.sendZnsNotification(phone, templateId, templateData, {
      trackingId: `otp_${purpose}_${log.id}_${Date.now()}`,
    });
    await zaloTriggerLogRepository.updateById(log.id, {
      status: result.success ? "sent" : result.stub ? "stub" : result.blocked ? "blocked" : "failed",
      tracking_id: result.tracking_id || null,
      msg_id: result.msg_id || result.data?.msg_id || null,
      response_data: result,
      error_message: result.success || result.stub ? null : result.message || result.error || "Send failed",
      sent_at: result.success || result.stub ? new Date() : null,
    });
    return { ...result, log_id: log.id, payload: templateData };
  }

  /**
   * Send Order Confirmation Notification
   */
  async sendOrderNotification(order) {
    const config = await this.getZaloConfig();
    if (config.ZALO_NOTIFY_ON_ORDER_SUCCESS !== "true") {
      console.log("[ZALO] Order success notification is disabled.");
      return { success: false, message: "Notification disabled" };
    }

    const templateId = config.ZALO_TEMPLATE_ID_ORDER_SUCCESS;
    if (!templateId) {
      console.warn("[ZALO] Missing ZALO_TEMPLATE_ID_ORDER_SUCCESS configuration.");
      return { success: false, message: "Missing template ID" };
    }

    const phone = order.User?.Profile?.phone;
    if (!phone) {
      console.warn(`[ZALO] No phone number associated with Order ID ${order.id}. Cannot send notification.`);
      return { success: false, message: "Missing phone number" };
    }

    const orderBinding = await this.getBinding("order_success");
    if (orderBinding?.is_active) {
      const preview = await this.previewBindingPayload({
        code: "order_success",
        customer: {
          phone,
          full_name: order.User?.Profile?.full_name || "Khách hàng",
          email: order.User?.email || "",
        },
        context: {
          order_code: String(order.id),
          customer_name: order.User?.Profile?.full_name || "Khách hàng",
          total_amount: String(Math.round(Number(order.total_amount))),
          order_date: new Date(order.createdAt).toLocaleDateString("vi-VN"),
        },
      });
      return this.sendZnsNotification(phone, preview.template_id, preview.payload);
    }

    const templateData = {
      order_code: String(order.id),
      customer_name: order.User?.Profile?.full_name || "Khách hàng",
      total_amount: String(Math.round(Number(order.total_amount))),
      order_date: new Date(order.createdAt).toLocaleDateString("vi-VN"),
    };

    return this.sendZnsNotification(phone, templateId, templateData);
  }

  async sendBindingMessage({ code, phone, customer = {}, context = {} }) {
    const preview = await this.previewBindingPayload({ code, customer, context });
    return this.sendZnsNotification(phone, preview.template_id, preview.payload);
  }

  async testTemplate({ phone, template_id, payload = {}, mode }) {
    if (!template_id) {
      throw new Error("template_id is required");
    }
    return this.sendZnsNotification(phone, template_id, payload, {
      forceDevelopmentMode: mode === "development",
    });
  }

  async testTrigger({ binding_code, phone, runtime_context = {}, mode = "development" }) {
    if (!binding_code) throw new Error("binding_code is required");
    const preview = await this.previewBindingPayload({
      code: binding_code,
      customer: {
        phone,
        full_name: runtime_context.customer_name || "Dev Test",
      },
      context: runtime_context,
    });
    const sourceEventKey = `DEV_TEST:${binding_code}:${Date.now()}`;
    const log = await zaloTriggerLogRepository.create({
      source: "DEV_TEST",
      source_event_key: sourceEventKey,
      trigger_code: binding_code,
      template_binding_code: preview.binding.code,
      template_id: preview.template_id,
      tracking_id: null,
      msg_id: null,
      order_code: runtime_context.order_code || null,
      phone,
      customer_name: runtime_context.customer_name || null,
      payload: preview.payload,
      status: "pending",
    });
    const result = await this.sendZnsNotification(phone, preview.template_id, preview.payload, {
      forceDevelopmentMode: mode === "development",
      trackingId: `dev_trigger_${log.id}_${Date.now()}`,
    });
    await zaloTriggerLogRepository.updateById(log.id, {
      status: result.success ? "sent" : result.stub ? "stub" : result.blocked ? "blocked" : "failed",
      tracking_id: result.tracking_id || null,
      msg_id: result.msg_id || result.data?.msg_id || null,
      response_data: result,
      error_message: result.success || result.stub ? null : result.message || result.error || "Send failed",
      sent_at: result.success || result.stub ? new Date() : null,
    });
    return {
      ...result,
      log_id: log.id,
      payload: preview.payload,
    };
  }

  async sendDeliveryCompletedMessage({
    source = "WEB",
    source_event_key,
    order_code,
    phone,
    customer_name,
    customer_code,
    order_date,
    price,
    point: providedPoint,
    total_point,
    note,
  }) {
    if (!source_event_key) throw new Error("source_event_key is required");

    const existing = await zaloTriggerLogRepository.findBySourceEventKey(source_event_key);
    if (existing && existing.status === "sent") {
      return { success: true, skipped: true, message: "Delivery completed trigger already sent" };
    }

    const binding = await this.getBinding("delivery_completed_points");
    if (!binding || !binding.is_active || !binding.is_auto_enabled) {
      return { success: false, skipped: true, message: "Delivery completed trigger disabled" };
    }

    const config = await this.getZaloConfig();
    const point = providedPoint !== undefined && Number.isFinite(Number(providedPoint))
      ? Math.max(0, Number(providedPoint))
      : this.calculatePoints(price, config);
    const payloadContext = {
      customer_name: customer_name || "Khach hang",
      customer_code: customer_code || "",
      order_code: String(order_code || ""),
      order_date: order_date || new Date().toLocaleDateString("vi-VN"),
      price: Math.round(Number(price || 0)),
      point,
      total_point: Math.max(0, Number(total_point || 0)),
      note: String(note || "Cảm ơn quý khách!").slice(0, 25),
    };

    const preview = await this.previewBindingPayload({
      code: "delivery_completed_points",
      customer: {
        phone,
        full_name: customer_name,
      },
      context: payloadContext,
    });

    const log =
      existing ||
      (await zaloTriggerLogRepository.create({
        source,
        source_event_key,
        trigger_code: "delivery_completed_points",
        template_binding_code: preview.binding.code,
        template_id: preview.template_id,
        tracking_id: null,
        msg_id: null,
        order_code: String(order_code || ""),
        phone: phone || null,
        customer_name: customer_name || null,
        payload: preview.payload,
        status: "pending",
      }));

    const result = await this.sendZnsNotification(phone, preview.template_id, preview.payload);
    await zaloTriggerLogRepository.updateById(log.id, {
      status: result.success ? "sent" : result.stub ? "stub" : "failed",
      tracking_id: result.tracking_id || null,
      msg_id: result.msg_id || result.data?.msg_id || null,
      response_data: result,
      error_message: result.success || result.stub ? null : result.message || result.error || "Send failed",
      sent_at: result.success || result.stub ? new Date() : null,
    });

    return {
      ...result,
      payload: preview.payload,
      point,
      total_point: payloadContext.total_point,
    };
  }

  /**
   * Fetch approved ZNS templates from Zalo
   */
  async getTemplates() {
    const config = await this.getZaloConfig();
    if (!config.ZALO_ACCESS_TOKEN) {
      throw new Error("Chua cau hinh ZALO_ACCESS_TOKEN de lay danh sach template");
    }
    const accessToken = await this.refreshAccessTokenIfNeeded(config);
    if (!accessToken) {
      throw new Error("Chưa cấu hình Access Token hoặc không thể refresh token");
    }

    try {
      const response = await fetch("https://business.openapi.zalo.me/template/all?offset=0&limit=100", {
        method: "GET",
        headers: {
          "access_token": accessToken,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();
      if (data.error !== 0) {
        throw new Error(data.message || `Lỗi Zalo API: ${data.error}`);
      }

      return this.normalizeTemplateList(data);
    } catch (error) {
      console.error("[ZALO] Failed to fetch templates:", error);
      await recordSystemError({
        source: "zalo_token",
        severity: "critical",
        route: "business.openapi.zalo.me/template/all",
        method: "GET",
        errorCode: "ZALO_TOKEN_INVALID",
        message: error?.message || "Zalo Access Token invalid",
      });
      throw error;
    }
  }

  async handleDeliveryWebhook(event = {}) {
    const trackingId = String(event.tracking_id || "").trim();
    const msgId = String(event.msg_id || "").trim();
    const log =
      (trackingId ? await zaloTriggerLogRepository.findByTrackingId(trackingId) : null) ||
      (msgId ? await zaloTriggerLogRepository.findByMsgId(msgId) : null);

    if (!log) {
      return { updated: false, reason: "log_not_found" };
    }

    const deliveryTimeRaw = event.delivery_time ? Number(event.delivery_time) : null;
    const deliveryTime = deliveryTimeRaw ? new Date(deliveryTimeRaw) : null;
    await zaloTriggerLogRepository.updateById(log.id, {
      status: "delivered",
      event_name: String(event.event_name || "user_received_message"),
      tracking_id: trackingId || log.tracking_id || null,
      msg_id: msgId || log.msg_id || null,
      delivery_time: deliveryTime,
      delivered_at: deliveryTime || new Date(),
      response_data: {
        ...(log.response_data || {}),
        webhook_event: event,
      },
      error_message: null,
    });

    return { updated: true, log_id: log.id };
  }
}

module.exports = new ZaloService();
