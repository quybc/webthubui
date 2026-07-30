class AppError extends Error {
  constructor(message, statusCode = 400, options = {}) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = options.code || null;
    this.details = options.details || null;
  }
}

module.exports = AppError;

