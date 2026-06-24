const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const productService = require("../src/services/product.service");
const productRepository = require("../src/repositories/product.repository");
const categoryRepository = require("../src/repositories/category.repository");
const { ROLES } = require("../src/utils/constants");

const originalFindCategory = categoryRepository.findById;
const originalCreateProduct = productRepository.create;

test.afterEach(() => {
  categoryRepository.findById = originalFindCategory;
  productRepository.create = originalCreateProduct;
});

test("resolvePrice áp dụng giá sỉ và flash sale cho khách sỉ đã duyệt", () => {
  const result = productService.resolvePrice(
    {
      price_retail: 100000,
      price_wholesale: 80000,
      is_flash_sale: true,
      flash_sale_percent: 10,
    },
    { role: ROLES.WHOLESALE_CUSTOMER, wholesaleApproved: true },
  );
  assert.equal(result, 72000);
});

test("resolvePrice không dùng giá sỉ khi khách sỉ chưa được duyệt", () => {
  const result = productService.resolvePrice(
    {
      price_retail: 100000,
      price_wholesale: 80000,
      is_flash_sale: true,
      flash_sale_percent: 10,
    },
    { role: ROLES.WHOLESALE_CUSTOMER, wholesaleApproved: false },
  );
  assert.equal(result, 90000);
});

test("createProduct báo lỗi nếu giá sỉ lớn hơn giá lẻ", async () => {
  categoryRepository.findById = async () => ({ id: 1 });
  productRepository.create = async (payload) => payload;

  await assert.rejects(
    () =>
      productService.createProduct({
        name: "SP test",
        original_price: 100000,
        price_retail: 100000,
        price_wholesale: 120000,
        stock: 10,
        category_id: 1,
      }),
    (error) =>
      error?.statusCode === 400 &&
      /price_wholesale must be less than or equal to price_retail/.test(error?.message),
  );
});

test("createProduct báo lỗi nếu bật flash sale mà percent không hợp lệ", async () => {
  categoryRepository.findById = async () => ({ id: 1 });
  productRepository.create = async (payload) => payload;

  await assert.rejects(
    () =>
      productService.createProduct({
        name: "SP test",
        original_price: 90000,
        price_retail: 100000,
        price_wholesale: 90000,
        stock: 10,
        category_id: 1,
        isFlashSale: true,
        applyForRetail: true,
        flash_sale_percent: 0,
      }),
    (error) =>
      error?.statusCode === 400 &&
      /flash_sale_percent must be between 1 and 100/.test(error?.message),
  );
});

test("createProduct báo lỗi nếu flash sale không chọn đối tượng áp dụng", async () => {
  categoryRepository.findById = async () => ({ id: 1 });
  productRepository.create = async (payload) => payload;

  await assert.rejects(
    () =>
      productService.createProduct({
        name: "SP test",
        original_price: 100000,
        price_retail: 120000,
        price_wholesale: 110000,
        stock: 10,
        category_id: 1,
        isFlashSale: true,
        applyForRetail: false,
        applyForWholesale: false,
        discountPercent: 15,
      }),
    (error) =>
      error?.statusCode === 400 &&
      /Vui lòng chọn đối tượng áp dụng flash sale/.test(error?.message),
  );
});

test("createProduct nhận payload flash sale khi chọn cả khách lẻ và khách sỉ", async () => {
  categoryRepository.findById = async () => ({ id: 1 });
  productRepository.create = async (payload) => payload;

  const result = await productService.createProduct({
    name: "SP test",
    original_price: 100000,
    price_retail: 120000,
    price_wholesale: 110000,
    stock: 10,
    category_id: 1,
    isFlashSale: true,
    applyForRetail: true,
    applyForWholesale: true,
    discountPercent: 15,
  });

  assert.equal(result.is_flash_sale, true);
  assert.equal(result.apply_for_retail, true);
  assert.equal(result.apply_for_wholesale, true);
  assert.equal(result.flash_sale_percent, 15);
});

test("createProduct báo lỗi nếu giá lẻ thấp hơn giá gốc", async () => {
  categoryRepository.findById = async () => ({ id: 1 });
  productRepository.create = async (payload) => payload;

  await assert.rejects(
    () =>
      productService.createProduct({
        name: "SP test",
        original_price: 120000,
        price_retail: 100000,
        price_wholesale: 120000,
        stock: 10,
        category_id: 1,
      }),
    (error) =>
      error?.statusCode === 400 &&
      /price_retail must be greater than or equal to original_price/.test(error?.message),
  );
});

test("createProduct báo lỗi nếu giá sỉ thấp hơn giá gốc", async () => {
  categoryRepository.findById = async () => ({ id: 1 });
  productRepository.create = async (payload) => payload;

  await assert.rejects(
    () =>
      productService.createProduct({
        name: "SP test",
        original_price: 120000,
        price_retail: 130000,
        price_wholesale: 110000,
        stock: 10,
        category_id: 1,
      }),
    (error) =>
      error?.statusCode === 400 &&
      /price_wholesale must be greater than or equal to original_price/.test(error?.message),
  );
});
