const { sendError } = require("../utils/response");
const { recordSystemError } = require("../services/errorLog.service");

const errorMiddleware = (err, req, res, next) => {
  console.error("=== BACKEND ERROR ===", err);
  if (err?.code === "LIMIT_FILE_COUNT") {
    return sendError(res, "Tối đa 5 ảnh cho mỗi sản phẩm", 400);
  }

  const statusCode = err?.statusCode || 500;
  const message = err?.message || "Internal Server Error";

  if (statusCode >= 500) {
    recordSystemError({
      source: "api",
      severity: "error",
      route: req?.originalUrl || req?.url || null,
      method: req?.method || null,
      statusCode,
      errorCode: err?.code || null,
      message,
      metadata: { request_id: req?.requestId || null },
    });
  }

  return sendError(res, message, statusCode, {
    code: err?.code,
    details: err?.details,
  });
};

module.exports = errorMiddleware;

