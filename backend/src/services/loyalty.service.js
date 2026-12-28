const { Op } = require("sequelize");
const userRepository = require("../repositories/user.repository");
const { Order, SystemSetting } = require("../models");
const AppError = require("../utils/appError");

const LOYALTY_KEYS = [
  "LOYALTY_VND_PER_POINT",
  "LOYALTY_POINTS_PER_UNIT",
  "LOYALTY_TIER_BRONZE_MIN",
  "LOYALTY_TIER_SILVER_MIN",
  "LOYALTY_TIER_DIAMOND_MIN",
  "LOYALTY_START_AT",
];

const getLoyaltyConfig = async () => {
  const rows = await SystemSetting.findAll({ where: { key: LOYALTY_KEYS } });
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const num = (key, fallback) => {
    const parsed = Number(map[key]);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  };
  const rawStart = String(map.LOYALTY_START_AT || "").trim();
  const parsedStart = rawStart ? new Date(rawStart) : null;
  const startAt = parsedStart && !Number.isNaN(parsedStart.getTime()) ? parsedStart : null;

  return {
    vndPerPoint: Math.max(1, num("LOYALTY_VND_PER_POINT", 10000)),
    pointsPerUnit: Math.max(0, num("LOYALTY_POINTS_PER_UNIT", 1)),
    bronzeMin: num("LOYALTY_TIER_BRONZE_MIN", 0),
    silverMin: num("LOYALTY_TIER_SILVER_MIN", 100),
    diamondMin: num("LOYALTY_TIER_DIAMOND_MIN", 500),
    startAt,
  };
};

const resolveTier = (points, cfg) => {
  if (points >= cfg.diamondMin) return "Kim Cương";
  if (points >= cfg.silverMin) return "Bạc";
  return "Đồng";
};

/**
 * Tính toán điểm tích lũy và cập nhật hạng thành viên từ các đơn hàng completed.
 * Nếu có cấu hình LOYALTY_START_AT thì chỉ cộng điểm cho đơn tạo từ thời điểm đó trở đi.
 */
const recalculateUserLevel = async (userId) => {
  if (!userId) {
    throw new AppError("User ID là bắt buộc", 400);
  }

  const user = await userRepository.findById(userId);
  if (!user) {
    throw new AppError("Không tìm thấy người dùng", 404);
  }

  const profile = user.Profile;
  if (!profile) {
    throw new AppError("Không tìm thấy thông tin Profile của người dùng", 404);
  }

  const cfg = await getLoyaltyConfig();
  const orderSummaries = await userRepository.getOrderSummariesByUserIds([userId]);
  const orderSummary = orderSummaries[0];
  const totalOrders = orderSummary ? Number(orderSummary.total_orders) : 0;
  const totalSpending = orderSummary ? Number(orderSummary.total_spending || 0) : 0;

  let eligibleSpending = totalSpending;
  if (cfg.startAt) {
    const sum = await Order.sum("total_amount", {
      where: {
        user_id: userId,
        status: "completed",
        created_at: { [Op.gte]: cfg.startAt },
      },
    });
    eligibleSpending = Number(sum || 0);
  }

  const points = Math.floor(eligibleSpending / cfg.vndPerPoint) * cfg.pointsPerUnit;
  const customerLevel = resolveTier(points, cfg);

  await profile.update({
    customer_level: customerLevel,
    points,
    accumulated_spending: totalSpending,
    total_orders: totalOrders,
  });

  return {
    userId,
    customerLevel,
    points,
    accumulatedSpending: totalSpending,
    eligibleSpending,
    totalOrders,
  };
};

module.exports = {
  getLoyaltyConfig,
  resolveTier,
  recalculateUserLevel,
};
