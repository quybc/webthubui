const AppError = require("../utils/appError");

const trimString = (value) => typeof value === "string" ? value.trim() : value;

const normalizeEmail = (value) => String(value || "").trim().toLowerCase();

const normalizePhone = (value) => String(value || "").trim().replace(/[^\d+]/g, "");

const sanitizeObject = (input, allowedKeys = [], transformers = {}) => {
  const source = input && typeof input === "object" ? input : {};
  const output = {};
  for (const key of allowedKeys) {
    if (source[key] === undefined) continue;
    const transformer = transformers[key];
    output[key] = transformer ? transformer(source[key]) : trimString(source[key]);
  }
  return output;
};

const validateWith = (builder) => {
  return (req, _res, next) => {
    try {
      const result = builder(req);
      if (result.body) req.body = result.body;
      if (result.query) req.query = result.query;
      if (result.params) req.params = result.params;
      return next();
    } catch (err) {
      return next(err instanceof AppError ? err : new AppError(err.message || "Invalid request", 400, { code: "VALIDATION_ERROR" }));
    }
  };
};

const requireNonEmpty = (value, label) => {
  if (!String(value || "").trim()) throw new AppError(`${label} is required`, 400);
  return String(value).trim();
};

const ensureEnum = (value, label, choices) => {
  const safe = String(value || "").trim();
  if (!choices.includes(safe)) throw new AppError(`${label} must be one of: ${choices.join(", ")}`, 400);
  return safe;
};

const ensureBooleanString = (value, fallback = "false") => {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value) === "true" ? "true" : "false";
};

module.exports = {
  ensureBooleanString,
  ensureEnum,
  normalizeEmail,
  normalizePhone,
  requireNonEmpty,
  sanitizeObject,
  validateWith,
};
