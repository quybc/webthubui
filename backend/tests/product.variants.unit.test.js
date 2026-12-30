const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const productService = require("../src/services/product.service");
const productRepository = require("../src/repositories/product.repository");
const categoryRepository = require("../src/repositories/category.repository");
const { ProductVariant } = require("../src/models");
const { ROLES } = require("../src/utils/constants");

const originals = {
  findCategory: categoryRepository.findById,
  createProduct: productRepository.create,
  findProduct: productRepository.findById,
  pvFindAll: ProductVariant.findAll,
  pvCreate: ProductVariant.create,
};

test.afterEach(() => {
  categoryRepository.findById = originals.findCategory;
  productRepository.create = originals.createProduct;
  productRepository.findById = originals.findProduct;
  ProductVariant.findAll = originals.pvFindAll;
  ProductVariant.create = originals.pvCreate;
});

test("resolvePrice applies variant retail_price and Flash Sale consistently", () => {
  const product = {
    price_retail: 200000,
    price_wholesale: 150000,
    is_flash_sale: true,
    flash_sale_percent: 10,
    apply_for_retail: true,
    apply_for_wholesale: true,
  };
  const variant = { retail_price: 250000 };

  assert.equal(productService.resolvePrice(product, { role: ROLES.RETAIL_CUSTOMER }, variant), 225000);
  assert.equal(
    productService.resolvePrice(product, { role: ROLES.WHOLESALE_CUSTOMER, wholesaleApproved: true }, variant),
    135000,
  );
  assert.equal(productService.resolvePrice(product, { role: ROLES.RETAIL_CUSTOMER }, { retail_price: 0 }), 180000);
});

test("resolvePrice applies combo_rules tier discount when quantity meets min_qty", () => {
  const product = {
    price_retail: 100000,
    price_wholesale: 80000,
    is_flash_sale: false,
    combo_rules: JSON.stringify([
      { min_qty: 2, discount_percent: 10, label: "Combo 2 giảm 10%" },
      { min_qty: 3, discount_percent: 15, label: "Combo 3 giảm 15%" },
    ]),
  };

  assert.equal(productService.resolvePrice(product, { role: ROLES.RETAIL_CUSTOMER }, null, 1), 100000);
  assert.equal(productService.resolvePrice(product, { role: ROLES.RETAIL_CUSTOMER }, null, 2), 90000);
  assert.equal(productService.resolvePrice(product, { role: ROLES.RETAIL_CUSTOMER }, null, 4), 85000);
});

test("createProduct resolves option image_index, sums variant stock, and syncs ProductVariant rows", async () => {
  let savedProductPayload = null;
  const createdVariantRows = [];

  categoryRepository.findById = async () => ({ id: 1 });
  productRepository.create = async (payload) => {
    savedProductPayload = payload;
    return { id: 77, ...payload };
  };
  productRepository.findById = async (id) => ({ id, ...savedProductPayload });
  ProductVariant.findAll = async () => [];
  ProductVariant.create = async (row) => {
    const rec = { id: createdVariantRows.length + 1, ...row };
    createdVariantRows.push(rec);
    return rec;
  };

  await productService.createProduct({
    name: "Áo Polo Thu Bùi",
    original_price: 100000,
    price_retail: 200000,
    price_wholesale: 150000,
    stock: 10,
    category_id: 1,
    images: ["/uploads/products/den.jpg", "/uploads/products/kem.jpg"],
    variants: JSON.stringify([
      { name: "Màu sắc", options: ["Đen", "Kem"], images: { Đen: 0, Kem: 1 } },
      { name: "Size", options: ["M", "L"] },
    ]),
    product_variants: JSON.stringify([
      { option_values: ["Đen", "M"], retail_price: 210000, stock: 5, sku: "AO-DEN-M", image_index: 0 },
      { option_values: ["Kem", "L"], retail_price: 220000, stock: 8, sku: "AO-KEM-L", image_index: 1 },
    ]),
  });

  assert.equal(savedProductPayload.stock, 13);
  const parsedGroups = JSON.parse(savedProductPayload.variants);
  assert.equal(parsedGroups[0].images["Đen"], "/uploads/products/den.jpg");
  assert.equal(parsedGroups[0].images["Kem"], "/uploads/products/kem.jpg");
  assert.equal(createdVariantRows.length, 2);
  assert.equal(createdVariantRows[0].image_url, "/uploads/products/den.jpg");
  assert.equal(createdVariantRows[1].image_url, "/uploads/products/kem.jpg");
});
