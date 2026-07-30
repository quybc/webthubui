const test = require("node:test");
const assert = require("node:assert/strict");
const zaloService = require("../src/services/zalo.service");

const originals = {
  getZaloConfig: zaloService.getZaloConfig,
  refreshAccessTokenIfNeeded: zaloService.refreshAccessTokenIfNeeded,
  fetch: global.fetch,
};

const baseConfig = {
  ZALO_ACCESS_TOKEN: "token",
  ZALO_REFRESH_TOKEN: "",
  ZALO_APP_ID: "app-id",
  ZALO_APP_SECRET: "",
  ZALO_MODE_DEVELOPMENT: "true",
  ZALO_DEV_TEST_PHONES: "0987654321",
};

test.afterEach(() => {
  zaloService.getZaloConfig = originals.getZaloConfig;
  zaloService.refreshAccessTokenIfNeeded = originals.refreshAccessTokenIfNeeded;
  global.fetch = originals.fetch;
});

test("sendZnsNotification development mode adds mode and allows admin phone", async () => {
  let requestBody = null;
  zaloService.getZaloConfig = async () => ({ ...baseConfig });
  zaloService.refreshAccessTokenIfNeeded = async () => "token";
  global.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ error: 0, message: "Success", data: { msg_id: "msg-1" } }),
    };
  };

  const result = await zaloService.sendZnsNotification("0987654321", "TPL", { customer_name: "Test" });

  assert.equal(result.success, true);
  assert.equal(result.mode, "development");
  assert.equal(result.formattedPhone, "84987654321");
  assert.equal(requestBody.mode, "development");
  assert.equal(requestBody.phone, "84987654321");
  assert.equal(requestBody.template_id, "TPL");
});

test("sendZnsNotification development mode blocks phones outside allowlist before fetch", async () => {
  let fetchCalled = false;
  zaloService.getZaloConfig = async () => ({ ...baseConfig, ZALO_DEV_TEST_PHONES: "0900000000" });
  zaloService.refreshAccessTokenIfNeeded = async () => "token";
  global.fetch = async () => {
    fetchCalled = true;
    return { ok: true, json: async () => ({ error: 0 }) };
  };

  const result = await zaloService.sendZnsNotification("0987654321", "TPL", {});

  assert.equal(result.success, false);
  assert.equal(result.blocked, true);
  assert.equal(result.mode, "development");
  assert.equal(fetchCalled, false);
});

test("sendZnsNotification production mode does not add development mode field", async () => {
  let requestBody = null;
  zaloService.getZaloConfig = async () => ({ ...baseConfig, ZALO_MODE_DEVELOPMENT: "false" });
  zaloService.refreshAccessTokenIfNeeded = async () => "token";
  global.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ error: 0, message: "Success", data: { msg_id: "msg-2" } }),
    };
  };

  const result = await zaloService.sendZnsNotification("0987654321", "TPL", {}, { forceDevelopmentMode: false });

  assert.equal(result.success, true);
  assert.equal(result.mode, "production");
  assert.equal(requestBody.mode, undefined);
});
