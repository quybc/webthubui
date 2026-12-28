const test = require("node:test");
const assert = require("node:assert/strict");
const customerMasterService = require("../src/services/customerMaster.service");
const customerMasterRepository = require("../src/repositories/customerMaster.repository");
const userRepository = require("../src/repositories/user.repository");

const originals = {
  findByPhoneNormalized: customerMasterRepository.findByPhoneNormalized,
  create: customerMasterRepository.create,
  update: customerMasterRepository.update,
  findByPhoneVariants: userRepository.findByPhoneVariants,
  findByIdWithRole: userRepository.findByIdWithRole,
};

test.afterEach(() => {
  customerMasterRepository.findByPhoneNormalized = originals.findByPhoneNormalized;
  customerMasterRepository.create = originals.create;
  customerMasterRepository.update = originals.update;
  userRepository.findByPhoneVariants = originals.findByPhoneVariants;
  userRepository.findByIdWithRole = originals.findByIdWithRole;
});

test("syncFromWebUserId - cập nhật customer master web", async () => {
  customerMasterRepository.findByPhoneNormalized = async () => ({
    id: 9,
    source: "WEB",
    customer_tags: ["vip"],
  });

  userRepository.findByIdWithRole = async () => ({
    id: 15,
    email: "customer@example.com",
    is_active: true,
    wholesale_approved: false,
    Profile: {
      phone: "0912345678",
      full_name: "Khách Web",
      total_orders: 3,
      accumulated_spending: 1800000,
    },
  });

  let updatedPayload = null;
  customerMasterRepository.update = async (_id, payload) => {
    updatedPayload = payload;
    return { id: 9, ...payload, customer_tags: payload.customer_tags || [] };
  };

  const result = await customerMasterService.syncFromWebUserId(15);

  assert.equal(result.source, "WEB");
  assert.equal(updatedPayload.has_web_account, true);
  assert.equal(updatedPayload.order_count, 3);
});
