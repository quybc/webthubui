const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const app = require("../src/app");
const categoryService = require("../src/services/category.service");

const originalListCategories = categoryService.listCategories;
const originalGetCategoryTree = categoryService.getCategoryTree;

test.afterEach(() => {
  categoryService.listCategories = originalListCategories;
  categoryService.getCategoryTree = originalGetCategoryTree;
});

test("GET /api/categories trả danh sách category phân trang", async () => {
  categoryService.listCategories = async () => ({
    items: [{ id: 1, name: "Mỹ phẩm", slug: "my-pham", level: 1, parent_id: null, is_active: true }],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });

  const res = await request(app).get("/api/categories?page=1&limit=20");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(Array.isArray(res.body.data.items), true);
  assert.equal(res.body.data.items[0].slug, "my-pham");
});

test("GET /api/categories/tree trả cây category", async () => {
  categoryService.getCategoryTree = async () => [
    { id: 1, name: "Mỹ phẩm", children: [{ id: 2, name: "Son", children: [] }] },
  ];

  const res = await request(app).get("/api/categories/tree");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(Array.isArray(res.body.data), true);
  assert.equal(res.body.data[0].name, "Mỹ phẩm");
});
