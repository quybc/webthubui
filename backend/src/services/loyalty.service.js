const userRepository = require("../repositories/user.repository");
const { PancakeCustomer, Profile } = require("../models");
const AppError = require("../utils/appError");

/**
 * Tính toán và cập nhật hạng thành viên VIP cho một user cụ thể
 * @param {number} userId - ID của User cần tính toán
 * @returns {Promise<object>} - Trả về thông tin VIP đã được cập nhật
 */
const recalculateUserLevel = async (userId) => {
  if (!userId) {
    throw new AppError("User ID là bắt buộc", 400);
  }

  // 1. Lấy thông tin User và Profile
  const user = await userRepository.findById(userId);
  if (!user) {
    throw new AppError("Không tìm thấy người dùng", 404);
  }

  const profile = user.Profile;
  if (!profile) {
    throw new AppError("Không tìm thấy thông tin Profile của người dùng", 404);
  }

  // 2. Lấy thống kê đơn hàng trên Web (Chỉ tính các đơn hàng completed)
  const orderSummaries = await userRepository.getOrderSummariesByUserIds([userId]);
  const orderSummary = orderSummaries[0];
  const webOrders = orderSummary ? Number(orderSummary.total_orders) : 0;
  const webSpending = orderSummary ? Number(orderSummary.total_spending || 0) : 0;

  // 3. Lấy dữ liệu Pancake tương ứng theo số điện thoại (nếu có và đã được phê duyệt)
  const phone = profile.phone?.trim();
  let pancakeOrders = 0;
  let pancakeSpending = 0;

  if (phone) {
    const pancakeCust = await PancakeCustomer.findOne({
      where: { phone, is_approved: true }
    });
    if (pancakeCust) {
      pancakeOrders = Number(pancakeCust.order_count || 0);
      pancakeSpending = Number(pancakeCust.purchased_amount || 0);
    }
  }

  // 4. Cộng dồn số liệu Web + Pancake
  const totalOrders = webOrders + pancakeOrders;
  const totalSpending = webSpending + pancakeSpending;

  // 5. Xác định hạng thành viên
  let customerLevel = "Silver";
  if (totalSpending >= 20000000) {
    customerLevel = "Platinum";
  } else if (totalSpending >= 5000000) {
    customerLevel = "Gold";
  }

  // 6. Cập nhật trực tiếp vào bảng profiles
  await profile.update({
    customer_level: customerLevel,
    accumulated_spending: totalSpending,
    total_orders: totalOrders
  });

  return {
    userId,
    customerLevel,
    accumulatedSpending: totalSpending,
    totalOrders
  };
};

module.exports = {
  recalculateUserLevel
};
