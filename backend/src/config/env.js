const dotenv = require("dotenv");

dotenv.config();

const required = ["DB_HOST", "DB_NAME", "DB_USER", "JWT_SECRET"];

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required env var: ${key}`);
  }
}

const env = {
  port: Number(process.env.PORT || 4000),
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    ssl: String(process.env.DB_SSL || "").toLowerCase() === "true",
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  },
  cors: {
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
      : "*",
  },
  uploadDir: process.env.UPLOAD_DIR || "uploads",
  admin: {
    email: String(process.env.ADMIN_EMAIL || "").trim(),
    password: process.env.ADMIN_PASSWORD || "",
    phone: String(process.env.ADMIN_PHONE || "").trim(),
    fullName: process.env.ADMIN_FULL_NAME || "Admin",
  },
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || "").toLowerCase() === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "",
  },
};

module.exports = env;

