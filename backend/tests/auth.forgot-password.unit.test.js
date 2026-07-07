const test = require("node:test");
const assert = require("node:assert/strict");
const authService = require("../src/services/auth.service");
const userRepository = require("../src/repositories/user.repository");
const zaloService = require("../src/services/zalo.service");
const AppError = require("../src/utils/appError");

const originals = {
  findByPhoneVariants: userRepository.findByPhoneVariants,
  findLatestOtp: userRepository.findLatestOtp,
  createOrUpdateOtp: userRepository.createOrUpdateOtp,
  updateById: userRepository.updateById,
  sendOtpZns: zaloService.sendOtpZns,
};

test.afterEach(() => {
  userRepository.findByPhoneVariants = originals.findByPhoneVariants;
  userRepository.findLatestOtp = originals.findLatestOtp;
  userRepository.createOrUpdateOtp = originals.createOrUpdateOtp;
  userRepository.updateById = originals.updateById;
  zaloService.sendOtpZns = originals.sendOtpZns;
});

test("sendForgotPasswordOtp - chỉ cho web user", async () => {
  userRepository.findByPhoneVariants = async () => null;

  await assert.rejects(
    authService.sendForgotPasswordOtp("0987000000"),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.statusCode, 404);
      return true;
    },
  );
});

test("sendForgotPasswordOtp - tạo OTP và gửi qua Zalo", async () => {
  userRepository.findByPhoneVariants = async () => ({ id: 10, Profile: { phone: "0987000000" } });

  let createdOtp = null;
  userRepository.createOrUpdateOtp = async (payload) => {
    createdOtp = payload;
    return {};
  };

  let sentOtp = null;
  zaloService.sendOtpZns = async (phone, otpCode) => {
    sentOtp = { phone, otpCode };
    return { success: true };
  };

  const res = await authService.sendForgotPasswordOtp("0987000000");

  assert.equal(res.success, true);
  assert.equal(createdOtp.phone, "0987000000");
  assert.equal(createdOtp.otp_code.length, 6);
  assert.equal(sentOtp.phone, "0987000000");
  assert.equal(sentOtp.otpCode, createdOtp.otp_code);
});

test("verifyResetOtp - xác thực OTP theo số điện thoại", async () => {
  userRepository.findByPhoneVariants = async () => ({ id: 10 });

  let markedVerified = false;
  userRepository.findLatestOtp = async () => ({
    otp_code: "123456",
    expires_at: new Date(Date.now() + 60000),
    update: async (payload) => {
      markedVerified = payload.is_verified === true;
    },
  });

  const res = await authService.verifyResetOtp({
    phone: "0987000000",
    otp_code: "123456",
  });

  assert.equal(res.success, true);
  assert.equal(markedVerified, true);
});

test("resetPassword - chặn khi OTP chưa xác minh", async () => {
  userRepository.findByPhoneVariants = async () => ({ id: 10 });
  userRepository.findLatestOtp = async () => ({
    otp_code: "123456",
    is_verified: false,
    expires_at: new Date(Date.now() + 60000),
  });

  await assert.rejects(
    authService.resetPassword({
      phone: "0987000000",
      otp_code: "123456",
      new_password: "securepassword123",
    }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.statusCode, 400);
      return true;
    },
  );
});

test("resetPassword - cập nhật mật khẩu và hủy OTP", async () => {
  userRepository.findByPhoneVariants = async () => ({ id: 10 });

  let destroyed = false;
  userRepository.findLatestOtp = async () => ({
    otp_code: "123456",
    is_verified: true,
    expires_at: new Date(Date.now() + 60000),
    destroy: async () => {
      destroyed = true;
    },
  });

  let updatePayload = null;
  userRepository.updateById = async (_id, payload) => {
    updatePayload = payload;
    return {};
  };

  const res = await authService.resetPassword({
    phone: "0987000000",
    otp_code: "123456",
    new_password: "securepassword123",
  });

  assert.equal(res.success, true);
  assert.equal(destroyed, true);
  assert.ok(updatePayload.password_hash);
});
