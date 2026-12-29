const userService = require("../services/user.service");
const { sendSuccess } = require("../utils/response");

const toRelativePath = (filePath) => {
  if (!filePath) return null;
  return filePath.replace(/\\/g, "/");
};

const getUsers = async (req, res, next) => {
  try {
    const result = await userService.listUsers(req.query);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await userService.getUser(req.user.id);
    return sendSuccess(res, user, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const user = await userService.updateUser(req.user.id, req.body);
    return sendSuccess(res, user, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await userService.getUser(req.params.id);
    return sendSuccess(res, user, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const user = await userService.updateUser(req.params.id, req.body);
    return sendSuccess(res, user, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    await userService.deleteUser(req.params.id);
    return sendSuccess(res, {}, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const sendWholesaleOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await userService.sendWholesaleOtp({ email });
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const verifyWholesaleOtp = async (req, res, next) => {
  try {
    const { email, otp_code } = req.body;
    const result = await userService.verifyWholesaleOtp({ email, otp_code });
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const registerWholesale = async (req, res, next) => {
  try {
    const payload = {
      ...req.body,
      id_card_front: toRelativePath(req.files?.id_card_front?.[0]?.path),
      id_card_back: toRelativePath(req.files?.id_card_back?.[0]?.path),
      business_license: toRelativePath(req.files?.business_license?.[0]?.path),
      store_photos: req.files?.store_photos?.map((f) => toRelativePath(f.path)) || [],
    };
    const result = await userService.registerWholesale(payload);
    return sendSuccess(res, result, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const upgradeWholesale = async (req, res, next) => {
  try {
    const result = await userService.upgradeWholesale(req.user.id, req.body);
    return sendSuccess(res, result, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const getWholesaleStatusByEmail = async (req, res, next) => {
  try {
    const { email } = req.query;
    const result = await userService.getWholesaleStatusByEmail(email);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getWholesaleApplications = async (req, res, next) => {
  try {
    const result = await userService.listWholesaleApplications(req.query);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const approveWholesale = async (req, res, next) => {
  try {
    const result = await userService.approveWholesale(req.params.id, req.user?.id, req.body?.note);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const rejectWholesale = async (req, res, next) => {
  try {
    const result = await userService.rejectWholesale(req.params.id, req.body?.note, req.user?.id);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const requestMoreInfoWholesale = async (req, res, next) => {
  try {
    const result = await userService.requestMoreInfoWholesale(req.params.id, req.body?.note, req.user?.id);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getWholesaleReviewHistory = async (req, res, next) => {
  try {
    const result = await userService.getWholesaleReviewHistory(req.params.id);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const exportUsersExcel = async (req, res, next) => {
  try {
    const buffer = await userService.exportUsersExcel(req.query);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader("Content-Disposition", "attachment; filename=users.xlsx");
    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
};

const exportUsersPdf = async (req, res, next) => {
  try {
    const buffer = await userService.exportUsersPdf(req.query);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=users.pdf");
    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
};

const getUserStats = async (req, res, next) => {
  try {
    const stats = await userService.getUserStats();
    return sendSuccess(res, stats, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const listStaff = async (req, res, next) => {
  try {
    const result = await userService.listStaff(req.query);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const getStaffById = async (req, res, next) => {
  try {
    const result = await userService.getStaffById(req.params.id);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const createStaff = async (req, res, next) => {
  try {
    const result = await userService.createStaff(req.body || {});
    return sendSuccess(res, result, "success", 201);
  } catch (err) {
    return next(err);
  }
};

const updateStaff = async (req, res, next) => {
  try {
    const result = await userService.updateStaff(req.params.id, req.body || {});
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const updateStaffPermissions = async (req, res, next) => {
  try {
    const result = await userService.updateStaffPermissions(req.params.id, req.body?.permissions || []);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const updateStaffStatus = async (req, res, next) => {
  try {
    const result = await userService.updateStaffStatus(req.params.id, req.body?.is_active);
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

const deleteStaff = async (req, res, next) => {
  try {
    const result = await userService.deleteStaff(req.params.id, req.user);
    return sendSuccess(res, result, "Đã xóa tài khoản thành công", 200);
  } catch (err) {
    return next(err);
  }
};

const getPermissionCatalog = async (_req, res, next) => {
  try {
    const result = await userService.getPermissionCatalog();
    return sendSuccess(res, result, "success", 200);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getUsers,
  getMe,
  updateMe,
  getUserById,
  updateUser,
  deleteUser,
  sendWholesaleOtp,
  verifyWholesaleOtp,
  registerWholesale,
  upgradeWholesale,
  getWholesaleStatusByEmail,
  getWholesaleApplications,
  approveWholesale,
  rejectWholesale,
  requestMoreInfoWholesale,
  getWholesaleReviewHistory,
  exportUsersExcel,
  exportUsersPdf,
  getUserStats,
  listStaff,
  getStaffById,
  createStaff,
  updateStaff,
  updateStaffPermissions,
  updateStaffStatus,
  deleteStaff,
  getPermissionCatalog,
};
