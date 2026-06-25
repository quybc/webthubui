import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";
import { buildUserExportQuery } from "../user-management.contract";
import type {
  AdminCategory,
  AdminCategoryStats,
  AdminBrand,
  AdminFAQ,
  AdminListResponse,
  AdminProduct,
  AdminProductStats,
  AdminUser,
  AdminUserStats,
  AdminDashboardStats,
  BannerItem,
  WholesaleApplication,
  WholesaleReviewHistoryItem,
} from "../types/admin.types";

const unwrap = <T,>(payload: ApiResponse<T>) => {
  if (!payload.success) throw new Error(payload.message);
  return payload.data;
};

const normalizeList = <T,>(data: T[] | AdminListResponse<T>, page: number, limit: number) => {
  if (Array.isArray(data)) {
    const total = data.length;
    return {
      items: data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
  return data;
};

export const listAdminProducts = async (query: {
  page: number;
  limit: number;
  search: string;
  is_active: "all" | "active" | "inactive";
  is_flash_sale?: string;
  category_ids?: string;
  brand_id?: number | string;
}) => {
  const params: Record<string, string | number> = {
    page: query.page,
    limit: query.limit,
    search: query.search,
  };
  if (query.is_active !== "all") params.is_active = query.is_active === "active" ? 1 : 0;
  if (query.is_flash_sale && query.is_flash_sale !== "all") {
    params.is_flash_sale = query.is_flash_sale;
  }
  if (query.category_ids) {
    params.category_ids = query.category_ids;
  }
  if (query.brand_id) {
    params.brand_id = query.brand_id;
  }
  const res = await api.get<ApiResponse<AdminProduct[] | AdminListResponse<AdminProduct>>>(
    "/api/products",
    { params },
  );
  return normalizeList(unwrap(res.data), query.page, query.limit);
};

export const getAdminProductStats = async () => {
  const res = await api.get<ApiResponse<AdminProductStats>>("/api/products/stats");
  return unwrap(res.data);
};

export const createAdminProduct = async (formData: FormData) => {
  const res = await api.post<ApiResponse<AdminProduct>>("/api/products", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return unwrap(res.data);
};

export const updateAdminProduct = async (id: number, formData: FormData) => {
  const res = await api.put<ApiResponse<AdminProduct>>(`/api/products/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return unwrap(res.data);
};

export const deleteAdminProduct = async (id: number) => {
  const res = await api.delete<ApiResponse<Record<string, never>>>(`/api/products/${id}`);
  return unwrap(res.data);
};

export const listAdminCategories = async (query: {
  page: number;
  limit: number;
  search: string;
  is_active?: "all" | "active" | "inactive";
}) => {
  const params: Record<string, string | number> = {
    page: query.page,
    limit: query.limit,
    search: query.search,
  };
  if (query.is_active && query.is_active !== "all") {
    params.is_active = query.is_active === "active" ? 1 : 0;
  }
  params.include_inactive = 1;
  const res = await api.get<ApiResponse<AdminCategory[] | AdminListResponse<AdminCategory>>>(
    "/api/categories",
    { params },
  );
  return normalizeList(unwrap(res.data), query.page, query.limit);
};

export const createAdminCategory = async (payload: {
  name: string;
  slug?: string;
  parent_id?: number | null;
  description?: string;
}) => {
  const res = await api.post<ApiResponse<AdminCategory>>("/api/categories", payload);
  return unwrap(res.data);
};

export const updateAdminCategory = async (
  id: number,
  payload: {
    name: string;
    slug?: string;
    parent_id?: number | null;
    description?: string;
    is_active?: boolean;
  },
) => {
  const res = await api.put<ApiResponse<AdminCategory>>(`/api/categories/${id}`, payload);
  return unwrap(res.data);
};

export const deleteAdminCategory = async (id: number) => {
  const res = await api.delete<ApiResponse<Record<string, never>>>(`/api/categories/${id}`);
  return unwrap(res.data);
};

export const getAdminCategoryStats = async () => {
  const res = await api.get<ApiResponse<AdminCategoryStats>>("/api/categories/stats");
  return unwrap(res.data);
};

export const listAdminUsers = async (query: {
  page: number;
  limit: number;
  search: string;
  customer_type: "all" | "retail" | "wholesale";
  account_status: "all" | "pending" | "approved" | "rejected";
  is_active?: "all" | "active" | "inactive";
}) => {
  const params: Record<string, string | number> = {
    page: query.page,
    limit: query.limit,
    search: query.search,
  };
  if (query.customer_type !== "all") params.customer_type = query.customer_type;
  if (query.account_status !== "all") params.account_status = query.account_status;
  if (query.is_active && query.is_active !== "all") {
    params.is_active = query.is_active === "active" ? 1 : 0;
  }
  const res = await api.get<ApiResponse<{ items: AdminUser[]; pagination: AdminListResponse<AdminUser>["pagination"] }>>(
    "/api/users",
    { params },
  );
  return unwrap(res.data);
};

export const getAdminUserStats = async () => {
  const res = await api.get<ApiResponse<AdminUserStats>>("/api/users/stats");
  return unwrap(res.data);
};

export const getAdminUserDetail = async (id: number) => {
  const res = await api.get<ApiResponse<AdminUser>>(`/api/users/${id}`);
  return unwrap(res.data);
};

export const updateAdminUser = async (
  id: number,
  payload: Partial<{
    full_name: string;
    phone: string;
    address: string;
    customer_type: "retail" | "wholesale";
    account_status: "pending" | "approved" | "rejected";
    is_active: boolean;
    note: string;
  }>,
) => {
  const res = await api.put<ApiResponse<AdminUser>>(`/api/users/${id}`, payload);
  return unwrap(res.data);
};

export const listWholesaleApplications = async (query: {
  page: number;
  limit: number;
  search: string;
  status: "all" | "pending" | "approved" | "rejected" | "info_requested";
}) => {
  const params: Record<string, string | number> = {
    page: query.page,
    limit: query.limit,
    search: query.search,
  };
  if (query.status !== "all") params.status = query.status;
  const res = await api.get<ApiResponse<{ items: WholesaleApplication[]; pagination: AdminListResponse<WholesaleApplication>["pagination"] }>>(
    "/api/wholesale/applications",
    { params },
  );
  return unwrap(res.data);
};

export const approveWholesaleApplication = async (id: number, note: string) => {
  const res = await api.put<ApiResponse<Record<string, unknown>>>(`/api/wholesale/approve/${id}`, { note });
  return unwrap(res.data);
};

export const rejectWholesaleApplication = async (id: number, note: string) => {
  const res = await api.put<ApiResponse<Record<string, unknown>>>(`/api/wholesale/reject/${id}`, { note });
  return unwrap(res.data);
};

export const requestMoreInfoWholesaleApplication = async (id: number, note: string) => {
  const res = await api.put<ApiResponse<Record<string, unknown>>>(`/api/wholesale/request-info/${id}`, { note });
  return unwrap(res.data);
};

export const getWholesaleReviewHistory = async (id: number) => {
  const res = await api.get<ApiResponse<WholesaleReviewHistoryItem[]>>(`/api/wholesale/history/${id}`);
  return unwrap(res.data);
};

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

export const exportUsersExcel = async (query: {
  search: string;
  customer_type: "all" | "retail" | "wholesale";
  account_status: "all" | "pending" | "approved" | "rejected";
}) => {
  const params = buildUserExportQuery(query);
  const res = await api.get("/api/users/export/excel", { params, responseType: "blob" });
  downloadBlob(res.data as Blob, "users.xlsx");
};

export const exportUsersPdf = async (query: {
  search: string;
  customer_type: "all" | "retail" | "wholesale";
  account_status: "all" | "pending" | "approved" | "rejected";
}) => {
  const params = buildUserExportQuery(query);
  const res = await api.get("/api/users/export/pdf", { params, responseType: "blob" });
  downloadBlob(res.data as Blob, "users.pdf");
};

export const listPublicBanners = async () => {
  const res = await api.get<ApiResponse<BannerItem[]>>("/api/banners");
  return unwrap(res.data);
};

export const listAdminBanners = async () => {
  const res = await api.get<ApiResponse<BannerItem[]>>("/api/banners/admin");
  return unwrap(res.data);
};

export const uploadAdminBanners = async (files: File[]) => {
  const fd = new FormData();
  for (const file of files) fd.append("images", file);
  const res = await api.post<ApiResponse<BannerItem[]>>("/api/banners/upload", fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return unwrap(res.data);
};

export const updateAdminBanner = async (
  id: number,
  payload: Partial<{
    title: string;
    subtitle: string;
    cta_text: string;
    cta_link: string;
    order_index: number;
    is_active: boolean;
  }>,
) => {
  const res = await api.put<ApiResponse<BannerItem>>(`/api/banners/${id}`, payload);
  return unwrap(res.data);
};

export const deleteAdminBanner = async (id: number) => {
  const res = await api.delete<ApiResponse<Record<string, never>>>(`/api/banners/${id}`);
  return unwrap(res.data);
};

export const listAdminFaqs = async () => {
  const res = await api.get<ApiResponse<AdminFAQ[]>>("/api/admin/faqs");
  return unwrap(res.data);
};

export const createAdminFaq = async (payload: { question: string; answer: string; is_active?: boolean }) => {
  const res = await api.post<ApiResponse<AdminFAQ>>("/api/admin/faqs", payload);
  return unwrap(res.data);
};

export const updateAdminFaq = async (
  id: number,
  payload: Partial<{ question: string; answer: string; is_active: boolean }>
) => {
  const res = await api.put<ApiResponse<AdminFAQ>>(`/api/admin/faqs/${id}`, payload);
  return unwrap(res.data);
};

export const deleteAdminFaq = async (id: number) => {
  const res = await api.delete<ApiResponse<Record<string, never>>>(`/api/admin/faqs/${id}`);
  return unwrap(res.data);
};

export const listPublicBrands = async () => {
  const res = await api.get<ApiResponse<AdminBrand[]>>("/api/brands");
  return unwrap(res.data);
};

export const listAdminBrands = async (query?: { search?: string; is_active?: boolean }) => {
  const params: Record<string, any> = { ...query };
  const res = await api.get<ApiResponse<AdminBrand[]>>("/api/brands", { params });
  return unwrap(res.data);
};

export const createAdminBrand = async (formData: FormData) => {
  const res = await api.post<ApiResponse<AdminBrand>>("/api/admin/brands", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return unwrap(res.data);
};

export const updateAdminBrand = async (id: number, formData: FormData) => {
  const res = await api.put<ApiResponse<AdminBrand>>(`/api/admin/brands/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return unwrap(res.data);
};

export const deleteAdminBrand = async (id: number) => {
  const res = await api.delete<ApiResponse<Record<string, never>>>(`/api/admin/brands/${id}`);
  return unwrap(res.data);
};

export const listAdminOrders = async () => {
  const res = await api.get<ApiResponse<any[]>>("/api/orders");
  return unwrap(res.data);
};

export const updateAdminOrderStatus = async (id: number, status: string) => {
  const res = await api.put<ApiResponse<any>>(`/api/orders/${id}/status`, { status });
  return unwrap(res.data);
};

export const getAdminChatbotKey = async () => {
  const res = await api.get<ApiResponse<{ key: string }>>("/api/admin/chatbot/config");
  return unwrap(res.data);
};

export const updateAdminChatbotKey = async (key: string) => {
  const res = await api.post<ApiResponse<{ key: string }>>("/api/admin/chatbot/config", { key });
  return unwrap(res.data);
};

export const getSystemSettings = async (): Promise<Record<string, string>> => {
  const res = await api.get<ApiResponse<Record<string, string>>>("/api/admin/settings");
  return unwrap(res.data);
};

export const updateSystemSettings = async (payload: Record<string, string>): Promise<Record<string, string>> => {
  const res = await api.put<ApiResponse<Record<string, string>>>("/api/admin/settings", payload);
  return unwrap(res.data);
};

export const getPublicSystemSettings = async (): Promise<Record<string, string>> => {
  const res = await api.get<ApiResponse<Record<string, string>>>("/api/settings/public");
  return unwrap(res.data);
};

export const generateAiReviews = async (count: number): Promise<any[]> => {
  const res = await api.post<ApiResponse<any[]>>("/api/admin/settings/generate-reviews", { count });
  return unwrap(res.data);
};

export const uploadFavicon = async (file: File): Promise<{ url: string }> => {
  const fd = new FormData();
  fd.append("favicon", file);
  const res = await api.post<ApiResponse<{ url: string }>>("/api/admin/settings/upload-favicon", fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return unwrap(res.data);
};

export const getAdminDashboardStats = async (): Promise<AdminDashboardStats> => {
  const res = await api.get<ApiResponse<AdminDashboardStats>>("/api/admin/dashboard-stats");
  return unwrap(res.data);
};

