const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const userRepository = require("../repositories/user.repository");
const userService = require("./user.service");
const AppError = require("../utils/appError");
const { ROLES } = require("../utils/constants");

const toSafeUser = (userWithRole) => {
  return {
    id: userWithRole.id,
    full_name: userWithRole.Profile?.full_name,
    email: userWithRole.email,
    phone: userWithRole.Profile?.phone,
    address: userWithRole.Profile?.address,
    gender: userWithRole.Profile?.gender,
    role: userWithRole.Role?.name,
    wholesale_approved: Boolean(userWithRole.wholesale_approved),
    is_active: Boolean(userWithRole.is_active),
    created_at: userWithRole.createdAt,
  };
};

const registerRetail = async (payload) => {
  const { full_name, email, password } = payload || {};

  if (!full_name || !email || !password) {
    throw new AppError("full_name, email, password are required", 400);
  }

  const existing = await userRepository.findByEmail(email);
  if (existing) throw new AppError("Email already exists", 409);

  const role = await userRepository.createRoleIfMissing(ROLES.RETAIL_CUSTOMER);
  const password_hash = await bcrypt.hash(password, 10);

  const user = await userRepository.create({
    full_name,
    email,
    password_hash,
    role_id: role.id,
    wholesale_approved: false,
  });

  const created = await userRepository.findByIdWithRole(user.id);
  return toSafeUser(created);
};

const register = async (payload) => {
  const customer_type = String(payload?.customer_type || "").toLowerCase();
  if (customer_type === "retail") {
    return registerRetail(payload);
  }
  if (customer_type === "wholesale") {
    return userService.registerWholesale(payload);
  }
  throw new AppError("customer_type must be one of: retail, wholesale", 400);
};

const login = async (payload) => {
  const { email, password } = payload || {};
  if (!email || !password) throw new AppError("email, password are required", 400);

  const user = await userRepository.findByEmail(email);
  if (!user) throw new AppError("Email hoặc mật khẩu không đúng", 401);
  if (!user.is_active) throw new AppError("Tài khoản của bạn đã bị khóa hoặc xóa", 401);

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new AppError("Invalid credentials", 401);

  const userWithRole = await userRepository.findByIdWithRole(user.id);
  const token = jwt.sign(
    { sub: user.id },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  return {
    token,
    user: toSafeUser(userWithRole),
  };
};

const logout = async () => {
  return true;
};

module.exports = {
  register,
  registerRetail,
  login,
  logout,
};
