const discountService = require("../services/discount.service");
const { sendSuccess } = require("../utils/response");

/**
 * Discount Controller - Tiếp nhận Request & trả về Response cho Khuyến mãi
 */

const getDiscounts = async (req, res, next) => {
  try {
    const discounts = await discountService.getAllDiscounts(req.query);
    return sendSuccess(res, discounts, "success");
  } catch (error) {
    next(error);
  }
};

const getActiveDiscounts = async (req, res, next) => {
  try {
    const discounts = await discountService.getActiveDiscounts();
    return sendSuccess(res, discounts, "success");
  } catch (error) {
    next(error);
  }
};

const getDiscountById = async (req, res, next) => {
  try {
    const discount = await discountService.getDiscountById(req.params.id);
    return sendSuccess(res, discount, "success");
  } catch (error) {
    next(error);
  }
};

const createDiscount = async (req, res, next) => {
  try {
    const discount = await discountService.createDiscount(req.body);
    return sendSuccess(res, discount, "Thêm mã giảm giá thành công", 201);
  } catch (error) {
    next(error);
  }
};

const updateDiscount = async (req, res, next) => {
  try {
    const discount = await discountService.updateDiscount(req.params.id, req.body);
    return sendSuccess(res, discount, "Cập nhật mã giảm giá thành công");
  } catch (error) {
    next(error);
  }
};

const deleteDiscount = async (req, res, next) => {
  try {
    await discountService.deleteDiscount(req.params.id);
    return sendSuccess(res, {}, "Xóa mã giảm giá thành công");
  } catch (error) {
    next(error);
  }
};

const validateDiscount = async (req, res, next) => {
  try {
    const { code, order_amount, items } = req.body;
    // req.user được điền nếu đi qua authenticate / optionalAuthenticate middleware
    const user = req.user || null;
    
    const discount = await discountService.validateDiscount(code, order_amount, user, items);
    
    // Tính toán số tiền được giảm
    let discount_amount = 0;
    if (discount.promotion_type === "free_shipping") {
      discount_amount = Number(discount.shipping_max_value || discount.discount_value || 0);
    } else if (discount.discount_type === "percentage") {
      discount_amount = (Number(order_amount) * Number(discount.discount_value)) / 100;
      if (discount.max_discount_amount && discount_amount > discount.max_discount_amount) {
        discount_amount = Number(discount.max_discount_amount);
      }
    } else {
      discount_amount = Number(discount.discount_value);
    }

    return sendSuccess(res, {
      discount,
      discount_amount,
    }, "Mã giảm giá hợp lệ");
  } catch (error) {
    next(error);
  }
};

const getPromotionKPIs = async (req, res, next) => {
  try {
    const stats = await discountService.getPromotionKPIs();
    return sendSuccess(res, stats, "success");
  } catch (error) {
    next(error);
  }
};

const getPromotionAnalyticsReport = async (req, res, next) => {
  try {
    const report = await discountService.getPromotionAnalyticsReport(req.query);
    return sendSuccess(res, report, "success");
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDiscounts,
  getActiveDiscounts,
  getDiscountById,
  createDiscount,
  updateDiscount,
  deleteDiscount,
  validateDiscount,
  getPromotionKPIs,
  getPromotionAnalyticsReport
};
