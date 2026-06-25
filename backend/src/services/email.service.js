const env = require("../config/env");

let cachedTransporter = null;
let nodemailerModule = null;

const getTransporter = async () => {
  if (cachedTransporter) return cachedTransporter;
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) return null;
  if (!nodemailerModule) {
    try {
      nodemailerModule = require("nodemailer");
    } catch (_err) {
      return null;
    }
  }

  cachedTransporter = nodemailerModule.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
  return cachedTransporter;
};

const sendWholesaleReviewEmail = async ({ email, fullName, status, note }) => {
  const transporter = await getTransporter();
  let subject = "Cập nhật hồ sơ khách sỉ - Shop Thu Bùi";
  if (status === "approved") {
    subject = "Hồ sơ khách sỉ đã được duyệt";
  } else if (status === "rejected") {
    subject = "Hồ sơ khách sỉ đã bị từ chối";
  } else if (status === "info_requested") {
    subject = "Yêu cầu bổ sung thông tin hồ sơ khách sỉ";
  }

  let text = "";
  if (status === "approved") {
    text = `Xin chào ${fullName}, hồ sơ khách sỉ của bạn đã được duyệt. Bạn có thể đăng nhập để sử dụng tính năng mua sỉ.`;
  } else if (status === "rejected") {
    text = `Xin chào ${fullName}, hồ sơ khách sỉ của bạn đã bị từ chối. Lý do: ${note || "Không có"}.`;
  } else if (status === "info_requested") {
    text = `Xin chào ${fullName}, hồ sơ khách sỉ của bạn cần bổ sung thêm thông tin. Chi tiết yêu cầu: ${note || "Vui lòng xem thông báo trong mục kiểm tra trạng thái"}.`;
  }

  if (!transporter) {
    process.stdout.write(`[MAIL_STUB] to=${email} subject=${subject}\n`);
    return { sent: false, stub: true };
  }

  await transporter.sendMail({
    from: env.smtp.from || env.smtp.user,
    to: email,
    subject,
    text,
  });
  return { sent: true, stub: false };
};

const sendOtpEmail = async ({ email, otpCode }) => {
  const transporter = await getTransporter();
  const subject = "Mã xác thực email đăng ký đại lý B2B - Shop Thu Bùi";
  const text = `Xin chào, mã xác thực OTP của bạn là: ${otpCode}. Mã này có hiệu lực trong vòng 5 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.`;

  if (!transporter) {
    process.stdout.write(`[MAIL_STUB] to=${email} subject=${subject} code=${otpCode}\n`);
    return { sent: false, stub: true };
  }

  await transporter.sendMail({
    from: env.smtp.from || env.smtp.user,
    to: email,
    subject,
    text,
  });
  return { sent: true, stub: false };
};

const sendResetPasswordOtpEmail = async ({ email, otpCode }) => {
  const transporter = await getTransporter();
  const subject = "Mã xác thực đặt lại mật khẩu - Shop Thu Bùi";
  const text = `Xin chào, mã xác thực OTP dùng để đặt lại mật khẩu của bạn là: ${otpCode}. Mã này có hiệu lực trong vòng 5 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.`;

  if (!transporter) {
    process.stdout.write(`[MAIL_STUB] to=${email} subject=${subject} code=${otpCode}\n`);
    return { sent: false, stub: true };
  }

  await transporter.sendMail({
    from: env.smtp.from || env.smtp.user,
    to: email,
    subject,
    text,
  });
  return { sent: true, stub: false };
};

module.exports = {
  sendWholesaleReviewEmail,
  sendOtpEmail,
  sendResetPasswordOtpEmail,
};
