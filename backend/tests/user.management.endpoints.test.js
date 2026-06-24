const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.DB_NAME = process.env.DB_NAME || "webthubuishop";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const authMiddleware = require("../src/middlewares/auth.middleware");
const roleMiddleware = require("../src/middlewares/role.middleware");

authMiddleware.authenticate = (req, _res, next) => {
  req.user = { id: 1, role: "ADMIN" };
  next();
};
roleMiddleware.authorizeRoles = () => (_req, _res, next) => next();

const app = require("../src/app");
const userService = require("../src/services/user.service");

const originals = {
  listUsers: userService.listUsers,
  listWholesaleApplications: userService.listWholesaleApplications,
  approveWholesale: userService.approveWholesale,
  rejectWholesale: userService.rejectWholesale,
  exportUsersExcel: userService.exportUsersExcel,
  exportUsersPdf: userService.exportUsersPdf,
};

test.afterEach(() => {
  userService.listUsers = originals.listUsers;
  userService.listWholesaleApplications = originals.listWholesaleApplications;
  userService.approveWholesale = originals.approveWholesale;
  userService.rejectWholesale = originals.rejectWholesale;
  userService.exportUsersExcel = originals.exportUsersExcel;
  userService.exportUsersPdf = originals.exportUsersPdf;
});

test("GET /api/users trả danh sách user theo format mới", async () => {
  userService.listUsers = async () => ({
    items: [
      {
        id: 1,
        full_name: "Nguyễn Văn A",
        email: "a@example.com",
        customer_type: "retail",
        account_status: "approved",
        registered_at: new Date().toISOString(),
      },
    ],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });

  const res = await request(app).get("/api/users");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(Array.isArray(res.body.data.items), true);
  assert.equal(res.body.data.items[0].customer_type, "retail");
});

test("GET /api/wholesale/applications trả danh sách chờ duyệt", async () => {
  userService.listWholesaleApplications = async () => ({
    items: [
      {
        id: 10,
        status: "pending",
        company_name: "ABC",
        user: { id: 2, full_name: "Khách sỉ", email: "wh@example.com", role: "wholesale_customer" },
      },
    ],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });

  const res = await request(app).get("/api/wholesale/applications");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.items[0].status, "pending");
});

test("PUT /api/wholesale/approve/:id gửi duyệt thành công", async () => {
  userService.approveWholesale = async () => ({
    application: { id: 10, status: "approved" },
  });

  const res = await request(app).put("/api/wholesale/approve/10").send({ note: "Đủ điều kiện" });
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
});

test("PUT /api/wholesale/reject/:id gửi từ chối thành công", async () => {
  userService.rejectWholesale = async () => ({ id: 11, status: "rejected" });

  const res = await request(app).put("/api/wholesale/reject/11").send({ note: "Thiếu giấy phép" });
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.status, "rejected");
});

test("GET /api/users/export/excel trả file", async () => {
  userService.exportUsersExcel = async () => Buffer.from("excel");
  const res = await request(app).get("/api/users/export/excel");
  assert.equal(res.status, 200);
  assert.equal(
    res.headers["content-type"],
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
});

test("GET /api/users/export/pdf trả file", async () => {
  userService.exportUsersPdf = async () => Buffer.from("pdf");
  const res = await request(app).get("/api/users/export/pdf");
  assert.equal(res.status, 200);
  assert.equal(res.headers["content-type"], "application/pdf");
});
