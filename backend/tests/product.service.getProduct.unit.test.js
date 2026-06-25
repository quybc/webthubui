const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const productRepository = require("../src/repositories/product.repository");
const productService = require("../src/services/product.service");

const originalFindById = productRepository.findById;
const originalFindBySlug = productRepository.findBySlug;
const originalGetProductOrderStats = productRepository.getProductOrderStats;

test.afterEach(() => {
  productRepository.findById = originalFindById;
  productRepository.findBySlug = originalFindBySlug;
  productRepository.getProductOrderStats = originalGetProductOrderStats;
});

const createProductRecord = () => ({
  id: 5,
  name: "Sản phẩm A",
  description: "Mô tả A",
  brand: "Brand A",
  category_id: 2,
  stock: 100,
  original_price: 120000,
  price_retail: 120000,
  price_wholesale: 110000,
  is_flash_sale: false,
  apply_for_wholesale: true,
  apply_for_retail: true,
  flash_sale_percent: null,
  images: JSON.stringify(["/uploads/products/a.jpg"]),
  cover_image: "/uploads/products/a.jpg",
  is_active: true,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  Category: {
    id: 2,
    name: "Mỹ phẩm",
    slug: "my-pham",
  },
});

test("service getProduct trả lỗi khi id null", async () => {
  await assert.rejects(async () => productService.getProduct(null, null), {
    message: "Product id is required",
    statusCode: 400,
  });
});

test("service getProduct trả lỗi khi id rỗng", async () => {
  await assert.rejects(async () => productService.getProduct("", null), {
    message: "Product id is required",
    statusCode: 400,
  });
});

test("service getProduct trả lỗi khi không tìm thấy sản phẩm", async () => {
  productRepository.findById = async () => null;
  productRepository.findBySlug = async () => null;

  await assert.rejects(async () => productService.getProduct("999", null), {
    message: "Product not found",
    statusCode: 404,
  });
});

test("service getProduct trả dữ liệu khi sản phẩm tồn tại", async () => {
  productRepository.findById = async () => createProductRecord();
  productRepository.findBySlug = async () => null;
  productRepository.getProductOrderStats = async () => [];

  const data = await productService.getProduct("5", null);

  assert.equal(data.id, 5);
  assert.equal(data.name, "Sản phẩm A");
  assert.equal(data.category?.name, "Mỹ phẩm");
  assert.equal(Array.isArray(data.images), true);
  assert.equal(data.is_active, true);
});
