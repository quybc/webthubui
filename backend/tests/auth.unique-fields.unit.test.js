const test = require("node:test");
const assert = require("node:assert/strict");
const authService = require("../src/services/auth.service");
const userService = require("../src/services/user.service");
const userRepository = require("../src/repositories/user.repository");
const AppError = require("../src/utils/appError");

const originalFindByEmail = userRepository.findByEmail;
const originalFindByPhoneVariants = userRepository.findByPhoneVariants;
const originalCreate = userRepository.create;
const originalFindByIdWithRole = userRepository.findByIdWithRole;
const originalCreateRoleIfMissing = userRepository.createRoleIfMissing;

test.afterEach(() => {
  userRepository.findByEmail = originalFindByEmail;
  userRepository.findByPhoneVariants = originalFindByPhoneVariants;
  userRepository.create = originalCreate;
  userRepository.findByIdWithRole = originalFindByIdWithRole;
  userRepository.createRoleIfMissing = originalCreateRoleIfMissing;
});

test("registerRetail - throws error if email already exists", async () => {
  userRepository.findByEmail = async (email) => {
    if (email === "existing@example.com") {
      return { id: 1, email };
    }
    return null;
  };

  await assert.rejects(
    authService.registerRetail({
      full_name: "Test User",
      email: "existing@example.com",
      password: "password123",
      phone: "0987654321",
    }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Email đã được đăng ký");
      assert.equal(err.statusCode, 409);
      return true;
    }
  );
});

test("registerRetail - throws error if phone already exists", async () => {
  userRepository.findByEmail = async () => null;
  userRepository.findByPhoneVariants = async (phones) => {
    if (Array.isArray(phones) && phones.includes("0987654321")) {
      return { id: 1, email: "other@example.com" };
    }
    return null;
  };

  await assert.rejects(
    authService.registerRetail({
      full_name: "Test User",
      email: "new@example.com",
      password: "password123",
      phone: "0987654321",
    }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Số điện thoại đã được đăng ký");
      assert.equal(err.statusCode, 409);
      return true;
    }
  );
});

test("registerWholesale - throws error if phone already exists", async () => {
  userRepository.findByEmail = async () => null;
  userRepository.findByPhoneVariants = async (phones) => {
    if (Array.isArray(phones) && phones.includes("0987654321")) {
      return { id: 1, email: "other@example.com" };
    }
    return null;
  };

  await assert.rejects(
    userService.registerWholesale({
      full_name: "Test Wholesaler",
      email: "wholesale@example.com",
      password: "password123",
      company_name: "Test Company",
      rep_phone: "0987654321",
    }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Số điện thoại đã được đăng ký");
      assert.equal(err.statusCode, 409);
      return true;
    }
  );
});
