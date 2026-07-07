const { Op } = require("sequelize");
const customerMasterRepository = require("../repositories/customerMaster.repository");
const userRepository = require("../repositories/user.repository");
const AppError = require("../utils/appError");
const { buildPhoneVariants, normalizeVietnamesePhone } = require("../utils/phone");

const CUSTOMER_SOURCES = {
  PANCAKE: "PANCAKE",
  WEB: "WEB",
  MERGED: "MERGED",
};

const uniqTags = (tags) => Array.from(new Set((Array.isArray(tags) ? tags : []).filter(Boolean)));

const resolveSource = ({ existingSource, hasWebAccount, hasPancake }) => {
  if (hasWebAccount && hasPancake) return CUSTOMER_SOURCES.MERGED;
  if (hasWebAccount) return CUSTOMER_SOURCES.WEB;
  if (hasPancake) return CUSTOMER_SOURCES.PANCAKE;
  return existingSource || CUSTOMER_SOURCES.PANCAKE;
};

const mergeTags = (...tagGroups) => uniqTags(tagGroups.flat().map((item) => String(item || "").trim()).filter(Boolean));

const toPayload = (row) => ({
  id: row.id,
  phone: row.phone,
  phone_normalized: row.phone_normalized,
  full_name: row.full_name || "",
  email: row.email || "",
  source: row.source,
  has_web_account: Boolean(row.has_web_account),
  web_user_id: row.web_user_id || null,
  pancake_customer_id: row.pancake_customer_id || "",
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
    web_user_id: user.id,
    source: resolveSource({
      existingSource: existing?.source,
      hasWebAccount: true,
      hasPancake: Boolean(existing?.pancake_customer_id),
    }),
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

const syncFromPancakeCustomer = async (customer) => {
  const phone = String(customer.phone || "").trim();
  const phoneNormalized = normalizeVietnamesePhone(phone);
  if (!phoneNormalized) {
    throw new AppError("Khách Pancake không có số điện thoại hợp lệ", 400);
  }

  const existing = await customerMasterRepository.findByPhoneNormalized(phoneNormalized);
  const linkedUser = existing?.web_user_id
    ? await userRepository.findByIdWithRole(existing.web_user_id)
    : await findExistingWebUser(phone);

  const hasWebAccount = Boolean(linkedUser?.id);
  const nextTags = mergeTags(
    existing?.customer_tags || [],
    ["new_pancake"],
    Number(customer.order_count || 0) >= 5 || Number(customer.purchased_amount || 0) >= 5000000 ? ["vip"] : [],
  );

  const payload = {
    phone,
    phone_normalized: phoneNormalized,
    full_name: String(customer.full_name || linkedUser?.Profile?.full_name || existing?.full_name || "").trim() || null,
    email: String(customer.email || linkedUser?.email || existing?.email || "").trim() || null,
    source: resolveSource({
      existingSource: existing?.source,
      hasWebAccount,
      hasPancake: true,
    }),
    has_web_account: hasWebAccount,
    web_user_id: linkedUser?.id || existing?.web_user_id || null,
    pancake_customer_id: String(customer.pancake_customer_id || existing?.pancake_customer_id || "").trim() || null,
    customer_tags: nextTags,
    order_count: Number(customer.order_count) || 0,
    purchased_amount: Number(customer.purchased_amount) || 0,
    last_order_at: customer.last_order_at || null,
    imported_at: customer.inserted_at || existing?.imported_at || null,
    last_sync_at: new Date(),
    is_active: customer.is_active !== undefined ? Boolean(customer.is_active) : true,
  };

  const row = existing
    ? await customerMasterRepository.update(existing.id, payload)
    : await customerMasterRepository.create(payload);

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
  syncFromPancakeCustomer,
  syncFromWebUserId,
  updateCustomer,
};
