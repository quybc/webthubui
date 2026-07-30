const { PERMISSIONS } = require("./constants");

const PERMISSION_DEFINITIONS = [
  { code: PERMISSIONS.ADMIN_ACCESS, name: "Truy cap admin", group: "admin", description: "Duoc vao trang quan tri" },
  { code: PERMISSIONS.DASHBOARD_VIEW, name: "Xem dashboard", group: "dashboard", description: "Xem tong quan quan tri" },
  { code: PERMISSIONS.ORDERS_VIEW, name: "Xem don hang", group: "orders", description: "Xem danh sach va chi tiet don hang" },
  { code: PERMISSIONS.ORDERS_MANAGE, name: "Quan ly don hang", group: "orders", description: "Cap nhat trang thai don hang" },
  { code: PERMISSIONS.PRODUCTS_VIEW, name: "Xem san pham", group: "products", description: "Xem danh sach san pham quan tri" },
  { code: PERMISSIONS.PRODUCTS_MANAGE, name: "Quan ly san pham", group: "products", description: "Tao, sua, xoa san pham" },
  { code: PERMISSIONS.CATEGORIES_MANAGE, name: "Quan ly danh muc", group: "products", description: "Quan ly danh muc san pham" },
  { code: PERMISSIONS.BRANDS_MANAGE, name: "Quan ly thuong hieu", group: "products", description: "Quan ly brand" },
  { code: PERMISSIONS.BANNERS_MANAGE, name: "Quan ly banner", group: "content", description: "Quan ly banner va quang cao" },
  { code: PERMISSIONS.PROMOTIONS_MANAGE, name: "Quan ly khuyen mai", group: "marketing", description: "Quan ly chuong trinh khuyen mai" },
  { code: PERMISSIONS.FAQS_MANAGE, name: "Quan ly FAQ", group: "content", description: "Quan ly cau hoi thuong gap" },
  { code: PERMISSIONS.WHOLESALE_REVIEW, name: "Duyet khach si", group: "customers", description: "Xem va xu ly ho so khach si" },
  { code: PERMISSIONS.CUSTOMERS_VIEW, name: "Xem khach hang", group: "customers", description: "Xem danh sach va chi tiet khach hang" },
  { code: PERMISSIONS.CUSTOMERS_MANAGE, name: "Quan ly khach hang", group: "customers", description: "Sua, khoa va export khach hang" },
  { code: PERMISSIONS.CUSTOMERS_DELETE, name: "Xoa khach hang", group: "customers", description: "Xoa vinh vien tai khoan khach hang" },
  { code: PERMISSIONS.SETTINGS_MANAGE, name: "Quan ly cai dat", group: "settings", description: "Quan ly cai dat he thong" },
  { code: PERMISSIONS.CHATBOT_MANAGE, name: "Quan ly chatbot", group: "settings", description: "Cau hinh chatbot va Gemini key" },
  { code: PERMISSIONS.INTEGRATIONS_MANAGE, name: "Quan ly tich hop", group: "integrations", description: "Pancake, Zalo va cac tich hop" },
  { code: PERMISSIONS.STAFF_MANAGE, name: "Quan ly staff", group: "staff", description: "Tao, sua va phan quyen staff" },
  { code: PERMISSIONS.SECURITY_VIEW, name: "Xem security center", group: "security", description: "Xem threat activity, secrets health va audit findings" },
  { code: PERMISSIONS.SECURITY_MANAGE, name: "Quan ly security policy", group: "security", description: "Cap nhat rate limit, payload limit va secret policy" },
  { code: PERMISSIONS.SECURITY_AUDIT_RESOLVE, name: "Xu ly audit findings", group: "security", description: "Cap nhat trang thai audit findings va ghi chu khac phuc" },
];

const DEFAULT_STAFF_PERMISSION_CODES = [
  PERMISSIONS.ADMIN_ACCESS,
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.ORDERS_VIEW,
  PERMISSIONS.ORDERS_MANAGE,
  PERMISSIONS.PRODUCTS_VIEW,
  PERMISSIONS.PRODUCTS_MANAGE,
  PERMISSIONS.CATEGORIES_MANAGE,
  PERMISSIONS.BRANDS_MANAGE,
  PERMISSIONS.BANNERS_MANAGE,
  PERMISSIONS.PROMOTIONS_MANAGE,
  PERMISSIONS.FAQS_MANAGE,
  PERMISSIONS.CUSTOMERS_VIEW,
  PERMISSIONS.WHOLESALE_REVIEW,
  PERMISSIONS.SECURITY_VIEW,
];

module.exports = {
  PERMISSION_DEFINITIONS,
  DEFAULT_STAFF_PERMISSION_CODES,
};
