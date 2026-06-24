const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const { Product } = require("../src/models");
const productRepository = require("../src/repositories/product.repository");

const originalAuthenticate = Product.sequelize.authenticate;
const originalFindByPk = Product.findByPk;

test.afterEach(() => {
  Product.sequelize.authenticate = originalAuthenticate;
  Product.findByPk = originalFindByPk;
});

test("repository findById trả bản ghi khi sản phẩm tồn tại", async () => {
  const mockProduct = { id: 10, name: "SP test" };
  Product.sequelize.authenticate = async () => true;
  Product.findByPk = async (id) => (id === 10 ? mockProduct : null);

  const result = await productRepository.findById(10);
  assert.equal(result, mockProduct);
});

test("repository findById trả null khi sản phẩm không tồn tại", async () => {
  Product.sequelize.authenticate = async () => true;
  Product.findByPk = async () => null;

  const result = await productRepository.findById(9999);
  assert.equal(result, null);
});

test("repository findById throw khi database authenticate lỗi", async () => {
  Product.sequelize.authenticate = async () => {
    throw new Error("db connection failed");
  };
  Product.findByPk = async () => ({ id: 1 });

  await assert.rejects(async () => productRepository.findById(1), {
    message: "db connection failed",
  });
});
