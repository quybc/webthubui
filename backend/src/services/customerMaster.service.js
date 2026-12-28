const { Op } = require("sequelize");
const customerMasterRepository = require("../repositories/customerMaster.repository");
const userRepository = require("../repositories/user.repository");
const AppError = require("../utils/appError");
const { buildPhoneVariants, normalizeVietnamesePhone } = require("../utils/phone");

const CUSTOMER_SOURCES = {
  WEB: "WEB",
};

const uniqTags = (tags) => Array.from(new Set((Array.isArray(tags) ? tags : []).filter(Boolean)));

const mergeTags = (...tagGroups) => uniqTags(tagGroups.flat().map((item) => String(item || "").trim()).filter(Boolean));

const toPayload = (row) => ({
  id: row.id,
  phone: row.phone,
  phone_normalized: row.phone_normalized,
  full_name: row.full_name || "",
  email: row.email || "",
  source: row.source,
  has_web_account: Boolean(row.has_web_account),
  activation_status: row.activation_status || (row.has_web_account ? "activated" : "synced_only"),
  activation_invited_at: row.activation_invited_at || null,
  activated_at: row.activated_at || null,
  web_user_id: row.web_user_id || null,
  zalo_opt_in_status: row.zalo_opt_in_status,
  can_receive_zalo_campaign: Boolean(row.can_receive_zalo_campaign),
  do_not_contact: Boolean(row.do_not_contact),
  customer_tags: Array.isArray(row.customer_tags) ? row.customer_tags : [],
  order_count: Number(row.order_count) || 0,
  purchased_amount: Number(row.purchased_amount) || 0,
  last_order_at: row.last_order_at || null,
  imported_at: row.imported_at || null,
  last_sync_at: row.last_sync_at || null,
  last_campaign_at: row.last_campaign_at || null,
  is_active: Boolean(row.is_active),
  created_at: row.createdAt,
  updated_at: row.updatedAt,
});

const findExistingWebUser = async (phone) => {
  const variants = buildPhoneVariants(phone);
  if (!variants.length) return null;
  return userRepository.findByPhoneVariants(variants);
};

const syncFromWebUserId = async (userId) => {
  const user = await userRepository.findByIdWithRole(userId);
  if (!user || !user.Profile?.phone) return null;

  const phoneNormalized = normalizeVietnamesePhone(user.Profile.phone);
  if (!phoneNormalized) return null;

  const existing = await customerMasterRepository.findByPhoneNormalized(phoneNormalized);
  const nextTags = mergeTags(existing?.customer_tags || [], user.wholesale_approved ? ["wholesale_interest"] : []);
  const payload = {
    phone: user.Profile.phone.trim(),
    phone_normalized: phoneNormalized,
    full_name: user.Profile.full_name || existing?.full_name || null,
    email: user.email || existing?.email || null,
    has_web_account: true,
    activation_status: "activated",
    activated_at: existing?.activated_at || new Date(),
    web_user_id: user.id,
    source: CUSTOMER_SOURCES.WEB,
    customer_tags: nextTags,
    order_count: Number(user.Profile?.total_orders || existing?.order_count || 0),
    purchased_amount: Number(user.Profile?.accumulated_spending || existing?.purchased_amount || 0),
    is_active: Boolean(user.is_active),
    last_sync_at: new Date(),
  };

  const row = existing
    ? await customerMasterRepository.update(existing.id, payload)
    : await customerMasterRepository.create({
        ...payload,
        last_sync_at: new Date(),
      });

  return toPayload(row);
};

const listCustomers = async (query) => {
  const result = await customerMasterRepository.list(query);
  return {
    items: result.rows.map(toPayload),
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.count,
      totalPages: Math.max(1, Math.ceil(result.count / result.limit)),
    },
  };
};

const previewRecipients = async (filters) => {
  const result = await customerMasterRepository.list({
    ...filters,
    page: 1,
    limit: 100,
    can_receive_zalo_campaign:
      filters?.can_receive_zalo_campaign === undefined ? "true" : filters.can_receive_zalo_campaign,
    do_not_contact: filters?.do_not_contact === undefined ? "false" : filters.do_not_contact,
  });

  const eligible = result.rows.filter(
    (row) => row.phone_normalized && row.can_receive_zalo_campaign && !row.do_not_contact,
  );

  return {
    total: result.count,
    eligible: eligible.length,
  };
};

const updateCustomer = async (id, payload) => {
  const existing = await customerMasterRepository.findById(id);
  if (!existing) throw new AppError("Không tìm thấy khách hàng hợp nhất", 404);

  const updates = { ...payload };
  if (payload.phone) {
    const phoneNormalized = normalizeVietnamesePhone(payload.phone);
    if (!phoneNormalized) throw new AppError("Số điện thoại không hợp lệ", 400);
    updates.phone_normalized = phoneNormalized;
  }
  if (payload.customer_tags && !Array.isArray(payload.customer_tags)) {
    updates.customer_tags = String(payload.customer_tags)
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return toPayload(await customerMasterRepository.update(id, updates));
};

const findCustomersByIds = async (ids) => {
  const rows = await customerMasterRepository.findByIds(ids);
  return rows.map(toPayload);
};

const markCampaignSent = async (ids) => {
  if (!Array.isArray(ids) || !ids.length) return;
  for (const id of ids) {
    await customerMasterRepository.update(id, { last_campaign_at: new Date() });
  }
};

module.exports = {
  CUSTOMER_SOURCES,
  listCustomers,
  markCampaignSent,
  previewRecipients,
  syncFromWebUserId,
  updateCustomer,
  findCustomersByIds,
};
