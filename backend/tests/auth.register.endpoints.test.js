const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const app = require("../src/app");
const authService = require("../src/services/auth.service");

const originalRegister = authService.register;

test.afterEach(() => {
  authService.register = originalRegister;
});

test("POST /api/auth/register - retail hợp lệ", async () => {
  let called = false;
  authService.register = async (payload) => {
    called = true;
    return { id: 1, email: payload.email, role: "retail_customer" };
  };

  const res = await request(app).post("/api/auth/register").send({
    full_name: "Retail User",
    email: "retail@example.com",
    password: "123456",
    customer_type: "retail",
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(called, true);
});

test("POST /api/auth/register - wholesale hợp lệ", async () => {
  authService.register = async () => ({
    user: { id: 2, role: "wholesale_customer", email: "ws@example.com" },
    application: { id: 99, status: "pending", company_name: "ABC Co" },
  });

  const res = await request(app).post("/api/auth/register").send({
    full_name: "Wholesale User",
    email: "ws@example.com",
    password: "123456",
    customer_type: "wholesale",
    company_name: "ABC Co",
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.application.status, "pending");
});

test("POST /api/auth/register - thiếu customer_type", async () => {
  let called = false;
  authService.register = async () => {
    called = true;
    return {};
  };

  const res = await request(app).post("/api/auth/register").send({
    full_name: "No Type",
    email: "notype@example.com",
    password: "123456",
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "customer_type is required");
  assert.equal(called, false);
});

test("POST /api/auth/register - customer_type không hợp lệ", async () => {
  const res = await request(app).post("/api/auth/register").send({
    full_name: "Invalid Type",
    email: "invalid@example.com",
    password: "123456",
    customer_type: "vip",
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "customer_type must be one of: retail, wholesale");
});

test("POST /api/auth/register - wholesale thiếu company_name", async () => {
  const res = await request(app).post("/api/auth/register").send({
    full_name: "Wholesale Missing Company",
    email: "missing-company@example.com",
    password: "123456",
    customer_type: "wholesale",
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "company_name is required for wholesale customer");
});
