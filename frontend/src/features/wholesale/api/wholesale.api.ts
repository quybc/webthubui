import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";

export const sendWholesaleOtp = async (email: string) => {
  const res = await api.post<ApiResponse<{ success: boolean; message: string }>>(
    "/api/wholesale/send-otp",
    { email }
  );
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};

export const registerWholesaleExtended = async (formData: FormData) => {
  const res = await api.post<ApiResponse<any>>(
    "/api/wholesale/register",
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
    }
  );
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};

export const getWholesaleStatus = async (email: string) => {
  const res = await api.get<ApiResponse<{
    status: "pending" | "approved" | "rejected" | "info_requested" | "none";
    note?: string | null;
    company_name?: string;
    created_at?: string;
    rep_name?: string;
    store_name?: string;
  }>>(
    "/api/wholesale/status",
    { params: { email } }
  );
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};

export const upgradeWholesale = async (payload: {
  store_name: string;
  business_type?: string;
  rep_name: string;
  rep_phone: string;
  rep_email: string;
  province?: string;
  district?: string;
  ward?: string;
  detailed_address?: string;
  tax_code?: string;
  website?: string;
  facebook_page?: string;
  business_category?: string;
  years_in_business?: number;
  monthly_revenue?: number;
  otp_code: string;
}) => {
  try {
    const res = await api.post<ApiResponse<any>>(
      "/api/wholesale/upgrade",
      payload
    );
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || error.message);
  }
};

export const verifyWholesaleOtp = async (payload: { email: string; otp_code: string }) => {
  try {
    const res = await api.post<ApiResponse<any>>(
      "/api/wholesale/verify-otp",
      payload
    );
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || error.message);
  }
};
