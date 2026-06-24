const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");
const request = require("supertest");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const app = require("../src/app");
const env = require("../src/config/env");
const userRepository = require("../src/repositories/user.repository");
const productService = require("../src/services/product.service");
const { ROLES } = require("../src/utils/constants");

const uploadProductDir = path.join(process.cwd(), env.uploadDir, "products");
fs.mkdirSync(uploadProductDir, { recursive: true });

const originalFindByIdWithRole = userRepository.findByIdWithRole;
const originalCreateProduct = productService.createProduct;

test.afterEach(() => {
  userRepository.findByIdWithRole = originalFindByIdWithRole;
  productService.createProduct = originalCreateProduct;
});

test("POST /api/products trả lỗi khi upload vượt quá 5 ảnh", async () => {
  userRepository.findByIdWithRole = async () => ({
    id: 1,
    email: "admin@example.com",
    is_active: true,
    wholesale_approved: false,
    Role: { name: ROLES.ADMIN },
  });
  let called = false;
  productService.createProduct = async () => {
    called = true;
    return { id: 1 };
  };

  const token = jwt.sign({ sub: 1 }, env.jwt.secret);
  let req = request(app)
    .post("/api/products")
    .set("Authorization", `Bearer ${token}`)
    .field("name", "SP limit")
    .field("price_retail", "100")
    .field("price_wholesale", "90")
    .field("stock", "10")
    .field("category_id", "1");

  for (let i = 1; i <= 6; i += 1) {
    req = req.attach("images", Buffer.from("fake"), `image-${i}.jpg`);
  }

  const res = await req;
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /Tối đa 5 ảnh/);
  assert.equal(called, false);
});

test("POST /api/products nhận đúng 5 ảnh và đi tiếp vào service", async () => {
  userRepository.findByIdWithRole = async () => ({
    id: 1,
    email: "admin@example.com",
    is_active: true,
    wholesale_approved: false,
    Role: { name: ROLES.ADMIN },
  });
  let calledPayload = null;
  productService.createProduct = async (payload) => {
    calledPayload = payload;
    return { id: 123, ...payload };
  };

  const token = jwt.sign({ sub: 1 }, env.jwt.secret);
  let req = request(app)
    .post("/api/products")
    .set("Authorization", `Bearer ${token}`)
    .field("name", "SP 5 ảnh")
    .field("price_retail", "100")
    .field("price_wholesale", "90")
    .field("stock", "10")
    .field("category_id", "1");

  for (let i = 1; i <= 5; i += 1) {
    req = req.attach("images", Buffer.from("fake"), `image-${i}.jpg`);
  }

  const res = await req;
  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(Array.isArray(calledPayload?.images), true);
  assert.equal(calledPayload.images.length, 5);
});
