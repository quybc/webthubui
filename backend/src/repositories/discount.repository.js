const { Discount, DiscountTarget, Order } = require("../models");
const { Op } = require("sequelize");

/**
 * Discount Repository - Thao tác Database cho Khuyến mãi
 */

const findAll = async (query = {}) => {
  const { search, is_active, promotion_type } = query;
  const where = {};

  if (search) {
    where[Op.or] = [
      { code: { [Op.like]: `%${search}%` } },
      { name: { [Op.like]: `%${search}%` } }
    ];
  }

  if (is_active !== undefined) {
    where.is_active = is_active;
  }

  if (promotion_type) {
    where.promotion_type = promotion_type;
  }

  return await Discount.findAll({
    where,
    include: [
      { model: DiscountTarget, as: "targets" }
    ],
    order: [["created_at", "DESC"]],
  });
};

const findById = async (id) => {
  return await Discount.findByPk(id, {
    include: [
      { model: DiscountTarget, as: "targets" }
    ]
  });
};

const findByCode = async (code) => {
  if (!code) return null;
  return await Discount.findOne({
    where: { code },
    include: [
      { model: DiscountTarget, as: "targets" }
    ]
  });
};

const create = async (payload) => {
  const sequelize = require("../config/database");
  const transaction = await sequelize.transaction();
  try {
    const { targets, ...discountData } = payload;
    const discount = await Discount.create(discountData, { transaction });
    
    if (targets && targets.length > 0) {
      const targetPayloads = targets.map((t) => ({
        ...t,
        discount_id: discount.id,
      }));
      await DiscountTarget.bulkCreate(targetPayloads, { transaction });
    }
    
    await transaction.commit();
    return await findById(discount.id);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const updateById = async (id, payload) => {
  const sequelize = require("../config/database");
  const transaction = await sequelize.transaction();
  try {
    const { targets, ...discountData } = payload;
    const discount = await Discount.findByPk(id, { transaction });
    if (!discount) {
      await transaction.rollback();
      return null;
    }
    
    await discount.update(discountData, { transaction });
    
    if (targets !== undefined) {
      // Re-create targets for this campaign
      await DiscountTarget.destroy({ where: { discount_id: id }, transaction });
      if (targets && targets.length > 0) {
        const targetPayloads = targets.map((t) => ({
          ...t,
          discount_id: id,
        }));
        await DiscountTarget.bulkCreate(targetPayloads, { transaction });
      }
    }
    
    await transaction.commit();
    return await findById(id);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const deleteById = async (id) => {
  const sequelize = require("../config/database");
  const transaction = await sequelize.transaction();
  try {
    await DiscountTarget.destroy({ where: { discount_id: id }, transaction });
    const count = await Discount.destroy({ where: { id }, transaction });
    await transaction.commit();
    return count > 0;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const toDateKey = (date) => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const toShortDateLabel = (dateKey) => {
  const [, m, d] = dateKey.split("-");
  return `${d}/${m}`;
};

// shortcut: aggregates orders in JS to avoid MySQL/MariaDB GROUP BY ambiguities; move to SQL if orders exceed ~100k.
const buildPromotionAnalytics = (discounts, orders, options = {}) => {
  const now = options.now ? new Date(options.now) : new Date();
  const rawDays = options.days;
  const parsedDays = rawDays && rawDays !== "all" ? Number(rawDays) : null;
  const periodDays = Number.isFinite(parsedDays) && parsedDays > 0 ? Math.floor(parsedDays) : null;

  const isVoucherActive = (d) =>
    Boolean(d.is_active) &&
    d.status === "active" &&
    now >= new Date(d.start_date) &&
    now <= new Date(d.end_date);

  const byDiscount = new Map();
  for (const d of discounts) {
    byDiscount.set(d.id, {
      discount: d,
      usedOrders: 0,
      cancelledOrders: 0,
      totalCost: 0,
      totalRevenue: 0,
      grossRevenue: 0,
      customers: new Set(),
      lastUsedAt: null,
    });
  }

  let totalOrdersAll = 0;
  let ordersWithVoucher = 0;
  let totalUsageCount = 0;
  let cancelledUsageCount = 0;
  let totalCost = 0;
  let attributedRevenue = 0;
  let attributedGrossRevenue = 0;
  let revenueWithoutVoucher = 0;
  let ordersWithoutVoucher = 0;
  const allVoucherCustomers = new Set();
  const trendMap = new Map();

  for (const o of orders) {
    const isCancelled = o.status === "cancelled";
    const shippingFee = Number(o.shipping_fee || 0);
    const gross = Number(o.total_amount || 0);
    const netProduct = Math.max(0, gross - shippingFee);
    const discountAmount = Number(o.discount_amount || 0);
    const discountId = o.discount_id ? Number(o.discount_id) : null;

    if (!isCancelled) {
      totalOrdersAll += 1;
    }

    if (!discountId) {
      if (!isCancelled) {
        ordersWithoutVoucher += 1;
        revenueWithoutVoucher += netProduct;
      }
      continue;
    }

    if (!byDiscount.has(discountId)) {
      byDiscount.set(discountId, {
        discount: {
          id: discountId,
          code: null,
          name: `Voucher #${discountId} (đã xóa)`,
          promotion_type: "coupon",
          discount_type: "fixed",
          discount_value: 0,
          status: "expired",
          is_active: false,
          start_date: o.createdAt,
          end_date: o.createdAt,
          usage_limit: 0,
          usage_count: 0,
        },
        usedOrders: 0,
        cancelledOrders: 0,
        totalCost: 0,
        totalRevenue: 0,
        grossRevenue: 0,
        customers: new Set(),
        lastUsedAt: null,
      });
    }

    const bucket = byDiscount.get(discountId);
    if (isCancelled) {
      bucket.cancelledOrders += 1;
      cancelledUsageCount += 1;
      continue;
    }

    bucket.usedOrders += 1;
    bucket.totalCost += discountAmount;
    bucket.totalRevenue += netProduct;
    bucket.grossRevenue += gross;
    if (o.user_id != null) {
      bucket.customers.add(o.user_id);
      allVoucherCustomers.add(o.user_id);
    }
    const rawCreatedAt = o.createdAt || o.created_at;
    const createdAtIso = rawCreatedAt ? new Date(rawCreatedAt).toISOString() : null;
    if (createdAtIso && (!bucket.lastUsedAt || createdAtIso > bucket.lastUsedAt)) {
      bucket.lastUsedAt = createdAtIso;
    }

    ordersWithVoucher += 1;
    totalUsageCount += 1;
    totalCost += discountAmount;
    attributedRevenue += netProduct;
    attributedGrossRevenue += gross;

    if (rawCreatedAt) {
      const key = toDateKey(rawCreatedAt);
      const t = trendMap.get(key) || { date: key, label: toShortDateLabel(key), orders: 0, cost: 0, revenue: 0 };
      t.orders += 1;
      t.cost += discountAmount;
      t.revenue += netProduct;
      trendMap.set(key, t);
    }
  }

  const campaigns = Array.from(byDiscount.values())
    .map((b) => {
      const d = b.discount;
      const usageLimit = Number(d.usage_limit || 0);
      const usageCount = Number(d.usage_count || 0);
      const effectiveUsed = periodDays ? b.usedOrders : Math.max(b.usedOrders, 0);
      const usageBasis = Math.max(usageCount, b.usedOrders + b.cancelledOrders);
      const usageRate = usageLimit > 0 ? Math.min(100, Math.round((usageBasis / usageLimit) * 100)) : null;
      const currentlyActive = isVoucherActive(d);
      const roi = b.totalCost > 0 ? Number((b.totalRevenue / b.totalCost).toFixed(2)) : 0;
      const avgOrderValue = b.usedOrders > 0 ? Math.round(b.totalRevenue / b.usedOrders) : 0;

      return {
        discount_id: d.id,
        code: d.code || null,
        name: d.name || null,
        promotion_type: d.promotion_type || "coupon",
        discount_type: d.discount_type || "fixed",
        discount_value: Number(d.discount_value || 0),
        status: d.status,
        is_active: Boolean(d.is_active),
        isCurrentlyActive: currentlyActive,
        start_date: d.start_date,
        end_date: d.end_date,
        usage_limit: usageLimit,
        usage_count: usageCount,
        usedOrders: effectiveUsed,
        cancelledOrders: b.cancelledOrders,
        usageRate,
        uniqueCustomers: b.customers.size,
        totalCost: Math.round(b.totalCost),
        totalRevenue: Math.round(b.totalRevenue),
        grossRevenue: Math.round(b.grossRevenue),
        avgOrderValue,
        roi,
        lastUsedAt: b.lastUsedAt,
      };
    })
    .sort((a, b) => {
      if (a.isCurrentlyActive !== b.isCurrentlyActive) return a.isCurrentlyActive ? -1 : 1;
      if (b.totalRevenue !== a.totalRevenue) return b.totalRevenue - a.totalRevenue;
      return b.usedOrders - a.usedOrders;
    });

  // Actionable alerts for active/running vouchers
  const alerts = [];
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  for (const c of campaigns) {
    if (!c.isCurrentlyActive) continue;
    const label = c.code || c.name || `#${c.discount_id}`;
    if (c.usage_limit > 0 && c.usage_count >= c.usage_limit) {
      alerts.push({
        type: "exhausted",
        severity: "danger",
        discount_id: c.discount_id,
        code: c.code,
        message: `${label} đã hết lượt sử dụng (${c.usage_count}/${c.usage_limit}).`,
      });
    } else if (c.usage_limit > 0 && c.usageRate !== null && c.usageRate >= 80) {
      alerts.push({
        type: "near_limit",
        severity: "warning",
        discount_id: c.discount_id,
        code: c.code,
        message: `${label} sắp hết lượt (${c.usage_count}/${c.usage_limit} • ${c.usageRate}%).`,
      });
    }
    const endMs = new Date(c.end_date).getTime() - now.getTime();
    if (endMs > 0 && endMs <= sevenDaysMs) {
      const daysLeft = Math.max(1, Math.ceil(endMs / (24 * 60 * 60 * 1000)));
      alerts.push({
        type: "expiring_soon",
        severity: "warning",
        discount_id: c.discount_id,
        code: c.code,
        message: `${label} sẽ hết hạn sau ${daysLeft} ngày.`,
      });
    }
    if (c.usedOrders === 0 && c.usage_count === 0) {
      alerts.push({
        type: "unused",
        severity: "info",
        discount_id: c.discount_id,
        code: c.code,
        message: `${label} đang hoạt động nhưng chưa có đơn hàng nào sử dụng.`,
      });
    }
  }

  // Build daily trend
  let dailyTrend = [];
  const chartDays = periodDays === 7 ? 7 : periodDays === 30 ? 30 : 14;
  for (let i = chartDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = toDateKey(d);
    dailyTrend.push(trendMap.get(key) || { date: key, label: toShortDateLabel(key), orders: 0, cost: 0, revenue: 0 });
  }
  const hasRecentTrend = dailyTrend.some((d) => d.orders > 0);
  if (!hasRecentTrend && trendMap.size > 0) {
    dailyTrend = Array.from(trendMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);
  }

  const activeVouchers = campaigns.filter((c) => c.isCurrentlyActive).length;
  const originalSubtotal = attributedRevenue + totalCost;
  const summary = {
    activeVouchers,
    totalVouchers: discounts.length,
    totalOrdersAll,
    ordersWithVoucher,
    voucherOrderRate: totalOrdersAll > 0 ? Number(((ordersWithVoucher / totalOrdersAll) * 100).toFixed(1)) : 0,
    totalUsageCount,
    cancelledUsageCount,
    totalCost: Math.round(totalCost),
    attributedRevenue: Math.round(attributedRevenue),
    attributedGrossRevenue: Math.round(attributedGrossRevenue),
    avgOrderValueWithVoucher: ordersWithVoucher > 0 ? Math.round(attributedRevenue / ordersWithVoucher) : 0,
    avgOrderValueWithoutVoucher: ordersWithoutVoucher > 0 ? Math.round(revenueWithoutVoucher / ordersWithoutVoucher) : 0,
    avgDiscountRate: originalSubtotal > 0 ? Number(((totalCost / originalSubtotal) * 100).toFixed(1)) : 0,
    uniqueCustomers: allVoucherCustomers.size,
    roi: totalCost > 0 ? Number((attributedRevenue / totalCost).toFixed(2)) : 0,
    periodDays: periodDays || "all",
  };

  return { summary, campaigns, dailyTrend, alerts };
};

const getPromotionKPIs = async () => {
  const report = await getPromotionAnalyticsReport({ days: "all" });
  return {
    activeCampaigns: report.summary.activeVouchers,
    totalUsage: report.summary.totalUsageCount,
    totalCost: report.summary.totalCost,
    attributedRevenue: report.summary.attributedRevenue,
    roi: report.summary.roi,
  };
};

const getPromotionAnalyticsReport = async (query = {}) => {
  const rawDays = query?.days;
  const parsedDays = rawDays && rawDays !== "all" ? Number(rawDays) : null;
  const periodDays = Number.isFinite(parsedDays) && parsedDays > 0 ? Math.floor(parsedDays) : null;

  const orderWhere = {};
  if (periodDays) {
    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(startDate.getDate() - (periodDays - 1));
    orderWhere.createdAt = { [Op.gte]: startDate };
  }

  const [discounts, orders] = await Promise.all([
    Discount.findAll({ raw: true, order: [["created_at", "DESC"]] }),
    Order.findAll({
      where: orderWhere,
      attributes: [
        "id",
        "user_id",
        "status",
        "discount_id",
        "discount_amount",
        "sub_total",
        "shipping_fee",
        "total_amount",
        "createdAt",
      ],
      raw: true,
    }),
  ]);

  return buildPromotionAnalytics(discounts, orders, { days: rawDays });
};

module.exports = {
  findAll,
  findById,
  findByCode,
  create,
  updateById,
  deleteById,
  buildPromotionAnalytics,
  getPromotionKPIs,
  getPromotionAnalyticsReport
};
