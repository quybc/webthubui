export const ADMIN_PERMISSIONS = {
  ADMIN_ACCESS: "admin.access",
  DASHBOARD_VIEW: "dashboard.view",
  ORDERS_VIEW: "orders.view",
  ORDERS_MANAGE: "orders.manage",
  PRODUCTS_VIEW: "products.view",
  PRODUCTS_MANAGE: "products.manage",
  CATEGORIES_MANAGE: "categories.manage",
  BRANDS_MANAGE: "brands.manage",
  BANNERS_MANAGE: "banners.manage",
  PROMOTIONS_MANAGE: "promotions.manage",
  FAQS_MANAGE: "faqs.manage",
  WHOLESALE_REVIEW: "wholesale.review",
  CUSTOMERS_VIEW: "customers.view",
  CUSTOMERS_MANAGE: "customers.manage",
  CUSTOMERS_DELETE: "customers.delete",
  SETTINGS_MANAGE: "settings.manage",
  CHATBOT_MANAGE: "chatbot.manage",
  INTEGRATIONS_MANAGE: "integrations.manage",
  STAFF_MANAGE: "staff.manage",
  SECURITY_VIEW: "security.view",
  SECURITY_MANAGE: "security.manage",
  SECURITY_AUDIT_RESOLVE: "security.audit.resolve",
} as const;

export type AdminPermissionCode =
  (typeof ADMIN_PERMISSIONS)[keyof typeof ADMIN_PERMISSIONS];

export const hasAdminPermission = (
  permissions: string[] | undefined,
  code: AdminPermissionCode,
  isSuperAdmin = false,
) => isSuperAdmin || Boolean(permissions?.includes(code));
