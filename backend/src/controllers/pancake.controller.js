const pancakeService = require("../services/pancake.service");
const customerMasterService = require("../services/customerMaster.service");
const { sendSuccess } = require("../utils/response");

/**
 * Lấy cấu hình Pancake hiện tại
 */
const getConfig = async (req, res, next) => {
  try {
    const config = await pancakeService.getConfig();
    return sendSuccess(res, config, "success", 200);
  } catch (err) {
    return next(err);
  }
};

/**
 * Lưu cấu hình Pancake
 */
const saveConfig = async (req, res, next) => {
  try {
    const config = await pancakeService.saveConfig(req.body);
    return sendSuccess(res, config, "success", 200);
  } catch (err) {
    return next(err);
  }
};

/**
 * Kiểm tra kết nối tới Pancake API với cấu hình được gửi lên
 */
const testConnection = async (req, res, next) => {
  try {
    const { shop_id, api_key, api_url } = req.body;
    const result = await pancakeService.testConnection(shop_id, api_key, api_url);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

/**
 * Lấy danh sách khách hàng xem trước từ Pancake (hỗ trợ phân trang)
 */
const previewCustomers = async (req, res, next) => {
  try {
    const page = req.query.page || req.body.page || 1;
    const limit = req.query.limit || req.body.limit || 20;
    const search = req.query.search || req.body.search || "";
    const sort_by = req.query.sort_by || req.body.sort_by || "";
    const sort_order = req.query.sort_order || req.body.sort_order || "desc";
    const source = req.query.source || req.body.source || "api";
    const start_date = req.query.start_date || req.body.start_date || "";
    const end_date = req.query.end_date || req.body.end_date || "";
    const result = await pancakeService.previewCustomers(page, limit, search, sort_by, sort_order, source, start_date, end_date);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

/**
 * Đồng bộ chọn lọc các khách hàng do Admin tích chọn
 */
const syncSelectedCustomers = async (req, res, next) => {
  try {
    const { customers } = req.body;
    const result = await pancakeService.syncSelectedCustomers(customers);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

/**
 * Kích hoạt đồng bộ hóa khách hàng từ Pancake tự động (dự phòng)
 */
const syncCustomers = async (req, res, next) => {
  try {
    const page = req.query.page || req.body.page || null;
    const start_date = req.query.start_date || req.body.start_date || "";
    const end_date = req.query.end_date || req.body.end_date || "";
    const result = await pancakeService.syncCustomers(page, start_date, end_date);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const startBackgroundSync = async (req, res, next) => {
  try {
    const { months } = req.body;
    const result = await pancakeService.startBackgroundSync(months);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getSyncStatus = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const result = pancakeService.getSyncStatus(taskId);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getActiveTask = async (req, res, next) => {
  try {
    const result = pancakeService.getActiveSyncTask();
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const pauseTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const result = pancakeService.pauseSyncTask(taskId);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const resumeTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const result = pancakeService.resumeSyncTask(taskId);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const cancelTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const result = pancakeService.cancelSyncTask(taskId);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const handleWebhook = async (req, res, next) => {
  try {
    const { event, data } = req.body;
    console.log("Nhận Webhook từ Pancake POS:", event, data);

    if (data) {
      let rawPhone = data.phone || data.phone_number;
      if (!rawPhone && Array.isArray(data.shop_customer_addresses) && data.shop_customer_addresses.length > 0) {
        const addr = data.shop_customer_addresses.find(a => a.phone_number);
        if (addr) rawPhone = addr.phone_number;
      }

      if (rawPhone) {
        const phone = String(rawPhone).trim();
        const fullName = String(data.name || data.full_name || "").trim();
        const email = String(data.email || "").trim();
        const pancakeCustomerId = String(data.id || "").trim();
        const orderCount = Number(data.order_count) || 0;
        const purchasedAmount = Number(data.purchased_amount) || 0;
        const lastOrderAt = data.last_order_at ? new Date(data.last_order_at) : null;
        const customerInsertedAt = data.inserted_at || null;

        const pancakeCustomerRepository = require("../repositories/pancakeCustomer.repository");
        const existing = await pancakeCustomerRepository.findByPhone(phone);
        
        if (existing) {
          await pancakeCustomerRepository.update(existing.id, {
            pancake_customer_id: pancakeCustomerId,
            full_name: fullName,
            email: email || null,
            sync_at: new Date(),
            order_count: orderCount,
            purchased_amount: purchasedAmount,
            last_order_at: lastOrderAt,
            is_active: true,
          });
        } else {
          await pancakeCustomerRepository.create({
            pancake_customer_id: pancakeCustomerId,
            full_name: fullName,
            phone: phone,
            email: email || null,
            source: "PANCAKE",
            sync_at: new Date(),
            order_count: orderCount,
            purchased_amount: purchasedAmount,
            last_order_at: lastOrderAt,
            inserted_at: customerInsertedAt,
            is_approved: true,
            is_active: true,
          });
        }
        await customerMasterService.syncFromPancakeCustomer({
          pancake_customer_id: pancakeCustomerId,
          full_name: fullName,
          phone,
          email: email || null,
          order_count: orderCount,
          purchased_amount: purchasedAmount,
          last_order_at: lastOrderAt,
          inserted_at: customerInsertedAt,
          is_active: true,
        });

        // recalculate VIP
        const userRepo = require("../repositories/user.repository");
        const webUser = await userRepo.findByPhone(phone);
        if (webUser) {
          const loyaltyService = require("../services/loyalty.service");
          await loyaltyService.recalculateUserLevel(webUser.id).catch(() => {});
        }
      }
    }

    return sendSuccess(res, { received: true }, "Webhook đã nhận và xử lý", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getConfig,
  saveConfig,
  testConnection,
  previewCustomers,
  syncSelectedCustomers,
  syncCustomers,
  startBackgroundSync,
  getSyncStatus,
  getActiveTask,
  pauseTask,
  resumeTask,
  cancelTask,
  handleWebhook,
};
