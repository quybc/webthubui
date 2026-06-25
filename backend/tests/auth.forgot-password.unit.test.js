const test = require("node:test");
const assert = require("node:assert/strict");
const authService = require("../src/services/auth.service");
const userRepository = require("../src/repositories/user.repository");
const emailService = require("../src/services/email.service");
const AppError = require("../src/utils/appError");

const originals = {
  findByEmail: userRepository.findByEmail,
  findLatestOtp: userRepository.findLatestOtp,
  createOrUpdateOtp: userRepository.createOrUpdateOtp,
  updateById: userRepository.updateById,
  sendResetPasswordOtpEmail: emailService.sendResetPasswordOtpEmail,
};

test.afterEach(() => {
  userRepository.findByEmail = originals.findByEmail;
  userRepository.findLatestOtp = originals.findLatestOtp;
  userRepository.createOrUpdateOtp = originals.createOrUpdateOtp;
  userRepository.updateById = originals.updateById;
  emailService.sendResetPasswordOtpEmail = originals.sendResetPasswordOtpEmail;
});

test("sendForgotPasswordOtp - throws error if email not found", async () => {
  userRepository.findByEmail = async () => null;

  await assert.rejects(
    authService.sendForgotPasswordOtp("unknown@example.com"),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Không tìm thấy tài khoản với email này");
      assert.equal(err.statusCode, 404);
      return true;
    }
  );
});

test("sendForgotPasswordOtp - generates OTP and sends email if email exists", async () => {
  userRepository.findByEmail = async (email) => ({ id: 10, email });
  
  let createdOtp = null;
  userRepository.createOrUpdateOtp = async (payload) => {
    createdOtp = payload;
    return {};
  };

  let sentEmail = null;
  emailService.sendResetPasswordOtpEmail = async (payload) => {
    sentEmail = payload;
    return {};
  };

  const res = await authService.sendForgotPasswordOtp("user@example.com");

  assert.equal(res.success, true);
  assert.equal(createdOtp.email, "user@example.com");
  assert.equal(createdOtp.otp_code.length, 6);
  assert(createdOtp.expires_at instanceof Date);
  assert.equal(sentEmail.email, "user@example.com");
  assert.equal(sentEmail.otpCode, createdOtp.otp_code);
});

test("verifyResetOtp - throws error if parameters missing or invalid", async () => {
  await assert.rejects(
    authService.verifyResetOtp({ email: "", otp_code: "123456" }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Email và mã OTP là bắt buộc");
      assert.equal(err.statusCode, 400);
      return true;
    }
  );
});

test("verifyResetOtp - successfully verifies OTP and marks is_verified true", async () => {
  userRepository.findByEmail = async (email) => ({ id: 10, email });
  
  let otpUpdated = false;
  userRepository.findLatestOtp = async () => ({
    otp_code: "123456",
    expires_at: new Date(Date.now() + 60000),
    update: async (payload) => {
      assert.equal(payload.is_verified, true);
      otpUpdated = true;
    },
  });

  const res = await authService.verifyResetOtp({
    email: "user@example.com",
    otp_code: "123456",
  });

  assert.equal(res.success, true);
  assert.equal(otpUpdated, true);
});

test("resetPassword - throws error if parameters missing or invalid", async () => {
  await assert.rejects(
    authService.resetPassword({ email: "", otp_code: "123456", new_password: "new-password" }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Email, mã OTP và mật khẩu mới là bắt buộc");
      assert.equal(err.statusCode, 400);
      return true;
    }
  );

  await assert.rejects(
    authService.resetPassword({ email: "test@example.com", otp_code: "123456", new_password: "123" }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Mật khẩu mới phải có tối thiểu 6 ký tự");
      assert.equal(err.statusCode, 400);
      return true;
    }
  );
});

test("resetPassword - throws error if OTP invalid, expired or not verified yet", async () => {
  userRepository.findByEmail = async (email) => ({ id: 10, email });
  userRepository.findLatestOtp = async () => null; // No OTP found

  await assert.rejects(
    authService.resetPassword({ email: "user@example.com", otp_code: "123456", new_password: "password123" }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Không tìm thấy mã xác thực hoặc mã đã hết hạn");
      assert.equal(err.statusCode, 400);
      return true;
    }
  );

  // Expired OTP
  userRepository.findLatestOtp = async () => ({
    otp_code: "123456",
    is_verified: true,
    expires_at: new Date(Date.now() - 1000), // Expired 1 second ago
  });

  await assert.rejects(
    authService.resetPassword({ email: "user@example.com", otp_code: "123456", new_password: "password123" }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Mã xác thực OTP đã hết hạn");
      assert.equal(err.statusCode, 400);
      return true;
    }
  );

  // Not verified OTP
  userRepository.findLatestOtp = async () => ({
    otp_code: "123456",
    is_verified: false,
    expires_at: new Date(Date.now() + 60000),
  });

  await assert.rejects(
    authService.resetPassword({ email: "user@example.com", otp_code: "123456", new_password: "password123" }),
    (err) => {
      assert(err instanceof AppError);
      assert.equal(err.message, "Mã xác thực OTP chưa được xác minh thành công");
      assert.equal(err.statusCode, 400);
      return true;
    }
  );
});

test("resetPassword - successfully updates password and destroys OTP record", async () => {
  userRepository.findByEmail = async (email) => ({ id: 10, email });
  
  let otpDestroyed = false;
  userRepository.findLatestOtp = async () => ({
    otp_code: "123456",
    is_verified: true,
    expires_at: new Date(Date.now() + 60000),
    destroy: async () => {
      otpDestroyed = true;
    },
  });

  let passwordUpdated = null;
  userRepository.updateById = async (id, payload) => {
    assert.equal(id, 10);
    passwordUpdated = payload;
    return {};
  };

  const res = await authService.resetPassword({
    email: "user@example.com",
    otp_code: "123456",
    new_password: "securepassword123",
  });

  assert.equal(res.success, true);
  assert.equal(otpDestroyed, true);
  assert(passwordUpdated.password_hash);
  assert(passwordUpdated.password_hash.startsWith("$2b$")); // bcrypt hashed
});
