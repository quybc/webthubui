const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const app = require("../src/app");
const productService = require("../src/services/product.service");

const originalListProducts = productService.listProducts;
const originalGetProduct = productService.getProduct;

test.afterEach(() => {
  productService.listProducts = originalListProducts;
  productService.getProduct = originalGetProduct;
});

test("GET /api/products trả danh sách có phân trang", async () => {
  productService.listProducts = async () => ({
    items: [{ id: 1, name: "SP A", price: 100000, stock: 5, is_active: true }],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });

  const res = await request(app).get("/api/products?page=1&limit=20");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(Array.isArray(res.body.data.items), true);
  assert.equal(res.body.data.pagination.total, 1);
});

test("GET /api/products trả lỗi đúng format khi service throw", async () => {
  productService.listProducts = async () => {
    const err = new Error("bad request");
    err.statusCode = 400;
    throw err;
  };

  const res = await request(app).get("/api/products");
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "bad request");
});

test("GET /api/products/:id trả chi tiết khi sản phẩm tồn tại", async () => {
  productService.getProduct = async (id) => ({
    id: Number(id),
    name: "SP test",
    price: 120000,
    stock: 8,
    is_active: true,
  });

  const res = await request(app).get("/api/products/5");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.id, 5);
  assert.equal(res.body.data.name, "SP test");
});

test("GET /api/products/:id trả lỗi khi id rỗng hoặc không hợp lệ", async () => {
  productService.getProduct = async () => {
    const err = new Error("Product id is required");
    err.statusCode = 400;
    throw err;
  };

  const res = await request(app).get("/api/products/%20");
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "Product id is required");
});

test("GET /api/products/:id trả 404 khi không tìm thấy", async () => {
  productService.getProduct = async () => {
    const err = new Error("Product not found");
    err.statusCode = 404;
    throw err;
  };

  const res = await request(app).get("/api/products/99999");
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "Product not found");
});
