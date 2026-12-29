const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const categoryService = require("../src/services/category.service");
const categoryRepository = require("../src/repositories/category.repository");

const originalFindById = categoryRepository.findById;
const originalFindBySlug = categoryRepository.findBySlug;
const originalCreate = categoryRepository.create;
const originalUpdateById = categoryRepository.updateById;
const originalList = categoryRepository.list;

test.afterEach(() => {
  categoryRepository.findById = originalFindById;
  categoryRepository.findBySlug = originalFindBySlug;
  categoryRepository.create = originalCreate;
  categoryRepository.updateById = originalUpdateById;
  categoryRepository.list = originalList;
});

test("createCategory tự sinh slug từ tên tiếng Việt", async () => {
  categoryRepository.findBySlug = async () => null;
  categoryRepository.create = async (payload) => payload;

  const result = await categoryService.createCategory({
    name: "Mỹ phẩm cao cấp",
    parent_id: null,
  });

  assert.equal(result.slug, "my-pham-cao-cap");
});

test("updateCategory tự cập nhật slug khi đổi tên", async () => {
  categoryRepository.findById = async () => ({
    id: 10,
    name: "Tên cũ",
    slug: "ten-cu",
    description: null,
    parent_id: null,
    level: 1,
  });
  categoryRepository.updateById = async (id, payload) => ({ id, ...payload });

  const result = await categoryService.updateCategory(10, {
    name: "Đồ gia dụng bếp",
  });

  assert.equal(result.slug, "do-gia-dung-bep");
});

test("updateCategory giữ nguyên slug khi không đổi tên", async () => {
  categoryRepository.findById = async () => ({
    id: 11,
    name: "Nước hoa",
    slug: "nuoc-hoa",
    description: null,
    parent_id: null,
    level: 1,
  });
  categoryRepository.updateById = async (id, payload) => ({ id, ...payload });

  const result = await categoryService.updateCategory(11, {
    description: "Mô tả mới",
  });

  assert.equal(result.slug, "nuoc-hoa");
});

test("listCategories includes inactive when user has ADMIN role", async () => {
  let passedIncludeInactive = null;
  categoryRepository.list = async (options) => {
    passedIncludeInactive = options.includeInactive;
    return { rows: [], count: 0, page: 1, limit: 20 };
  };

  await categoryService.listCategories({ include_inactive: "1" }, { role: "ADMIN" });
  assert.equal(passedIncludeInactive, true);

  await categoryService.listCategories({ include_inactive: "1" }, { role: "admin" });
  assert.equal(passedIncludeInactive, true);

  await categoryService.listCategories({ include_inactive: "1" }, { role: "CUSTOMER" });
  assert.equal(passedIncludeInactive, false);
});

