const env = require("../config/env");
const { SystemSetting } = require("../models");
const securityService = require("./security.service");

let nodemailerModule = null;

const getTransporter = async () => {
  if (!nodemailerModule) {
    try {
      nodemailerModule = require("nodemailer");
    } catch (_err) {
      return null;
    }
  }

  // Fetch settings from DB
  const keys = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_SECURE", "SMTP_FROM_EMAIL"];
  const dbSettings = {};
  try {
    const settings = await SystemSetting.findAll({ where: { key: keys } });
    settings.forEach((s) => {
      dbSettings[s.key] = s.value;
    });
  } catch (err) {
    console.error("[EMAIL] Error reading SMTP settings from DB:", err);
  }

  const host = dbSettings.SMTP_HOST || env.smtp.host;
  const port = dbSettings.SMTP_PORT ? Number(dbSettings.SMTP_PORT) : env.smtp.port;
  const user = dbSettings.SMTP_USER || env.smtp.user;
  const pass = (await securityService.getSecretValue("SMTP_PASS")) || env.smtp.pass;
  const secure = dbSettings.SMTP_SECURE !== undefined
    ? (dbSettings.SMTP_SECURE === "true" || dbSettings.SMTP_SECURE === "1")
    : env.smtp.secure;

  if (!host || !user || !pass) return null;

  return nodemailerModule.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
};

const getFromEmail = async (userFallback) => {
  try {
    const setting = await SystemSetting.findOne({ where: { key: "SMTP_FROM_EMAIL" } });
    if (setting && setting.value) return setting.value;
  } catch (err) {
    // Ignore
  }
  return env.smtp.from || userFallback;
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

  const fromEmail = await getFromEmail(transporter.options.auth.user);
  await transporter.sendMail({
    from: fromEmail,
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

  const fromEmail = await getFromEmail(transporter.options.auth.user);
  await transporter.sendMail({
    from: fromEmail,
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

  const fromEmail = await getFromEmail(transporter.options.auth.user);
  await transporter.sendMail({
    from: fromEmail,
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
