export const AUTH_TOKEN_KEY = "shopthubui_token";
export const AUTH_ROLE_KEY = "shopthubui_role";
export const AUTH_WHOLESALE_APPROVED_KEY = "shopthubui_wholesale_approved";
export const AUTH_PERMISSIONS_KEY = "shopthubui_permissions";
export const AUTH_SUPER_ADMIN_KEY = "shopthubui_is_super_admin";

export const setAuthSession = (
  token: string,
  role: string,
  wholesaleApproved = false,
  permissions: string[] = [],
  isSuperAdmin = false,
) => {
  if (typeof window === "undefined") return;
  const normalizedRole = String(role || "").toLowerCase();
  const normalizedWholesaleApproved = wholesaleApproved ? "1" : "0";
  const normalizedPermissions = JSON.stringify(
    Array.isArray(permissions) ? permissions : [],
  );
  const normalizedSuperAdmin = isSuperAdmin ? "1" : "0";
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_ROLE_KEY, normalizedRole);
  localStorage.setItem(AUTH_WHOLESALE_APPROVED_KEY, normalizedWholesaleApproved);
  localStorage.setItem(AUTH_PERMISSIONS_KEY, normalizedPermissions);
  localStorage.setItem(AUTH_SUPER_ADMIN_KEY, normalizedSuperAdmin);
  document.cookie = `auth_token=${encodeURIComponent(token)}; path=/; max-age=86400`;
  document.cookie = `auth_role=${encodeURIComponent(normalizedRole)}; path=/; max-age=86400`;
  document.cookie = `auth_wholesale_approved=${encodeURIComponent(normalizedWholesaleApproved)}; path=/; max-age=86400`;
  document.cookie = `auth_permissions=${encodeURIComponent(normalizedPermissions)}; path=/; max-age=86400`;
  document.cookie = `auth_is_super_admin=${encodeURIComponent(normalizedSuperAdmin)}; path=/; max-age=86400`;
};

export const clearAuthSession = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_ROLE_KEY);
  localStorage.removeItem(AUTH_WHOLESALE_APPROVED_KEY);
  localStorage.removeItem(AUTH_PERMISSIONS_KEY);
  localStorage.removeItem(AUTH_SUPER_ADMIN_KEY);
  document.cookie = "auth_token=; path=/; max-age=0";
  document.cookie = "auth_role=; path=/; max-age=0";
  document.cookie = "auth_wholesale_approved=; path=/; max-age=0";
  document.cookie = "auth_permissions=; path=/; max-age=0";
  document.cookie = "auth_is_super_admin=; path=/; max-age=0";
};

export const getAuthToken = () => {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(AUTH_TOKEN_KEY) || "";
};

export const getAuthRole = () => {
  if (typeof window === "undefined") return "";
  return String(localStorage.getItem(AUTH_ROLE_KEY) || "").toLowerCase();
};

export const getWholesaleApproved = () => {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(AUTH_WHOLESALE_APPROVED_KEY) === "1";
};

export const getAuthPermissions = () => {
  if (typeof window === "undefined") return [] as string[];
  try {
    const raw = localStorage.getItem(AUTH_PERMISSIONS_KEY) || "[]";
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [] as string[];
  }
};

export const getIsSuperAdmin = () => {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(AUTH_SUPER_ADMIN_KEY) === "1";
};
