const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const productService = require("../src/services/product.service");
const productRepository = require("../src/repositories/product.repository");
const categoryRepository = require("../src/repositories/category.repository");

const originalFindCategory = categoryRepository.findById;
const originalCreateProduct = productRepository.create;
const originalFindProduct = productRepository.findById;
const originalUpdateProduct = productRepository.updateById;

test.afterEach(() => {
  categoryRepository.findById = originalFindCategory;
  productRepository.create = originalCreateProduct;
  productRepository.findById = originalFindProduct;
  productRepository.updateById = originalUpdateProduct;
});

test("createProduct throw lỗi khi vượt quá 5 ảnh", async () => {
  categoryRepository.findById = async () => ({ id: 1 });
  productRepository.create = async (payload) => payload;

  await assert.rejects(
    () =>
      productService.createProduct({
        name: "SP A",
        original_price: 80,
        price_retail: 100,
        price_wholesale: 90,
        stock: 5,
        category_id: 1,
        images: ["1", "2", "3", "4", "5", "6"],
      }),
    (error) => error?.statusCode === 400 && /Tối đa 5 ảnh/.test(error?.message),
  );
});

test("updateProduct throw lỗi khi payload ảnh vượt quá 5", async () => {
  productRepository.findById = async () => ({
    id: 1,
    name: "SP A",
    price_retail: 100,
    price_wholesale: 90,
    stock: 5,
    category_id: 1,
    images: JSON.stringify(["old-1.jpg"]),
    is_active: true,
  });
  productRepository.updateById = async () => ({ id: 1 });

  await assert.rejects(
    () =>
      productService.updateProduct(1, {
        images: ["1", "2", "3", "4", "5", "6"],
      }),
    (error) => error?.statusCode === 400 && /Tối đa 5 ảnh/.test(error?.message),
  );
});
