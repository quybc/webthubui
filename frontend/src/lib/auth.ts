export const AUTH_TOKEN_KEY = "shopthubui_token";
export const AUTH_ROLE_KEY = "shopthubui_role";
export const AUTH_WHOLESALE_APPROVED_KEY = "shopthubui_wholesale_approved";

export const setAuthSession = (token: string, role: string, wholesaleApproved = false) => {
  if (typeof window === "undefined") return;
  const normalizedRole = String(role || "").toLowerCase();
  const normalizedWholesaleApproved = wholesaleApproved ? "1" : "0";
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_ROLE_KEY, normalizedRole);
  localStorage.setItem(AUTH_WHOLESALE_APPROVED_KEY, normalizedWholesaleApproved);
  document.cookie = `auth_token=${encodeURIComponent(token)}; path=/; max-age=86400`;
  document.cookie = `auth_role=${encodeURIComponent(normalizedRole)}; path=/; max-age=86400`;
  document.cookie = `auth_wholesale_approved=${encodeURIComponent(normalizedWholesaleApproved)}; path=/; max-age=86400`;
};

export const clearAuthSession = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_ROLE_KEY);
  localStorage.removeItem(AUTH_WHOLESALE_APPROVED_KEY);
  document.cookie = "auth_token=; path=/; max-age=0";
  document.cookie = "auth_role=; path=/; max-age=0";
  document.cookie = "auth_wholesale_approved=; path=/; max-age=0";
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
