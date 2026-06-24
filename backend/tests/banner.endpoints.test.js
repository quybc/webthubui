const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "postgres";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const authMiddleware = require("../src/middlewares/auth.middleware");
const roleMiddleware = require("../src/middlewares/role.middleware");

authMiddleware.authenticate = (req, _res, next) => {
  req.user = { id: 1, role: "admin" };
  next();
};
roleMiddleware.authorizeRoles = () => (_req, _res, next) => next();

const app = require("../src/app");
const bannerService = require("../src/services/banner.service");

const originals = {
  listPublicBanners: bannerService.listPublicBanners,
  listAdminBanners: bannerService.listAdminBanners,
  createBannersFromFiles: bannerService.createBannersFromFiles,
};

test.afterEach(() => {
  bannerService.listPublicBanners = originals.listPublicBanners;
  bannerService.listAdminBanners = originals.listAdminBanners;
  bannerService.createBannersFromFiles = originals.createBannersFromFiles;
});

test("GET /api/banners trả danh sách public", async () => {
  bannerService.listPublicBanners = async () => [
    { id: 1, title: "Banner 1", image_url: "/uploads/banners/1.webp", is_active: true, order_index: 0 },
  ];
  const res = await request(app).get("/api/banners");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(Array.isArray(res.body.data), true);
});

test("POST /api/banners/upload upload thành công", async () => {
  bannerService.createBannersFromFiles = async () => [
    { id: 1, title: "banner", image_url: "/uploads/banners/a.jpg", is_active: true, order_index: 0 },
  ];
  const res = await request(app)
    .post("/api/banners/upload")
    .attach("images", Buffer.from([0xff, 0xd8, 0xff, 0xd9]), "banner.jpg");
  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
});
