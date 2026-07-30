const customerMasterService = require("./customerMaster.service");
const customerMasterRepository = require("../repositories/customerMaster.repository");
const zaloCampaignRunRepository = require("../repositories/zaloCampaignRun.repository");
const zaloService = require("./zalo.service");
const AppError = require("../utils/appError");

const resolveTargets = async ({ customer_ids, filters }) => {
  if (Array.isArray(customer_ids) && customer_ids.length) {
    return customerMasterRepository.findByIds(customer_ids);
  }

  const listed = await customerMasterService.listCustomers({
    ...filters,
    page: 1,
    limit: 100,
  });
  return listed.items;
};

const validateRecipient = (customer) => {
  if (!customer?.phone_normalized) return false;
  if (!customer.can_receive_zalo_campaign) return false;
  if (customer.do_not_contact) return false;
  return true;
};

const previewRecipients = async (filters) => {
  return customerMasterService.previewRecipients(filters || {});
};

const previewPayload = async ({ binding_code, customer_id, runtime_context }) => {
  if (!binding_code) throw new AppError("binding_code là bắt buộc", 400);
  if (!customer_id) throw new AppError("customer_id là bắt buộc để preview", 400);

  const customer = await customerMasterRepository.findById(customer_id);
  if (!customer) throw new AppError("Không tìm thấy khách hàng", 404);

  return zaloService.previewBindingPayload({
    code: binding_code,
    customer,
    context: runtime_context || {},
  });
};

const sendCampaign = async ({ name, binding_code, customer_ids, filters, runtime_context, dry_run, executed_by_user_id }) => {
  if (!binding_code) throw new AppError("binding_code là bắt buộc", 400);

  const binding = await zaloService.getBinding(binding_code);
  if (!binding || !binding.is_active) {
    throw new AppError("Template binding không tồn tại hoặc đã bị tắt", 400);
  }

  const config = await zaloService.getZaloConfig();
  if (config.ZALO_MODE_DEVELOPMENT === "true" && !dry_run) {
    throw new AppError("Dang khoa production: hay tat Dev/Test mode truoc khi gui campaign that.", 400);
  }

  const targets = await resolveTargets({ customer_ids, filters });
  const eligibleTargets = targets.filter(validateRecipient);

  if (dry_run) {
    const run = await zaloCampaignRunRepository.create({
      name: name || `DRY RUN ${binding_code}`,
      mode: "manual",
      trigger_code: null,
      template_binding_code: binding.code,
      template_id: binding.zalo_template_id,
      filters: filters || {},
      customer_ids: eligibleTargets.map((item) => item.id),
      runtime_context: runtime_context || {},
      status: "completed",
      dry_run: true,
      total_recipients: eligibleTargets.length,
      success_count: 0,
      fail_count: 0,
      stub_count: 0,
      result_summary: { preview_only: true },
      executed_by_user_id,
    });

    return {
      run_id: run.id,
      total: eligibleTargets.length,
      successCount: 0,
      failCount: 0,
      stubCount: 0,
      details: eligibleTargets.map((item) => ({ id: item.id, phone: item.phone, eligible: true })),
    };
  }

  let successCount = 0;
  let failCount = 0;
  let stubCount = 0;
  const details = [];

  for (const customer of eligibleTargets) {
    try {
      const result = await zaloService.sendBindingMessage({
        code: binding.code,
        phone: customer.phone,
        customer,
        context: runtime_context || {},
      });
      if (result.stub) stubCount += 1;
      else if (result.success) successCount += 1;
      else failCount += 1;

      details.push({
        id: customer.id,
        phone: customer.phone,
        success: Boolean(result.success),
        stub: Boolean(result.stub),
        message: result.message || null,
      });
    } catch (err) {
      failCount += 1;
      details.push({
        id: customer.id,
        phone: customer.phone,
        success: false,
        error: err.message,
      });
    }
  }

  await customerMasterService.markCampaignSent(eligibleTargets.map((item) => item.id));

  const run = await zaloCampaignRunRepository.create({
    name: name || `Campaign ${binding.code}`,
    mode: "manual",
    trigger_code: null,
    template_binding_code: binding.code,
    template_id: binding.zalo_template_id,
    filters: filters || {},
    customer_ids: eligibleTargets.map((item) => item.id),
    runtime_context: runtime_context || {},
    status: "completed",
    dry_run: false,
    total_recipients: eligibleTargets.length,
    success_count: successCount,
    fail_count: failCount,
    stub_count: stubCount,
    result_summary: { details },
    executed_by_user_id,
  });

  return {
    run_id: run.id,
    total: eligibleTargets.length,
    successCount,
    failCount,
    stubCount,
    details,
  };
};

module.exports = {
  previewPayload,
  previewRecipients,
  sendCampaign,
};
