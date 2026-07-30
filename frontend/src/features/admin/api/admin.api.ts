import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";
import { buildUserExportQuery } from "../user-management.contract";
import type {
  AdminCategory,
  AdminCategoryStats,
  AdminBrand,
  AdminFAQ,
  AdminListResponse,
  AdminPagination,
  AdminProduct,
  AdminProductStats,
  AdminPermission,
  AdminUser,
  AdminUserStats,
  AdminDashboardStats,
  AdminStaff,
  BannerItem,
  SecurityActivityItem,
  SecurityFinding,
  SecurityOverview,
  SecuritySecretHealth,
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

export const deleteAdminUser = async (id: number) => {
  const res = await api.delete<ApiResponse<Record<string, never>>>(`/api/users/${id}`);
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

export const testEmailSettings = async (email: string): Promise<any> => {
  const res = await api.post<ApiResponse<any>>("/api/admin/settings/test-email", { email });
  return unwrap(res.data);
};

export const testZaloSettings = async (payload: string | { phone: string; mode?: "development" | "production" }): Promise<any> => {
  const body = typeof payload === "string" ? { phone: payload } : payload;
  const res = await api.post<ApiResponse<any>>("/api/admin/settings/test-zalo", body);
  return unwrap(res.data);
};

export type ApprovedZaloTemplate = {
  templateId: string;
  templateName: string;
  status?: string;
  rawStatus?: string;
  category?: string;
  variables?: string[];
  lastSyncedAt?: string;
  preview?: string;
  raw?: Record<string, unknown>;
};

export const getZaloTemplates = async (): Promise<ApprovedZaloTemplate[]> => {
  const res = await api.get("/api/admin/settings/zalo-templates");
  const payload = res.data as ApiResponse<ApprovedZaloTemplate[]> & { error?: boolean };
  if ((payload as { error?: boolean }).error) {
    throw new Error(payload.message || "Khong the lay danh sach template tu Zalo");
  }
  return unwrap(payload);
};

export const sendZaloBroadcast = async (payload: {
  target: "all" | "retail" | "wholesale";
  templateId: string;
  templateData: Record<string, string>;
}): Promise<any> => {
  const res = await api.post<ApiResponse<any>>("/api/admin/settings/zalo-broadcast", payload);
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

export type PancakeConfigData = {
  shop_id: string;
  api_key: string;
  api_url: string;
};

export type PancakeTestResponse = {
  connected: boolean;
  message: string;
  products_ok?: boolean;
  warehouses_ok?: boolean;
  product_total?: number;
  warehouse_count?: number;
};

export type PancakeSyncResponse = {
  success: boolean;
  processed: number;
  inserted: number;
  updated: number;
  skipped: number;
  valid_phone_count: number;
  invalid_phone_count: number;
  duplicate_phone_count: number;
  staged_count: number;
  approved_count: number;
  merged_count: number;
  totalSynced: number;
  errors: string[];
  has_more?: boolean;
};

export type PancakePreviewCustomer = {
  pancake_customer_id: string;
  full_name: string;
  phone: string;
  phone_normalized?: string;
  email: string;
  order_count: number;
  purchased_amount: number;
  last_order_at: string | null;
  inserted_at: string | null;
  is_existing: boolean;
  is_approved?: boolean;
  sync_status?:
    | "draft"
    | "approved"
    | "merged"
    | "invalid_phone"
    | "duplicate_candidate"
    | "synced_only"
    | "invited"
    | "activated";
  sync_note?: string | null;
  db_record: {
    id: number;
    pancake_customer_id: string;
    full_name: string;
    phone?: string;
    phone_normalized?: string;
    email: string;
    order_count: number;
    purchased_amount: number;
    last_order_at: string | null;
    inserted_at: string | null;
    sync_at: string;
    is_approved?: boolean;
    sync_status?: string;
    sync_note?: string | null;
  } | null;
};

export type PancakePreviewResponse = {
  customers: PancakePreviewCustomer[];
  page: number;
  limit: number;
  has_more: boolean;
  totalSyncedInDb: number;
  total?: number | null;
  total_pages?: number | null;
  preview_scope?: "database" | "api_page_sample";
  valid_phone_count?: number;
  invalid_phone_count?: number;
  duplicate_phone_count?: number;
  staged_count?: number;
  approved_count?: number;
  merged_count?: number;
};

export const getPancakeConfig = async (): Promise<PancakeConfigData> => {
  const res = await api.get<ApiResponse<PancakeConfigData>>("/api/admin/pancake/config");
  return unwrap(res.data);
};

export const savePancakeConfig = async (data: PancakeConfigData): Promise<PancakeConfigData> => {
  const res = await api.post<ApiResponse<PancakeConfigData>>("/api/admin/pancake/config", data);
  return unwrap(res.data);
};

export const testPancakeConnection = async (data: PancakeConfigData): Promise<PancakeTestResponse> => {
  const res = await api.post<ApiResponse<PancakeTestResponse>>("/api/admin/pancake/test", data);
  return unwrap(res.data);
};

export const previewPancakeCustomers = async (
  page: number, 
  limit: number, 
  search?: string,
  sort_by?: string | null,
  sort_order?: string | null,
  source?: string,
  start_date?: string,
  end_date?: string,
  is_active?: string,
  approval_status?: string
): Promise<PancakePreviewResponse> => {
  const res = await api.get<ApiResponse<PancakePreviewResponse>>("/api/admin/pancake/preview", {
    params: { page, limit, search, sort_by, sort_order, source, start_date, end_date, is_active, approval_status }
  });
  return unwrap(res.data);
};

export const syncSelectedPancakeCustomers = async (customers: PancakePreviewCustomer[]): Promise<PancakeSyncResponse> => {
  const res = await api.post<ApiResponse<PancakeSyncResponse>>("/api/admin/pancake/sync-selected", {
    customers
  });
  return unwrap(res.data);
};

export const syncPancakeCustomers = async (page?: number, start_date?: string, end_date?: string): Promise<PancakeSyncResponse> => {
  const res = await api.post<ApiResponse<PancakeSyncResponse>>("/api/admin/pancake/sync", {}, {
    params: { page, start_date, end_date }
  });
  return unwrap(res.data);
};

export type PancakeSyncTaskStatus = {
  taskId?: string;
  id?: string;
  status: "running" | "paused" | "completed" | "failed";
  total_pages: number;
  current_page: number;
  processed: number;
  inserted: number;
  updated: number;
  skipped: number;
  valid_phone_count: number;
  invalid_phone_count: number;
  duplicate_phone_count: number;
  staged_count: number;
  approved_count: number;
  merged_count: number;
  errors: string[];
  has_more: boolean;
  last_checkpoint_at?: string | null;
};

export const startPancakeBackgroundSync = async (months: string): Promise<{ task_id: string }> => {
  const res = await api.post<ApiResponse<{ task_id: string }>>("/api/admin/pancake/sync-background", {
    months
  });
  return unwrap(res.data);
};

export const getPancakeSyncStatus = async (taskId: string): Promise<PancakeSyncTaskStatus> => {
  const res = await api.get<ApiResponse<PancakeSyncTaskStatus>>(`/api/admin/pancake/sync-status/${taskId}`);
  return unwrap(res.data);
};

export const getActivePancakeSyncTask = async (): Promise<PancakeSyncTaskStatus | null> => {
  const res = await api.get<ApiResponse<PancakeSyncTaskStatus | null>>("/api/admin/pancake/active-task");
  return unwrap(res.data);
};

export const pausePancakeSyncTask = async (taskId: string): Promise<PancakeSyncTaskStatus> => {
  const res = await api.put<ApiResponse<PancakeSyncTaskStatus>>(`/api/admin/pancake/sync-status/${taskId}/pause`);
  return unwrap(res.data);
};

export const resumePancakeSyncTask = async (taskId: string): Promise<PancakeSyncTaskStatus> => {
  const res = await api.put<ApiResponse<PancakeSyncTaskStatus>>(`/api/admin/pancake/sync-status/${taskId}/resume`);
  return unwrap(res.data);
};

export const cancelPancakeSyncTask = async (taskId: string): Promise<PancakeSyncTaskStatus> => {
  const res = await api.delete<ApiResponse<PancakeSyncTaskStatus>>(`/api/admin/pancake/sync-status/${taskId}`);
  return unwrap(res.data);
};

export type PancakeProductStatus = "all" | "pending_mapping" | "ready" | "published" | "error";

export type PancakeStagedProduct = {
  id: number;
  pancake_product_id: string;
  mapped_product_id: number | null;
  name: string;
  source_category_id: string | null;
  source_category_name: string | null;
  variation_count: number;
  active_variation_count: number;
  retail_price_min: number;
  stock_total: number;
  status: Exclude<PancakeProductStatus, "all">;
  sync_note: string | null;
  images: string[];
  updated_at: string;
};

export type PancakeProductStats = {
  total: number;
  ready: number;
  pending_mapping: number;
  published: number;
  error: number;
};

export type PancakeProductStagedResponse = {
  items: PancakeStagedProduct[];
  pagination: AdminPagination;
  stats: PancakeProductStats;
};

export type PancakeProductCategoryMapping = {
  id: number;
  source_category_id: string;
  source_category_name: string | null;
  category_id: number;
  is_active: boolean;
  Category?: { id: number; name: string; slug?: string };
};

export const listPancakeStagedProducts = async (query: {
  page: number;
  limit: number;
  search?: string;
  status?: PancakeProductStatus;
}): Promise<PancakeProductStagedResponse> => {
  const res = await api.get<ApiResponse<PancakeProductStagedResponse>>("/api/admin/pancake/products/staged", {
    params: query,
  });
  return unwrap(res.data);
};

export const startPancakeProductSync = async (): Promise<{ task_id: string }> => {
  const res = await api.post<ApiResponse<{ task_id: string }>>("/api/admin/pancake/products/sync");
  return unwrap(res.data);
};

export const getActivePancakeProductSyncTask = async (): Promise<PancakeSyncTaskStatus | null> => {
  const res = await api.get<ApiResponse<PancakeSyncTaskStatus | null>>("/api/admin/pancake/product-sync-tasks/active");
  return unwrap(res.data);
};

export const getPancakeProductSyncTask = async (taskId: string): Promise<PancakeSyncTaskStatus> => {
  const res = await api.get<ApiResponse<PancakeSyncTaskStatus>>(`/api/admin/pancake/product-sync-tasks/${taskId}`);
  return unwrap(res.data);
};

export const approvePancakeProduct = async (id: number): Promise<AdminProduct> => {
  const res = await api.post<ApiResponse<AdminProduct>>(`/api/admin/pancake/products/${id}/approve`);
  return unwrap(res.data);
};

export const bulkApprovePancakeProducts = async (ids: number[]): Promise<{ success_count: number; fail_count: number; errors: Array<{ id: number; message: string }> }> => {
  const res = await api.post<ApiResponse<{ success_count: number; fail_count: number; errors: Array<{ id: number; message: string }> }>>("/api/admin/pancake/products/bulk-approve", { ids });
  return unwrap(res.data);
};

export const listPancakeProductCategoryMappings = async (): Promise<{
  mappings: PancakeProductCategoryMapping[];
  source_categories: Array<{ source_category_id: string; source_category_name: string | null }>;
}> => {
  const res = await api.get<ApiResponse<{
    mappings: PancakeProductCategoryMapping[];
    source_categories: Array<{ source_category_id: string; source_category_name: string | null }>;
  }>>("/api/admin/pancake/product-category-mappings");
  return unwrap(res.data);
};

export const savePancakeProductCategoryMappings = async (
  items: Array<{ source_category_id: string; source_category_name?: string | null; category_id: number; is_active?: boolean }>,
): Promise<{ saved_count: number; mappings: PancakeProductCategoryMapping[] }> => {
  const res = await api.post<ApiResponse<{ saved_count: number; mappings: PancakeProductCategoryMapping[] }>>("/api/admin/pancake/product-category-mappings", { items });
  return unwrap(res.data);
};

export type CustomerMasterItem = {
  id: number;
  phone: string;
  phone_normalized: string;
  full_name: string;
  email: string;
  source: "PANCAKE" | "WEB" | "MERGED";
  has_web_account: boolean;
  activation_status?: "synced_only" | "invited" | "activated";
  activation_invited_at?: string | null;
  activated_at?: string | null;
  web_user_id: number | null;
  pancake_customer_id: string;
  zalo_opt_in_status: "unknown" | "opted_in" | "opted_out";
  can_receive_zalo_campaign: boolean;
  do_not_contact: boolean;
  customer_tags: string[];
  order_count: number;
  purchased_amount: number;
  last_order_at: string | null;
  imported_at: string | null;
  last_sync_at: string | null;
  last_campaign_at: string | null;
  is_active: boolean;
};

export type MessageTemplateBinding = {
  id: number;
  code: string;
  name: string;
  category: "transactional" | "campaign";
  trigger_type: "otp" | "delivery_completed" | "campaign" | "transactional";
  zalo_template_id: string;
  description?: string | null;
  send_mode: "development" | "production";
  is_auto_enabled: boolean;
  variable_mapping: Record<string, string>;
  default_values: Record<string, string>;
  is_active: boolean;
};

export type ZaloActivityItem = {
  id: number;
  source?: string;
  source_event_key?: string;
  trigger_code?: string;
  template_binding_code: string;
  template_id: string;
  order_code?: string | null;
  phone?: string | null;
  customer_name?: string | null;
  status: string;
  payload?: Record<string, unknown>;
  response_data?: Record<string, unknown>;
  error_message?: string | null;
  sent_at?: string | null;
  createdAt?: string;
  created_at?: string;
  mode?: string;
  name?: string;
  success_count?: number;
  fail_count?: number;
  stub_count?: number;
};

export type ZaloSecretHealth = {
  key: string;
  masked_value: string;
  source: "env" | "db" | "missing";
  is_set: boolean;
  overridden_by_env: boolean;
  last_updated_at?: string | null;
};

export type ZaloWorkflowStatus = {
  code: string;
  title: string;
  template_id: string;
  binding_code: string;
  binding_name: string;
  is_binding_present: boolean;
  is_active: boolean;
  is_auto_enabled: boolean;
  ready: boolean;
  issues: string[];
};

export type ZaloSetupOverview = {
  connection: {
    app_id_set: boolean;
    access_token_set: boolean;
    refresh_token_set: boolean;
    app_secret_set: boolean;
    mode: "development" | "production";
    dev_test_phones: string[];
    points_divisor: number;
  };
  secrets: {
    access_token: ZaloSecretHealth | null;
    refresh_token: ZaloSecretHealth | null;
    app_secret: ZaloSecretHealth | null;
  };
  bindings: MessageTemplateBinding[];
  workflows: ZaloWorkflowStatus[];
  recommendations: string[];
};

export type ZaloStatsResponse = {
  totals: {
    total: number;
    sent: number;
    delivered: number;
    failed: number;
    blocked: number;
    stub: number;
    pending: number;
  };
  by_trigger: Record<string, {
    total: number;
    sent: number;
    delivered: number;
    failed: number;
    blocked: number;
    stub: number;
    pending: number;
  }>;
  by_day: Array<{
    day: string;
    trigger_code: string;
    status: string;
    count: number | string;
  }>;
  recent_failures: ZaloActivityItem[];
};

export const listCustomerMasters = async (query: Record<string, string | number>): Promise<{ items: CustomerMasterItem[]; pagination: AdminPagination }> => {
  const res = await api.get<ApiResponse<{ items: CustomerMasterItem[]; pagination: AdminPagination }>>("/api/admin/customer-masters", { params: query });
  return unwrap(res.data);
};

export const updateCustomerMaster = async (id: number, payload: Partial<CustomerMasterItem> & { customer_tags?: string[] | string }): Promise<CustomerMasterItem> => {
  const res = await api.patch<ApiResponse<CustomerMasterItem>>(`/api/admin/customer-masters/${id}`, payload);
  return unwrap(res.data);
};

export const inviteCustomerMasterActivation = async (ids: number[]): Promise<{
  success_count: number;
  fail_count: number;
  details: Array<{ id: number; phone: string; success: boolean; message?: string }>;
}> => {
  const res = await api.post<
    ApiResponse<{
      success_count: number;
      fail_count: number;
      details: Array<{ id: number; phone: string; success: boolean; message?: string }>;
    }>
  >("/api/admin/customer-masters/invite-activation", { ids });
  return unwrap(res.data);
};

export const previewZaloRecipients = async (payload: Record<string, string>): Promise<{ total: number; eligible: number }> => {
  const res = await api.post<ApiResponse<{ total: number; eligible: number }>>("/api/admin/zalo/preview-recipients", payload);
  return unwrap(res.data);
};

export const listZaloTemplateBindings = async (): Promise<MessageTemplateBinding[]> => {
  const res = await api.get<ApiResponse<MessageTemplateBinding[]>>("/api/admin/zalo/template-bindings");
  return unwrap(res.data);
};

export const saveZaloTemplateBinding = async (payload: Partial<MessageTemplateBinding> & { code: string; name: string; zalo_template_id: string; category: string }): Promise<MessageTemplateBinding> => {
  const res = await api.post<ApiResponse<MessageTemplateBinding>>("/api/admin/zalo/template-bindings", payload);
  return unwrap(res.data);
};

export const deleteZaloTemplateBinding = async (code: string): Promise<{ code: string }> => {
  const res = await api.delete<ApiResponse<{ code: string }>>(`/api/admin/zalo/template-bindings/${code}`);
  return unwrap(res.data);
};

export const previewZaloBindingPayload = async (payload: { binding_code: string; customer_id: number; runtime_context: Record<string, string> }): Promise<{ template_id: string; payload: Record<string, string> }> => {
  const res = await api.post<ApiResponse<{ template_id: string; payload: Record<string, string> }>>("/api/admin/zalo/preview-payload", payload);
  return unwrap(res.data);
};

export const sendZaloCampaign = async (payload: { name?: string; binding_code: string; customer_ids?: number[]; filters?: Record<string, string>; runtime_context?: Record<string, string>; dry_run?: boolean }): Promise<{ total: number; successCount: number; failCount: number; stubCount: number; details: any[] }> => {
  const res = await api.post<ApiResponse<{ total: number; successCount: number; failCount: number; stubCount: number; details: any[] }>>("/api/admin/zalo/send-campaign", payload);
  return unwrap(res.data);
};

export const testZaloTemplate = async (payload: { phone: string; template_id: string; payload: Record<string, string | number | boolean>; mode?: "development" | "production" }) => {
  const res = await api.post<ApiResponse<any>>("/api/admin/zalo/test-template", payload);
  return unwrap(res.data);
};

export const testZaloTrigger = async (payload: { binding_code: string; phone: string; runtime_context: Record<string, string>; mode?: "development" | "production" }) => {
  const res = await api.post<ApiResponse<any>>("/api/admin/zalo/test-trigger", payload);
  return unwrap(res.data);
};

export const getZaloActivity = async (limit = 20): Promise<{ trigger_logs: ZaloActivityItem[]; campaign_runs: ZaloActivityItem[] }> => {
  const res = await api.get<ApiResponse<{ trigger_logs: ZaloActivityItem[]; campaign_runs: ZaloActivityItem[] }>>("/api/admin/zalo/activity", {
    params: { limit },
  });
  return unwrap(res.data);
};

export const getZaloLogs = async (params: {
  limit?: number;
  trigger_code?: string;
  status?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
}): Promise<ZaloActivityItem[]> => {
  const res = await api.get<ApiResponse<ZaloActivityItem[]>>("/api/admin/zalo/logs", { params });
  return unwrap(res.data);
};

export const getZaloStats = async (params?: {
  date_from?: string;
  date_to?: string;
}): Promise<ZaloStatsResponse> => {
  const res = await api.get<ApiResponse<ZaloStatsResponse>>("/api/admin/zalo/stats", { params });
  return unwrap(res.data);
};

export const getZaloSetupOverview = async (): Promise<ZaloSetupOverview> => {
  const res = await api.get<ApiResponse<ZaloSetupOverview>>("/api/admin/zalo/setup-overview");
  return unwrap(res.data);
};

export const updateZaloSecrets = async (payload: {
  access_token?: string;
  refresh_token?: string;
  app_secret?: string;
}): Promise<ZaloSetupOverview> => {
  const res = await api.put<ApiResponse<ZaloSetupOverview>>("/api/admin/zalo/secrets", payload);
  return unwrap(res.data);
};

export const applyZaloStandardSetup = async (payload: {
  app_id: string;
  otp_template_id: string;
  delivery_template_id: string;
  order_success_template_id: string;
  enable_delivery_completed: boolean;
  enable_order_success: boolean;
  mode: "development" | "production";
  dev_test_phones: string;
  points_divisor: string;
}): Promise<ZaloSetupOverview> => {
  const res = await api.post<ApiResponse<ZaloSetupOverview>>("/api/admin/zalo/apply-standard-setup", payload);
  return unwrap(res.data);
};

export const listAdminStaff = async (query: {
  page: number;
  limit: number;
  search: string;
}): Promise<{ items: AdminStaff[]; pagination: AdminPagination }> => {
  const res = await api.get<ApiResponse<{ items: AdminStaff[]; pagination: AdminPagination }>>("/api/admin/staff", {
    params: query,
  });
  return unwrap(res.data);
};

export const getAdminStaff = async (id: number): Promise<AdminStaff> => {
  const res = await api.get<ApiResponse<AdminStaff>>(`/api/admin/staff/${id}`);
  return unwrap(res.data);
};

export const listAdminPermissions = async (): Promise<AdminPermission[]> => {
  const res = await api.get<ApiResponse<AdminPermission[]>>("/api/admin/staff/permissions");
  return unwrap(res.data);
};

export const createAdminStaff = async (payload: {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  address?: string;
  permissions: string[];
  is_active?: boolean;
}): Promise<AdminStaff> => {
  const res = await api.post<ApiResponse<AdminStaff>>("/api/admin/staff", payload);
  return unwrap(res.data);
};

export const updateAdminStaff = async (
  id: number,
  payload: Partial<{
    full_name: string;
    email: string;
    phone: string;
    password: string;
    address: string;
    is_active: boolean;
    permissions: string[];
  }>,
): Promise<AdminStaff> => {
  const res = await api.put<ApiResponse<AdminStaff>>(`/api/admin/staff/${id}`, payload);
  return unwrap(res.data);
};

export const updateAdminStaffPermissions = async (id: number, permissions: string[]): Promise<AdminStaff> => {
  const res = await api.put<ApiResponse<AdminStaff>>(`/api/admin/staff/${id}/permissions`, { permissions });
  return unwrap(res.data);
};

export const updateAdminStaffStatus = async (id: number, is_active: boolean): Promise<AdminStaff> => {
  const res = await api.put<ApiResponse<AdminStaff>>(`/api/admin/staff/${id}/status`, { is_active });
  return unwrap(res.data);
};

export const getSecurityOverview = async (): Promise<SecurityOverview> => {
  const res = await api.get<ApiResponse<SecurityOverview>>("/api/admin/security/overview");
  return unwrap(res.data);
};

export const getSecurityPolicies = async (): Promise<Record<string, string>> => {
  const res = await api.get<ApiResponse<Record<string, string>>>("/api/admin/security/policies");
  return unwrap(res.data);
};

export const updateSecurityPolicies = async (payload: Record<string, string>): Promise<Record<string, string>> => {
  const res = await api.put<ApiResponse<Record<string, string>>>("/api/admin/security/policies", payload);
  return unwrap(res.data);
};

export const getSecuritySecrets = async (): Promise<SecuritySecretHealth[]> => {
  const res = await api.get<ApiResponse<SecuritySecretHealth[]>>("/api/admin/security/secrets");
  return unwrap(res.data);
};

export const updateSecuritySecret = async (key: string, value: string): Promise<SecuritySecretHealth> => {
  const res = await api.put<ApiResponse<SecuritySecretHealth>>(`/api/admin/security/secrets/${key}`, { value });
  return unwrap(res.data);
};

export const getSecurityActivity = async (limit = 50): Promise<SecurityActivityItem[]> => {
  const res = await api.get<ApiResponse<SecurityActivityItem[]>>("/api/admin/security/activity", {
    params: { limit },
  });
  return unwrap(res.data);
};

export const getSecurityFindings = async (): Promise<SecurityFinding[]> => {
  const res = await api.get<ApiResponse<SecurityFinding[]>>("/api/admin/security/findings");
  return unwrap(res.data);
};

export const updateSecurityFinding = async (
  id: number,
  payload: Partial<Pick<SecurityFinding, "status" | "resolved_note">>,
): Promise<SecurityFinding> => {
  const res = await api.patch<ApiResponse<SecurityFinding>>(`/api/admin/security/findings/${id}`, payload);
  return unwrap(res.data);
};
