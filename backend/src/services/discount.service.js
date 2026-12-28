const discountRepository = require("../repositories/discount.repository");
const AppError = require("../utils/appError");

/**
 * Discount Service - Xử lý Business Logic cho Khuyến mãi
 */

const getAllDiscounts = async (query) => {
  return await discountRepository.findAll(query);
};

const getActiveDiscounts = async () => {
  const discounts = await discountRepository.findAll({ is_active: true });
  const now = new Date();
  
  // Lọc các mã hợp lệ về thời gian và lượt dùng
  const activeDiscounts = discounts.filter((discount) => {
    const start = new Date(discount.start_date);
    const end = new Date(discount.end_date);
    const isValidDate = now >= start && now <= end;
    const isAvailable = discount.usage_limit === 0 || discount.usage_count < discount.usage_limit;
    return isValidDate && isAvailable && discount.status === "active";
  });

  const { Product } = require("../models");
  const result = [];

  for (const discount of activeDiscounts) {
    const discountJson = discount.toJSON();
    if (
      discountJson.promotion_type === "bundle" ||
      discountJson.promotion_type === "gift" ||
      discountJson.target_type === "specific_products"
    ) {
      const targets = discountJson.targets || [];
      const productIds = targets
        .filter(
          (t) =>
            t.target_type === "bundle_item" ||
            t.target_type === "apply_product" ||
            t.target_type === "gift_item"
        )
        .map((t) => t.target_id);

      if (productIds.length > 0) {
        const products = await Product.findAll({
          where: { id: productIds, is_active: true },
          attributes: [
            "id",
            "name",
            "price_retail",
            "price_wholesale",
            "cover_image",
            "images",
            "brand",
            "is_flash_sale",
            "flash_sale_percent",
            "stock"
          ]
        });

        const productMap = {};
        products.forEach((p) => {
          productMap[p.id] = p.toJSON();
        });

        discountJson.targets = targets.map((t) => {
          if (
            t.target_type === "bundle_item" ||
            t.target_type === "apply_product" ||
            t.target_type === "gift_item"
          ) {
            t.product = productMap[t.target_id] || null;
          }
          return t;
        });
      }
    }
    result.push(discountJson);
  }

  return result;
};

const getDiscountById = async (id) => {
  const discount = await discountRepository.findById(id);
  if (!discount) {
    throw new AppError("Không tìm thấy mã giảm giá", 404);
  }
  return discount;
};

const createDiscount = async (payload) => {
  // Tự động sinh mã nếu là khuyến mãi tự động hoặc các chương trình đặc biệt không có code nhập tay
  if (!payload.code && payload.auto_apply) {
    payload.code = `AUTO_${Date.now()}`;
  }

  if (payload.code) {
    const existing = await discountRepository.findByCode(payload.code);
    if (existing) {
      throw new AppError("Mã giảm giá đã tồn tại", 400);
    }
  }

  // Validate dates
  if (new Date(payload.start_date) >= new Date(payload.end_date)) {
    throw new AppError("Ngày kết thúc phải sau ngày bắt đầu", 400);
  }

  return await discountRepository.create(payload);
};

const updateDiscount = async (id, payload) => {
  const discount = await discountRepository.findById(id);
  if (!discount) {
    throw new AppError("Không tìm thấy mã giảm giá", 404);
  }

  if (payload.code && payload.code !== discount.code) {
    const existing = await discountRepository.findByCode(payload.code);
    if (existing) {
      throw new AppError("Mã giảm giá đã tồn tại", 400);
    }
  }

  if (payload.start_date && payload.end_date) {
    if (new Date(payload.start_date) >= new Date(payload.end_date)) {
      throw new AppError("Ngày kết thúc phải sau ngày bắt đầu", 400);
    }
  }

  return await discountRepository.updateById(id, payload);
};

const deleteDiscount = async (id) => {
  const success = await discountRepository.deleteById(id);
  if (!success) {
    throw new AppError("Không tìm thấy mã giảm giá", 404);
  }
  return true;
};

/**
 * Xác thực mã giảm giá
 * @param {string} code - Mã giảm giá
 * @param {number} orderAmount - Giá trị đơn hàng
 * @param {object} user - Thông tin khách hàng
 * @param {array} items - Danh sách vật phẩm trong giỏ
 * @returns {Discount} - Trả về model Discount nếu hợp lệ
 */
const validateDiscount = async (code, orderAmount, user = null, items = []) => {
  const discount = await discountRepository.findByCode(code);

  if (!discount) {
    throw new AppError("Mã giảm giá không hợp lệ hoặc đã hết hạn", 400);
  }

  if (!discount.is_active || discount.status !== "active") {
    throw new AppError("Mã giảm giá đã bị ngưng hoạt động", 400);
  }

  const now = new Date();
  if (now < new Date(discount.start_date)) {
    throw new AppError("Mã giảm giá chưa đến thời gian áp dụng", 400);
  }

  if (now > new Date(discount.end_date)) {
    throw new AppError("Mã giảm giá đã hết hạn", 400);
  }

  if (discount.usage_limit > 0 && discount.usage_count >= discount.usage_limit) {
    throw new AppError("Mã giảm giá đã hết lượt sử dụng", 400);
  }

  // Phân khúc khách hàng
  if (discount.customer_segment !== "all") {
    if (!user) {
      throw new AppError("Vui lòng đăng nhập để sử dụng mã này", 400);
    }
    if (discount.customer_segment === "wholesale" && user.customer_type !== "wholesale") {
      throw new AppError("Mã giảm giá này chỉ dành riêng cho khách hàng sỉ", 400);
    }
    if (discount.customer_segment === "retail" && user.customer_type !== "retail") {
      throw new AppError("Mã giảm giá này chỉ dành riêng cho khách hàng lẻ", 400);
    }
  }

  // Lọc hạng thành viên
  if (discount.allowed_membership_levels && discount.allowed_membership_levels !== "all") {
    if (!user) {
      throw new AppError("Mã giảm giá này chỉ áp dụng cho một số hạng thành viên nhất định. Vui lòng đăng nhập.", 400);
    }
    
    const userService = require("./user.service");
    const fullUser = await userService.getUser(user.id);
    const userLevel = fullUser.customer_level || "Silver";
    
    const allowedLevels = discount.allowed_membership_levels.split(",").map(lvl => lvl.trim());
    if (!allowedLevels.includes(userLevel)) {
      const levelMap = {
        Silver: "Bạc",
        Gold: "Vàng",
        Platinum: "Bạch Kim"
      };
      const vietnameseAllowed = allowedLevels.map(lvl => levelMap[lvl] || lvl).join(", ");
      throw new AppError(`Mã giảm giá này chỉ áp dụng cho hạng thành viên: ${vietnameseAllowed}. Hạng hiện tại của bạn là: ${levelMap[userLevel] || userLevel}.`, 400);
    }
  }

  // Giá trị tối thiểu
  if (Number(orderAmount) < Number(discount.min_order_amount)) {
    throw new AppError(`Đơn hàng tối thiểu để áp dụng mã này là ${discount.min_order_amount.toLocaleString("vi-VN")}đ`, 400);
  }

  // Kiểm tra target sản phẩm / danh mục
  if (discount.target_type !== "all_products") {
    if (!items || items.length === 0) {
      throw new AppError("Khuyến mãi áp dụng cho sản phẩm cụ thể, giỏ hàng trống", 400);
    }

    const targets = discount.targets || [];
    const targetIds = targets.map((t) => Number(t.target_id));

    if (discount.target_type === "specific_products") {
      const hasQualifyingItem = items.some((item) => targetIds.includes(Number(item.product_id || item.id)));
      if (!hasQualifyingItem) {
        throw new AppError("Giỏ hàng không chứa sản phẩm nằm trong diện khuyến mại", 400);
      }
    } else if (discount.target_type === "specific_categories") {
      const hasQualifyingItem = items.some((item) => targetIds.includes(Number(item.category_id)));
      if (!hasQualifyingItem) {
        throw new AppError("Giỏ hàng không chứa sản phẩm thuộc danh mục được áp dụng mã này", 400);
      }
    }
  }

  return discount;
};

const getPromotionKPIs = async () => {
  return await discountRepository.getPromotionKPIs();
};

const getPromotionAnalyticsReport = async (query = {}) => {
  return await discountRepository.getPromotionAnalyticsReport(query);
};

module.exports = {
  getAllDiscounts,
  getActiveDiscounts,
  getDiscountById,
  createDiscount,
  updateDiscount,
  deleteDiscount,
  validateDiscount,
  getPromotionKPIs,
  getPromotionAnalyticsReport
};
