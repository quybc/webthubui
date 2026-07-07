const { SystemSetting } = require("../models");
const templateBindingRepository = require("../repositories/messageTemplateBinding.repository");
const { normalizeVietnamesePhone } = require("../utils/phone");

/**
 * Zalo Integration Service
 */
class ZaloService {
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

  async saveBinding(payload) {
    return templateBindingRepository.upsert(payload);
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
        payload[templateKey] = String(value);
      }
    }

    return {
      binding,
      template_id: binding.zalo_template_id,
      payload,
    };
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
    ];

    const settings = await SystemSetting.findAll({ where: { key: keys } });
    const config = {};
    settings.forEach((s) => {
      config[s.key] = s.value;
    });

    return config;
  }

  /**
   * Helper to save configuration key
   */
  async saveConfigKey(key, value) {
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
      console.log("[ZALO] Access token expired or near expiry. Refreshing...");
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
        config.ZALO_ACCESS_TOKEN = newAccessToken;
        config.ZALO_REFRESH_TOKEN = newRefreshToken;
        config.ZALO_TOKEN_EXPIRES_AT = String(newExpiresAt);
      } catch (err) {
        console.error("[ZALO] Token refresh request failed:", err);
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

  /**
   * Send generic ZNS Template Notification
   */
  async sendZnsNotification(phone, templateId, templateData) {
    const formattedPhone = this.formatPhone(phone);
    if (!formattedPhone) {
      throw new Error("Invalid phone number");
    }

    const config = await this.getZaloConfig();
    let accessToken = await this.refreshAccessTokenIfNeeded(config);

    if (!accessToken) {
      console.warn("[ZALO_STUB] Missing Access Token. Logging ZNS notification:", {
        phone: formattedPhone,
        templateId,
        templateData,
      });
      return { success: false, stub: true, message: "Missing Zalo token configuration" };
    }

    const executeSend = async (token) => {
      const payload = {
        phone: formattedPhone,
        template_id: templateId,
        template_data: templateData,
        tracking_id: "zns_track_" + Date.now(),
      };

      if (config.ZALO_MODE_DEVELOPMENT === "true") {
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
        return { success: false, error: result.error, message: result.message };
      }

      console.log("[ZALO] ZNS Notification sent successfully:", result);
      return { success: true, data: result };
    } catch (err) {
      console.error("[ZALO] ZNS API call failed:", err);
      return { success: false, error: err.message };
    }
  }

  /**
   * Send OTP via Zalo ZNS
   */
  async sendOtpZns(phone, otpCode) {
    const otpBinding = await this.getBinding("forgot_password_otp");
    if (otpBinding?.is_active) {
      const preview = await this.previewBindingPayload({
        code: "forgot_password_otp",
        customer: { phone },
        context: {
          otp_code: otpCode,
          otp: otpCode,
          code: otpCode,
          expiry_minutes: 5,
        },
      });
      return this.sendZnsNotification(phone, preview.template_id, preview.payload);
    }

    const config = await this.getZaloConfig();
    const templateId = config.ZALO_TEMPLATE_ID_OTP;

    if (!templateId) {
      console.log(`[ZALO_OTP_STUB] Gửi OTP ${otpCode} tới số ${phone} (Chưa cấu hình ZALO_TEMPLATE_ID_OTP)`);
      return { success: false, stub: true, otpCode };
    }

    // Adapt these parameters to match your specific ZNS template requirements.
    // Standard Zalo OTP templates usually accept parameters like "otp", "code", "otp_code", etc.
    const templateData = {
      otp: otpCode,
      code: otpCode,
      otp_code: otpCode,
    };

    return this.sendZnsNotification(phone, templateId, templateData);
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

  /**
   * Fetch approved ZNS templates from Zalo
   */
  async getTemplates() {
    const config = await this.getZaloConfig();
    if (!config.ZALO_ACCESS_TOKEN) {
      return [];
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

      return data.data || [];
    } catch (error) {
      console.error("[ZALO] Failed to fetch templates:", error);
      throw error;
    }
  }
}

module.exports = new ZaloService();
