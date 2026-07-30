const AppError = require("../utils/appError");
const { ROLES } = require("../utils/constants");

const authorizePermissions = (...requiredPermissions) => {
  return (req, _res, next) => {
    const role = req.user?.role;
    if (!role) return next(new AppError("Unauthorized", 401));
    if (req.user?.isSuperAdmin || role === ROLES.ADMIN) return next();

    const granted = new Set(Array.isArray(req.user?.permissions) ? req.user.permissions : []);
    const allowed = requiredPermissions.every((permission) => granted.has(permission));
    if (!allowed) return next(new AppError("Forbidden", 403));
    return next();
  };
};

module.exports = authorizePermissions;
