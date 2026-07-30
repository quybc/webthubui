const { sendError } = require("../utils/response");

const errorMiddleware = (err, req, res, next) => {
  console.error("=== BACKEND ERROR ===", err);
  if (err?.code === "LIMIT_FILE_COUNT") {
    return sendError(res, "Tối đa 5 ảnh cho mỗi sản phẩm", 400);
  }

  const statusCode = err?.statusCode || 500;
  const message = err?.message || "Internal Server Error";

  return sendError(res, message, statusCode, {
    code: err?.code,
    details: err?.details,
  });
};

module.exports = errorMiddleware;

