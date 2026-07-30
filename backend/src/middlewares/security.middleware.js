const AppError = require("../utils/appError");
const securityService = require("../services/security.service");
const { getClientIp } = require("../utils/request");

const jsonOnly = (req, _res, next) => {
  const methods = new Set(["POST", "PUT", "PATCH"]);
  if (!methods.has(req.method)) return next();
  const contentType = req.headers["content-type"] || "";
  if (contentType.includes("multipart/form-data")) return next();
  if (!contentType || !contentType.toLowerCase().includes("application/json")) {
    return next(new AppError("Content-Type must be application/json", 415, { code: "INVALID_CONTENT_TYPE" }));
  }
  return next();
};

const limitQueryLength = async (req, _res, next) => {
  const policy = await securityService.getPolicyConfig();
  const queryString = req.originalUrl?.split("?")[1] || "";
  if (queryString.length > policy.maxQueryLength) {
    return next(new AppError("Query string too large", 413, { code: "QUERY_TOO_LARGE" }));
  }
  return next();
};

const globalApiRateLimit = async (req, _res, next) => {
  const policy = await securityService.getPolicyConfig();
  if (!policy.enableGlobalRateLimit) return next();
  const key = `global:${getClientIp(req)}`;
  const result = await securityService.registerRequest({
    scope: "global_api",
    key,
    route: req.route?.path || req.path,
    windowMs: policy.globalApiWindowMs,
    maxRequests: policy.globalApiMaxRequests,
  });
  if (!result.allowed) {
    await securityService.recordEvent({
      event_type: "rate_limit.blocked",
      category: "application",
      severity: "warning",
      route: req.originalUrl,
      method: req.method,
      ip_address: getClientIp(req),
      request_id: req.requestId,
      metadata: { scope: "global_api", retry_after_seconds: result.retryAfterSeconds },
    });
    return next(new AppError("Too many requests", 429, {
      code: "RATE_LIMIT_EXCEEDED",
      details: { retry_after_seconds: result.retryAfterSeconds },
    }));
  }
  return next();
};

const authSensitiveRateLimit = (options = {}) => {
  return async (req, _res, next) => {
    const policy = await securityService.getPolicyConfig();
    if (!policy.enableAuthRateLimit) return next();
    const identifierSource = options.identifier?.(req);
    const identifier = String(identifierSource || "anonymous").trim().toLowerCase();
    const ip = getClientIp(req);
    const scopeKey = `${ip}:${identifier}`;
    const result = await securityService.registerRequest({
      scope: options.scope || "auth_sensitive",
      key: scopeKey,
      route: req.originalUrl,
      windowMs: policy.authWindowMs,
      maxRequests: Math.max(policy.authMaxFailures, 5),
    });

    if (!result.allowed) {
      await securityService.recordEvent({
        event_type: "rate_limit.blocked",
        category: "auth",
        severity: "warning",
        route: req.originalUrl,
        method: req.method,
        ip_address: ip,
        identifier,
        request_id: req.requestId,
        metadata: { retry_after_seconds: result.retryAfterSeconds, scope: options.scope || "auth_sensitive" },
      });
      return next(new AppError("Too many authentication attempts", 429, {
        code: "AUTH_RATE_LIMIT_EXCEEDED",
        details: { retry_after_seconds: result.retryAfterSeconds },
      }));
    }

    req.securityAuthScope = {
      scope: options.scope || "auth_sensitive",
      key: scopeKey,
      identifier,
      ip,
    };
    return next();
  };
};

const registerAuthFailure = async (req, metadata = {}) => {
  const policy = await securityService.getPolicyConfig();
  const state = req.securityAuthScope;
  if (!state) return;
  const updated = await securityService.registerAuthFailure({
    scope: state.scope,
    key: state.key,
    route: req.originalUrl,
    windowMs: policy.authWindowMs,
    maxFailures: policy.authMaxFailures,
    blockMs: policy.authBlockMs,
    metadata,
  });
  await securityService.recordEvent({
    event_type: updated.blocked_until ? "auth.lockout" : "auth.failure",
    category: "auth",
    severity: updated.blocked_until ? "warning" : "info",
    route: req.originalUrl,
    method: req.method,
    ip_address: state.ip,
    identifier: state.identifier,
    request_id: req.requestId,
    metadata: {
      fail_count: updated.fail_count,
      blocked_until: updated.blocked_until,
      ...metadata,
    },
  });
};

const clearAuthFailureState = async (req) => {
  const state = req.securityAuthScope;
  if (!state) return;
  await securityService.clearAuthFailures({ scope: state.scope, key: state.key });
};

module.exports = {
  authSensitiveRateLimit,
  clearAuthFailureState,
  globalApiRateLimit,
  jsonOnly,
  limitQueryLength,
  registerAuthFailure,
};
