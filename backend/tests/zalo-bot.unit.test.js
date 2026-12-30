const test = require("node:test");
const assert = require("node:assert/strict");
const zaloBotService = require("../src/services/zaloBot.service");
const securityService = require("../src/services/security.service");
const aiMonitorService = require("../src/services/aiMonitor.service");

const originals = {
  getConfig: zaloBotService.getConfig,
  fetch: global.fetch,
  recordEvent: securityService.recordEvent,
  approveProposal: aiMonitorService.approveProposal,
};

test.afterEach(() => {
  zaloBotService.getConfig = originals.getConfig;
  global.fetch = originals.fetch;
  securityService.recordEvent = originals.recordEvent;
  aiMonitorService.approveProposal = originals.approveProposal;
});

test("parseCommand handles Vietnamese commands cleanly", () => {
  assert.deepEqual(zaloBotService.parseCommand("DUYET 12, #15"), { action: "APPROVE", ids: [12, 15] });
  assert.deepEqual(zaloBotService.parseCommand("từ chối 7"), { action: "REJECT", ids: [7] });
  assert.deepEqual(zaloBotService.parseCommand("/baocao"), { action: "REPORT", ids: [] });
  assert.deepEqual(zaloBotService.parseCommand("cho duyet"), { action: "PENDING", ids: [] });
  assert.deepEqual(zaloBotService.parseCommand("loi"), { action: "ERRORS", ids: [] });
  assert.deepEqual(zaloBotService.parseCommand("/start"), { action: "HELP", ids: [] });
});

test("sendMessage splits long messages under 2000-char limit", async () => {
  const sentChunks = [];
  global.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    sentChunks.push(body.text);
    return {
      ok: true,
      json: async () => ({ ok: true, result: { message_id: `m_${sentChunks.length}` } }),
    };
  };

  const longText = Array.from({ length: 60 }, (_, i) => `Dòng báo cáo số ${i + 1}: nội dung kiểm tra độ dài`).join("\n");
  await zaloBotService.sendMessage({ chatId: "999", text: longText, token: "bot_token_123" });

  assert.ok(sentChunks.length >= 2);
  for (const chunk of sentChunks) {
    assert.ok(chunk.length <= 1850);
  }
});

test("handleIncomingUpdate blocks unauthorized chat_id from executing DUYET", async () => {
  let approveCalled = false;
  let recordedEvent = null;

  zaloBotService.getConfig = async () => ({
    enabled: true,
    mode: "polling",
    adminChatIds: ["111222"],
    botToken: "bot_token_123",
  });
  securityService.recordEvent = async (evt) => {
    recordedEvent = evt;
    return evt;
  };
  aiMonitorService.approveProposal = async () => {
    approveCalled = true;
    return { message: "ok" };
  };

  const res = await zaloBotService.handleIncomingUpdate({
    message: {
      message_id: "msg_unauth_1",
      chat: { id: "999999", type: "PRIVATE" },
      from: { id: "999999", display_name: "Stranger" },
      text: "DUYET 1",
    },
  });

  assert.equal(res.handled, false);
  assert.equal(res.reason, "unauthorized");
  assert.equal(approveCalled, false);
  assert.equal(recordedEvent.event_type, "zalo_bot.unauthorized_sender");
});

test("handleIncomingUpdate allows allowlisted admin to approve proposal", async () => {
  let approvedId = null;
  let replyText = "";

  zaloBotService.getConfig = async () => ({
    enabled: true,
    mode: "polling",
    adminChatIds: ["111222"],
    botToken: "bot_token_123",
  });
  aiMonitorService.approveProposal = async (id) => {
    approvedId = id;
    return { message: "Đã tạo bản nháp voucher" };
  };
  global.fetch = async (_url, options) => {
    replyText = JSON.parse(options.body).text;
    return { ok: true, json: async () => ({ ok: true, result: { message_id: "reply_1" } }) };
  };

  const res = await zaloBotService.handleIncomingUpdate({
    message: {
      message_id: "msg_auth_1",
      chat: { id: "111222", type: "PRIVATE" },
      from: { id: "111222", display_name: "Chủ Shop" },
      text: "DUYET 42",
    },
  });

  assert.equal(res.handled, true);
  assert.equal(res.command, "APPROVE");
  assert.equal(approvedId, 42);
  assert.match(replyText, /#42/);
});
