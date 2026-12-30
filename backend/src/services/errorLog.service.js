const { SystemErrorLog } = require("../models");

/**
 * Persist non-fatal system errors for daily AI monitoring without breaking caller flows.
 */
const recordSystemError = async ({
  source = "api",
  severity = "error",
  route = null,
  method = null,
  statusCode = null,
  errorCode = null,
  message = "Unknown error",
  metadata = {},
} = {}) => {
  try {
    return await SystemErrorLog.create({
      source: String(source || "api").slice(0, 40),
      severity: String(severity || "error").slice(0, 20),
      route: route ? String(route).slice(0, 255) : null,
      method: method ? String(method).slice(0, 16) : null,
      status_code: Number.isFinite(Number(statusCode)) ? Number(statusCode) : null,
      error_code: errorCode ? String(errorCode).slice(0, 80) : null,
      message: String(message || "Unknown error").slice(0, 2000),
      metadata: JSON.stringify(metadata || {}),
      occurred_at: new Date(),
    });
  } catch {
    return null;
  }
};

module.exports = { recordSystemError };
