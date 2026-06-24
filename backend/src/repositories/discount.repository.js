const { Discount, DiscountTarget, DiscountUsage } = require("../models");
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

const getPromotionKPIs = async () => {
  const sequelize = require("../config/database");
  
  const activeCount = await Discount.count({
    where: {
      is_active: true,
      end_date: { [Op.gt]: new Date() }
    }
  });

  const totals = await Discount.findOne({
    attributes: [
      [sequelize.fn("SUM", sequelize.col("usage_count")), "totalUsage"]
    ],
    raw: true
  });

  const usageStats = await DiscountUsage.findOne({
    attributes: [
      [sequelize.fn("SUM", sequelize.col("discount_amount")), "totalCost"],
      [sequelize.fn("SUM", sequelize.col("attributed_revenue")), "totalRevenue"]
    ],
    raw: true
  });

  return {
    activeCampaigns: activeCount,
    totalUsage: Number(totals?.totalUsage || 0),
    totalCost: Number(usageStats?.totalCost || 0),
    attributedRevenue: Number(usageStats?.totalRevenue || 0),
    roi: usageStats?.totalCost > 0 ? Number((Number(usageStats.totalRevenue) / Number(usageStats.totalCost)).toFixed(2)) : 0
  };
};

const getPromotionAnalyticsReport = async () => {
  const sequelize = require("../config/database");

  const campaignsPerformance = await DiscountUsage.findAll({
    attributes: [
      "discount_id",
      [sequelize.fn("COUNT", sequelize.col("id")), "usageCount"],
      [sequelize.fn("SUM", sequelize.col("discount_amount")), "totalCost"],
      [sequelize.fn("SUM", sequelize.col("attributed_revenue")), "totalRevenue"]
    ],
    include: [{
      model: Discount,
      attributes: ["name", "code", "promotion_type"]
    }],
    group: ["discount_id", "Discount.id"],
    order: [[sequelize.literal("SUM(attributed_revenue)"), "DESC"]],
    raw: true,
    nest: true
  });

  return campaignsPerformance;
};

module.exports = {
  findAll,
  findById,
  findByCode,
  create,
  updateById,
  deleteById,
  getPromotionKPIs,
  getPromotionAnalyticsReport
};
