const express = require("express");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");
const { sendSuccess } = require("../utils/response");
const securityService = require("../services/security.service");
const { validateWith, sanitizeObject } = require("../middlewares/validate.middleware");
const AppError = require("../utils/appError");

const router = express.Router();

const requireSecurityView = [authenticate, authorizePermissions(PERMISSIONS.SECURITY_VIEW)];
const requireSecurityManage = [authenticate, authorizePermissions(PERMISSIONS.SECURITY_MANAGE)];
const requireSecurityResolve = [authenticate, authorizePermissions(PERMISSIONS.SECURITY_AUDIT_RESOLVE)];

const policyKeys = [
  "SECURITY_GLOBAL_API_WINDOW_MS",
  "SECURITY_GLOBAL_API_MAX_REQUESTS",
  "SECURITY_AUTH_WINDOW_MS",
  "SECURITY_AUTH_MAX_FAILURES",
  "SECURITY_AUTH_BLOCK_MS",
  "SECURITY_DEFAULT_JSON_LIMIT_KB",
  "SECURITY_DEFAULT_URLENCODED_LIMIT_KB",
  "SECURITY_MAX_QUERY_LENGTH",
  "SECURITY_ENABLE_GLOBAL_RATE_LIMIT",
  "SECURITY_ENABLE_AUTH_RATE_LIMIT",
  "SECURITY_PRODUCT_UPLOAD_MAX_MB",
  "SECURITY_BANNER_UPLOAD_MAX_MB",
  "SECURITY_DOCUMENT_UPLOAD_MAX_MB",
  "SECURITY_ADMIN_IP_LIMIT_ENABLED",
  "SECURITY_ADMIN_MAX_IPS",
  "SECURITY_ADMIN_OTP_ENABLED",
  "SECURITY_ADMIN_OTP_TRUST_DAYS",
];

const policyTransformers = Object.fromEntries(policyKeys.map((key) => [key, (value) => String(value)]));

const validatePolicyPayload = validateWith((req) => ({
  body: sanitizeObject(req.body, policyKeys, policyTransformers),
}));

router.get("/admin/security/overview", ...requireSecurityView, async (_req, res, next) => {
  try {
    const data = await securityService.getOverview();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.get("/admin/security/policies", ...requireSecurityView, async (_req, res, next) => {
  try {
    const data = await securityService.getPolicyMap();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.put("/admin/security/policies", ...requireSecurityManage, validatePolicyPayload, async (req, res, next) => {
  try {
    const data = await securityService.updatePolicies(req.body || {});
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.get("/admin/security/secrets", ...requireSecurityView, async (_req, res, next) => {
  try {
    const data = await securityService.listSecrets();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.put("/admin/security/secrets/:key", ...requireSecurityManage, async (req, res, next) => {
  try {
    const key = String(req.params.key || "").trim();
    const value = String(req.body?.value || "");
    if (!key) throw new AppError("Secret key is required", 400);
    const data = await securityService.upsertSecret(key, value);
    await securityService.recordEvent({
      event_type: "secret.updated",
      category: "secrets",
      severity: "info",
      route: req.originalUrl,
      method: req.method,
      ip_address: req.ip,
      request_id: req.requestId,
      metadata: { key, actor_user_id: req.user?.id || null },
    });
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.get("/admin/security/activity", ...requireSecurityView, async (req, res, next) => {
  try {
    const limit = Number(req.query?.limit || 50);
    const data = await securityService.getActivity(limit);
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.get("/admin/security/blocked", ...requireSecurityView, async (_req, res, next) => {
  try {
    const data = await securityService.listBlockedStates();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.get("/admin/security/admin-ips", ...requireSecurityView, async (_req, res, next) => {
  try {
    const [items, policy] = await Promise.all([
      securityService.listAdminIps(),
      securityService.getPolicyConfig(),
    ]);
    return sendSuccess(
      res,
      { items, enabled: policy.adminIpLimitEnabled, max_ips: policy.adminMaxIps },
      "success",
      200
    );
  } catch (err) {
    return next(err);
  }
});

router.delete("/admin/security/admin-ips", ...requireSecurityManage, async (req, res, next) => {
  try {
    const ip = String(req.body?.ip || req.query?.ip || "").trim();
    const items = await securityService.removeAdminIp(ip);
    await securityService.recordEvent({
      event_type: "admin.ip_removed",
      category: "auth",
      severity: "info",
      route: req.originalUrl,
      method: req.method,
      ip_address: req.ip,
      identifier: ip || "ALL",
      request_id: req.requestId,
      metadata: { actor_user_id: req.user?.id || null },
    });
    return sendSuccess(res, { items }, ip ? "Đã xóa IP quản trị" : "Đã xóa toàn bộ danh sách IP quản trị", 200);
  } catch (err) {
    return next(err);
  }
});

router.delete("/admin/security/blocked/:id", ...requireSecurityManage, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new AppError("Invalid block ID", 400);
    const data = await securityService.unblockState(id);
    await securityService.recordEvent({
      event_type: "security.unblocked",
      category: "auth",
      severity: "info",
      route: data.route || req.originalUrl,
      method: req.method,
      ip_address: req.ip,
      identifier: data.key,
      request_id: req.requestId,
      metadata: { scope: data.scope, actor_user_id: req.user?.id || null },
    });
    return sendSuccess(res, data, "Đã gỡ chặn thành công", 200);
  } catch (err) {
    return next(err);
  }
});

router.get("/admin/security/findings", ...requireSecurityView, async (_req, res, next) => {
  try {
    const data = await securityService.listFindings();
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

router.patch("/admin/security/findings/:id", ...requireSecurityResolve, async (req, res, next) => {
  try {
    const payload = sanitizeObject(req.body, ["status", "resolved_note"], {
      status: (value) => String(value || "").trim(),
      resolved_note: (value) => String(value || "").trim(),
    });
    const data = await securityService.updateFinding(Number(req.params.id), payload, req.user?.id);
    return sendSuccess(res, data, "success", 200);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
