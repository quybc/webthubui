const AppError = require("../utils/appError");

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    const role = req.user?.role;
    if (!role) return next(new AppError("Unauthorized", 401));
    if (!allowedRoles.includes(role)) return next(new AppError("Forbidden", 403));
    return next();
  };
};

module.exports = authorizeRoles;

