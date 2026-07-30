const test = require("node:test");
const assert = require("node:assert/strict");
const authService = require("../src/services/auth.service");
const userRepository = require("../src/repositories/user.repository");
const zaloService = require("../src/services/zalo.service");
const customerMasterRepository = require("../src/repositories/customerMaster.repository");
const AppError = require("../src/utils/appError");

const originals = {
  findByPhoneVariants: userRepository.findByPhoneVariants,
  findLatestOtp: userRepository.findLatestOtp,
  createOrUpdateOtp: userRepository.createOrUpdateOtp,
  updateById: userRepository.updateById,
  sendOtpZns: zaloService.sendOtpZns,
  findByPhoneNormalized: customerMasterRepository.findByPhoneNormalized,
};

test.afterEach(() => {
  userRepository.findByPhoneVariants = originals.findByPhoneVariants;
  userRepository.findLatestOtp = originals.findLatestOtp;
  userRepository.createOrUpdateOtp = originals.createOrUpdateOtp;
  userRepository.updateById = originals.updateById;
  zaloService.sendOtpZns = originals.sendOtpZns;
  customerMasterRepository.findByPhoneNormalized = originals.findByPhoneNormalized;
});

test("sendForgotPasswordOtp - chuyen sang kich hoat tai khoan neu chi co du lieu mua hang", async () => {
  userRepository.findByPhoneVariants = async () => null;
  customerMasterRepository.findByPhoneNormalized = async () => ({ id: 20, has_web_account: false });

  await assert.rejects(
    authService.sendForgotPasswordOtp("0987000000"),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.statusCode, 403);
      assert.equal(err.code, "ACCOUNT_ACTIVATION_REQUIRED");
      assert.equal(err.details.next_step, "activate_account");
      return true;
    },
  );
});

test("sendForgotPasswordOtp - tao OTP va gui qua Zalo", async () => {
  userRepository.findByPhoneVariants = async () => ({ id: 10, Profile: { phone: "0987000000" } });
  userRepository.findLatestOtp = async () => null;

  let otpUpdates = null;
  const otpRecord = {
    update: async (payload) => {
      otpUpdates = payload;
      return payload;
    },
  };
  let createdOtp = null;
  userRepository.createOrUpdateOtp = async (payload) => {
    createdOtp = payload;
    return otpRecord;
  };

  let sentOtp = null;
  zaloService.sendOtpZns = async (phone, otpCode, options) => {
    sentOtp = { phone, otpCode, options };
    return { success: true, message: "sent" };
  };

  const res = await authService.sendForgotPasswordOtp("0987000000");

  assert.equal(res.success, true);
  assert.equal(createdOtp.phone, "0987000000");
  assert.equal(createdOtp.purpose, "forgot_password");
  assert.equal(createdOtp.otp_code.length, 6);
  assert.equal(sentOtp.phone, "0987000000");
  assert.equal(sentOtp.otpCode, createdOtp.otp_code);
  assert.equal(sentOtp.options.purpose, "forgot_password");
  assert.equal(otpUpdates.delivery_status, "sent");
});

test("sendForgotPasswordOtp - chan gui lai trong cooldown", async () => {
  userRepository.findByPhoneVariants = async () => ({ id: 10, Profile: { phone: "0987000000" } });
  userRepository.findLatestOtp = async () => ({
    last_sent_at: new Date(Date.now() - 10 * 1000),
    window_started_at: new Date(),
    request_count: 1,
  });

  await assert.rejects(
    authService.sendForgotPasswordOtp("0987000000"),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.statusCode, 429);
      assert.equal(err.code, "OTP_RESEND_COOLDOWN");
      assert.ok(Number(err.details.retry_after_seconds) > 0);
      return true;
    },
  );
});

test("sendForgotPasswordOtp - chan vuot qua gioi han resend", async () => {
  userRepository.findByPhoneVariants = async () => ({ id: 10, Profile: { phone: "0987000000" } });
  userRepository.findLatestOtp = async () => ({
    last_sent_at: new Date(Date.now() - 70 * 1000),
    window_started_at: new Date(Date.now() - 5 * 60 * 1000),
    request_count: 3,
  });

  await assert.rejects(
    authService.sendForgotPasswordOtp("0987000000"),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.statusCode, 429);
      assert.equal(err.code, "OTP_RATE_LIMIT_EXCEEDED");
      return true;
    },
  );
});

test("verifyResetOtp - xac thuc OTP theo so dien thoai va purpose forgot_password", async () => {
  userRepository.findByPhoneVariants = async () => ({ id: 10 });

  let lookupArg = null;
  let markedVerified = false;
  userRepository.findLatestOtp = async (arg) => {
    lookupArg = arg;
    return {
      otp_code: "123456",
      expires_at: new Date(Date.now() + 60000),
      update: async (payload) => {
        markedVerified = payload.is_verified === true;
      },
    };
  };

  const res = await authService.verifyResetOtp({
    phone: "0987000000",
    otp_code: "123456",
  });

  assert.equal(res.success, true);
  assert.deepEqual(lookupArg, { phone: "0987000000", purpose: "forgot_password" });
  assert.equal(markedVerified, true);
});

test("resetPassword - chan khi OTP chua xac minh", async () => {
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
      assert.equal(err.code, "OTP_NOT_VERIFIED");
      return true;
    },
  );
});

test("resetPassword - cap nhat mat khau va huy OTP", async () => {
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
