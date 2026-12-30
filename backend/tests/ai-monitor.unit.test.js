const test = require("node:test");
const assert = require("node:assert/strict");
const aiMonitorService = require("../src/services/aiMonitor.service");
const { AiApprovalProposal, Discount } = require("../src/models");

const originals = {
  findByPk: AiApprovalProposal.findByPk,
  discountFindOne: Discount.findOne,
  discountCreate: Discount.create,
};

test.afterEach(() => {
  AiApprovalProposal.findByPk = originals.findByPk;
  Discount.findOne = originals.discountFindOne;
  Discount.create = originals.discountCreate;
});

test("buildDeterministicProposals proposes token refresh, out-of-stock hide, and marketing drafts", () => {
  const proposals = aiMonitorService.buildDeterministicProposals({
    reportDate: "2026-12-30",
    inventory: {
      outOfStockProducts: [{ id: 10, name: "Son A" }],
      slowMovingProducts: [{ id: 20, name: "Kem B", stock: 30, price_retail: 150000 }],
    },
    marketing: { dormantCustomerCount: 15 },
    system: {
      zaloToken: { status: "expired", hoursLeft: 0, hasRefreshToken: true },
      znsStats: { failed: 2 },
    },
  });

  const actionTypes = proposals.map((p) => p.action_type);
  assert.ok(actionTypes.includes("system_refresh_zalo_token"));
  assert.ok(actionTypes.includes("inventory_hide_out_of_stock"));
  assert.ok(actionTypes.includes("marketing_create_voucher_draft"));
  assert.ok(actionTypes.includes("marketing_zns_campaign_dry_run"));
});

test("approveProposal rejects expired proposal and marks it expired", async () => {
  let updatedStatus = null;
  AiApprovalProposal.findByPk = async () => ({
    id: 5,
    status: "pending",
    expires_at: new Date(Date.now() - 60 * 1000).toISOString(),
    update: async (patch) => {
      updatedStatus = patch.status;
    },
  });

  await assert.rejects(
    () => aiMonitorService.approveProposal(5, { source: "zalo_bot", decidedBy: "admin" }),
    /hết hạn/i,
  );
  assert.equal(updatedStatus, "expired");
});

test("executeWhitelistedAction rejects non-whitelisted action types", async () => {
  await assert.rejects(
    () => aiMonitorService.executeWhitelistedAction({ action_type: "arbitrary_sql_drop", action_payload: "{}" }),
    /danh sách trắng/i,
  );
});

test("executeWhitelistedAction creates Discount strictly in draft status", async () => {
  let createdPayload = null;
  Discount.findOne = async () => null;
  Discount.create = async (payload) => {
    createdPayload = payload;
    return { id: 99, ...payload };
  };

  const res = await aiMonitorService.executeWhitelistedAction({
    id: 12,
    title: "Tạo voucher khách cũ",
    summary: "Giảm 20k",
    action_type: "marketing_create_voucher_draft",
    action_payload: JSON.stringify({
      code: "WELCOME1230",
      discount_type: "fixed",
      discount_value: 20000,
      min_order_amount: 299000,
    }),
  });

  assert.equal(createdPayload.status, "draft");
  assert.equal(createdPayload.code, "WELCOME1230");
  assert.equal(res.discount_id, 99);
});
