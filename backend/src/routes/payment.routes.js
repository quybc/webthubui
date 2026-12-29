const crypto = require("crypto");
const express = require("express");
const { Order } = require("../models");
const { authenticate } = require("../middlewares/auth.middleware");
const authorizePermissions = require("../middlewares/permission.middleware");
const { PERMISSIONS } = require("../utils/constants");
const securityService = require("../services/security.service");
const orderService = require("../services/order.service");
const AppError = require("../utils/appError");
const { sendSuccess } = require("../utils/response");

const router = express.Router();

const extractOrderIdFromTransfer = (payload = {}) => {
  const haystack = `${payload.code || ""} ${payload.content || ""}`;
  const match = haystack.match(/STB\s*(\d+)/i);
  return match ? Number(match[1]) : null;
};

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a || ""));
  const bufB = Buffer.from(String(b || ""));
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

// GET /api/admin/payments/webhook-status
router.get(
  "/admin/payments/webhook-status",
  authenticate,
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
  async (_req, res, next) => {
    try {
      const secrets = await securityService.listSecrets();
      const item = secrets.find((s) => s.key === "PAYMENT_WEBHOOK_API_KEY") || null;
      return sendSuccess(
        res,
        {
          is_key_set: Boolean(item?.is_set),
          masked_key: item?.masked_value || "",
        },
        "success",
        200
      );
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/admin/payments/webhook-key
router.put(
  "/admin/payments/webhook-key",
  authenticate,
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
  async (req, res, next) => {
    try {
      const shouldGenerate = Boolean(req.body?.generate);
      const rawKey = shouldGenerate
        ? `stb_wh_${crypto.randomBytes(16).toString("hex")}`
        : String(req.body?.key || "").trim();

      if (!rawKey || rawKey.length < 8) {
        throw new AppError("Khóa bảo mật Webhook phải có ít nhất 8 ký tự.", 400);
      }
      if (/^https?:\/\//i.test(rawKey)) {
        throw new AppError("Vui lòng nhập khóa bảo mật (không dán đường dẫn URL vào ô Key).", 400);
      }
      if (rawKey.includes("***")) {
        throw new AppError("Vui lòng nhập khóa mới đầy đủ (không dùng chuỗi đã che).", 400);
      }

      const saved = await securityService.upsertSecret("PAYMENT_WEBHOOK_API_KEY", rawKey);
      return sendSuccess(
        res,
        {
          is_key_set: Boolean(saved?.is_set),
          masked_key: saved?.masked_value || "",
          ...(shouldGenerate ? { generated_key: rawKey } : {}),
        },
        "Đã lưu khóa bảo mật Webhook trên website",
        200
      );
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/payments/sepay-webhook
// Header bắt buộc: Authorization: Apikey <PAYMENT_WEBHOOK_API_KEY>
router.post("/payments/sepay-webhook", async (req, res, next) => {
  try {
    const expectedKey = await securityService.getSecretValue("PAYMENT_WEBHOOK_API_KEY");
    if (!expectedKey) {
      throw new AppError("Chưa cấu hình PAYMENT_WEBHOOK_API_KEY trên website", 503);
    }

    const authHeader = String(req.headers.authorization || "").trim();
    const providedKey = authHeader.replace(/^(?:Apikey|Bearer)\s+/i, "").trim();
    if (!safeEqual(providedKey, expectedKey)) {
      throw new AppError("Webhook API key không hợp lệ", 401);
    }

    const payload = req.body || {};
    if (String(payload.transferType || "in").toLowerCase() !== "in") {
      return sendSuccess(res, { ignored: true, reason: "outgoing_transfer" }, "ignored", 200);
    }

    const orderId = extractOrderIdFromTransfer(payload);
    if (!orderId) {
      return sendSuccess(res, { ignored: true, reason: "order_code_not_found" }, "ignored", 200);
    }

    let order = await Order.findByPk(orderId);
    if (!order || order.deleted_at) {
      return sendSuccess(res, { ignored: true, reason: "order_not_found" }, "ignored", 200);
    }

    order = await orderService.cancelExpiredBankOrderById(order.id);

    if (order.status === "cancelled") {
      return sendSuccess(res, { ignored: true, reason: "order_cancelled" }, "ignored", 200);
    }

    if (order.status !== "pending") {
      return sendSuccess(res, { ok: true, alreadyPaid: true, orderId }, "already_paid", 200);
    }

    const transferAmount = Number(payload.transferAmount || 0);
    const orderTotal = Number(order.total_amount || 0);
    if (!Number.isFinite(transferAmount) || transferAmount < orderTotal) {
      return sendSuccess(
        res,
        { ignored: true, reason: "underpaid", expected: orderTotal, received: transferAmount },
        "underpaid",
        200,
      );
    }

    await order.update({ status: "confirmed", payment_method: "BANK", payment_status: "paid" });

    return sendSuccess(
      res,
      { ok: true, orderId, status: "confirmed", transferAmount },
      "payment_confirmed",
      200,
    );
  } catch (err) {
    return next(err);
  }
});

// GET /api/payments/order/:id/status
router.get("/payments/order/:id/status", authenticate, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new AppError("Mã đơn hàng không hợp lệ", 400);
    }

    let order = await Order.findByPk(orderId);
    if (!order || order.deleted_at) throw new AppError("Không tìm thấy đơn hàng", 404);
    if (order.user_id !== req.user.id) throw new AppError("Forbidden", 403);

    order = await orderService.cancelExpiredBankOrderById(order.id);
    const expired =
      order.payment_method === "BANK" &&
      order.payment_status !== "paid" &&
      order.status === "cancelled" &&
      Boolean(order.payment_expires_at && new Date(order.payment_expires_at).getTime() <= Date.now());

    return sendSuccess(
      res,
      {
        id: order.id,
        status: order.status,
        total_amount: Number(order.total_amount || 0),
        paid: order.status !== "pending" && order.status !== "cancelled",
        expired,
        payment_expires_at: order.payment_expires_at || null,
      },
      "success",
      200,
    );
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
module.exports.extractOrderIdFromTransfer = extractOrderIdFromTransfer;
