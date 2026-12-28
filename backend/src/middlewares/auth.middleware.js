const jwt = require("jsonwebtoken");
const env = require("../config/env");
const userRepository = require("../repositories/user.repository");
const AppError = require("../utils/appError");
const { getClientIp } = require("../utils/request");

const parseBearerToken = (req) => {
  const header = req.headers.authorization;
  if (!header) return null;
  const [type, token] = header.split(" ");
  if (type !== "Bearer" || !token) return null;
  return token;
};

const authenticate = async (req, res, next) => {
  try {
    const token = parseBearerToken(req);
    if (!token) return next(new AppError("Unauthorized", 401));

    const payload = jwt.verify(token, env.jwt.secret);
    const user = await userRepository.findByIdWithRole(payload.sub);
    if (!user || !user.is_active) return next(new AppError("Unauthorized", 401));

    req.user = {
      id: user.id,
      email: user.email,
      role: user.Role?.name,
      permissions: Array.isArray(user.Permissions) ? user.Permissions.map((item) => item.code) : [],
      isSuperAdmin: Boolean(user.is_super_admin) || user.Role?.name === "ADMIN",
      wholesaleApproved: Boolean(user.wholesale_approved),
    };

    const isAdminRoute = String(req.originalUrl || "").startsWith("/api/admin");
    const isInternal = req.user.isSuperAdmin || req.user.role === "ADMIN" || req.user.role === "STAFF";
    if (isAdminRoute && isInternal) {
      const securityService = require("../services/security.service");
      const ipCheck = await securityService.checkAndTrackAdminIp({
        ip: getClientIp(req),
        userId: req.user.id,
        identifier: req.user.email || String(req.user.id),
      });
      if (!ipCheck.allowed) {
        return next(
          new AppError(
            `Đã vượt quá giới hạn truy cập quản trị (${ipCheck.max} IP). Vui lòng liên hệ quản trị viên để gỡ bớt IP cũ.`,
            403,
            { code: "ADMIN_IP_LIMIT_EXCEEDED" }
          )
        );
      }
    }

    return next();
  } catch (err) {
    return next(new AppError("Unauthorized", 401));
  }
};

const optionalAuthenticate = async (req, res, next) => {
  try {
    const token = parseBearerToken(req);
    if (!token) return next();

    const payload = jwt.verify(token, env.jwt.secret);
    const user = await userRepository.findByIdWithRole(payload.sub);
    if (!user || !user.is_active) return next();

    req.user = {
      id: user.id,
      email: user.email,
      role: user.Role?.name,
      permissions: Array.isArray(user.Permissions) ? user.Permissions.map((item) => item.code) : [],
      isSuperAdmin: Boolean(user.is_super_admin) || user.Role?.name === "ADMIN",
      wholesaleApproved: Boolean(user.wholesale_approved),
    };

    const isAdminRoute = String(req.originalUrl || "").startsWith("/api/admin");
    const isInternal = req.user.isSuperAdmin || req.user.role === "ADMIN" || req.user.role === "STAFF";
    if (isAdminRoute && isInternal) {
      const securityService = require("../services/security.service");
      const ipCheck = await securityService.checkAndTrackAdminIp({
        ip: getClientIp(req),
        userId: req.user.id,
        identifier: req.user.email || String(req.user.id),
      });
      if (!ipCheck.allowed) {
        return next(
          new AppError(
            `Đã vượt quá giới hạn truy cập quản trị (${ipCheck.max} IP). Vui lòng liên hệ quản trị viên để gỡ bớt IP cũ.`,
            403,
            { code: "ADMIN_IP_LIMIT_EXCEEDED" }
          )
        );
      }
    }

    return next();
  } catch (err) {
    return next();
  }
};

module.exports = {
  authenticate,
  optionalAuthenticate,
};

