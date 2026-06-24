const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const authMiddleware = require("../src/middlewares/auth.middleware");
const roleMiddleware = require("../src/middlewares/role.middleware");

// Bypass auth checks for test
authMiddleware.authenticate = (req, _res, next) => {
  req.user = { id: 1, role: "ADMIN" };
  next();
};
roleMiddleware.authorizeRoles = () => (_req, _res, next) => next();

const app = require("../src/app");

test("GET /api/admin/discounts trả danh sách khuyến mãi", async () => {
  const res = await request(app).get("/api/admin/discounts");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(Array.isArray(res.body.data), true);
});

test("GET /api/admin/discounts/stats trả số liệu thống kê KPIs", async () => {
  const res = await request(app).get("/api/admin/discounts/stats");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data.activeCampaigns !== undefined);
  assert.ok(res.body.data.totalUsage !== undefined);
});
