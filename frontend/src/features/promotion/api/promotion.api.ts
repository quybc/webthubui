import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";
import type { 
  Promotion, 
  ValidateDiscountResponse, 
  PromotionKPIStats, 
  PromotionAnalyticsReport 
} from "../types/promotion.types";

const unwrap = <T,>(payload: ApiResponse<T>) => {
  if (!payload.success) throw new Error(payload.message);
  return payload.data;
};

// --- Client / Public API ---

export const listPublicDiscounts = async (): Promise<Promotion[]> => {
  const res = await api.get("/api/discounts");
  return res.data.data;
};

/**
 * Xác thực mã giảm giá
 */
export const validateDiscount = async (code: string, order_amount: number, items?: any[]) => {
  const res = await api.post<ApiResponse<ValidateDiscountResponse>>("/api/discounts/validate", {
    code,
    order_amount,
    items
  });
  return unwrap(res.data);
};

// --- Admin API ---

export const listAdminDiscounts = async (query?: { search?: string; is_active?: boolean; promotion_type?: string }) => {
  const params: Record<string, any> = { ...query };
  const res = await api.get<ApiResponse<Promotion[]>>("/api/admin/discounts", { params });
  return unwrap(res.data);
};

export const createAdminDiscount = async (payload: any) => {
  const res = await api.post<ApiResponse<Promotion>>("/api/admin/discounts", payload);
  return unwrap(res.data);
};

export const updateAdminDiscount = async (id: number, payload: any) => {
  const res = await api.put<ApiResponse<Promotion>>(`/api/admin/discounts/${id}`, payload);
  return unwrap(res.data);
};

export const deleteAdminDiscount = async (id: number) => {
  const res = await api.delete<ApiResponse<Record<string, never>>>(`/api/admin/discounts/${id}`);
  return unwrap(res.data);
};

export const getPromotionKPIs = async (): Promise<PromotionKPIStats> => {
  const res = await api.get<ApiResponse<PromotionKPIStats>>("/api/admin/discounts/stats");
  return unwrap(res.data);
};

export const getPromotionAnalyticsReport = async (days: string | number = "all"): Promise<PromotionAnalyticsReport> => {
  const res = await api.get<ApiResponse<PromotionAnalyticsReport>>("/api/admin/discounts/analytics", {
    params: { days },
  });
  return unwrap(res.data);
};
