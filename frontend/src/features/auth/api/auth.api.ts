import axios from "axios";
import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";

export class ApiClientError extends Error {
  code?: string;
  details?: Record<string, unknown>;

  constructor(message: string, options?: { code?: string; details?: Record<string, unknown> }) {
    super(message);
    this.name = "ApiClientError";
    this.code = options?.code;
    this.details = options?.details;
  }
}

const toApiClientError = (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.data) {
    const payload = error.response.data as { message?: string; code?: string; details?: Record<string, unknown> };
    return new ApiClientError(payload.message || "Yeu cau that bai", {
      code: payload.code,
      details: payload.details,
    });
  }
  if (error instanceof Error) return error;
  return new Error("Yeu cau that bai");
};

type LoginPayload = {
  phone: string;
  password: string;
  trusted_device_token?: string;
};

export type LoginUser = {
  id: number;
  role: string;
  permissions?: string[];
  is_super_admin?: boolean;
  email?: string;
  phone?: string;
  full_name: string;
  wholesale_approved?: boolean;
};

type LoginData = {
  token: string;
  user: LoginUser;
  trusted_device_token?: string;
};

type LoginResponseData = {
  token?: string;
  user?: LoginUser;
  otp_required?: boolean;
  challenge_token?: string;
  phone_masked?: string;
  trust_days?: number;
  retry_after_seconds?: number;
  expires_in_seconds?: number;
  trusted_device_token?: string;
};

export type RegisterPayload = {
  full_name: string;
  phone: string;
  email?: string;
  password: string;
  customer_type: "retail" | "wholesale";
  company_name?: string;
  tax_code?: string;
  otp_code?: string;
};

type RegisterData = {
  id?: number;
  full_name?: string;
  email?: string;
  role?: string;
  user?: {
    id: number;
    full_name: string;
    email: string;
    role: string;
  };
  application?: {
    id: number;
    status: string;
    company_name: string;
    tax_code?: string | null;
  };
};

type ActivationOtpData = {
  success?: boolean;
  customer?: {
    id: number;
    full_name: string;
    phone: string;
    order_count: number;
    purchased_amount: number;
  };
};

type ForgotPasswordData = {
  success?: boolean;
  message?: string;
  delivery_status?: string;
  expires_in_seconds?: number;
  retry_after_seconds?: number;
};

type VerifyResetOtpData = {
  success?: boolean;
  message?: string;
};

type ResetPasswordData = {
  success?: boolean;
  message?: string;
  token?: string;
  user?: LoginUser;
};

export const loginWithPassword = async (payload: LoginPayload) => {
  try {
    const res = await api.post<ApiResponse<LoginResponseData>>("/api/auth/login", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const verifyAdminLoginOtp = async (payload: { challenge_token: string; otp_code: string }) => {
  try {
    const res = await api.post<ApiResponse<LoginResponseData>>("/api/auth/login/verify-admin-otp", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const resendAdminLoginOtp = async (challenge_token: string) => {
  try {
    const res = await api.post<ApiResponse<{ success: boolean; phone_masked: string; retry_after_seconds: number }>>(
      "/api/auth/login/resend-admin-otp",
      { challenge_token }
    );
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const requestAccountActivationOtp = async (phone: string) => {
  try {
    const res = await api.post<ApiResponse<ActivationOtpData>>("/api/auth/activate/request-otp", { phone });
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const activateAccount = async (payload: { phone: string; otp_code: string; password: string }) => {
  try {
    const res = await api.post<ApiResponse<LoginData>>("/api/auth/activate/complete", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const sendRegisterOtp = async (phone: string) => {
  try {
    const res = await api.post<ApiResponse<ForgotPasswordData>>("/api/auth/register/send-otp", { phone });
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const verifyRegisterOtp = async (payload: { phone: string; otp_code: string }) => {
  try {
    const res = await api.post<ApiResponse<VerifyResetOtpData>>("/api/auth/register/verify-otp", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const registerCustomer = async (payload: RegisterPayload) => {
  try {
    const res = await api.post<ApiResponse<RegisterData>>("/api/auth/register", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export type ResetPasswordPayload = {
  phone: string;
  otp_code: string;
  new_password: string;
};

export const forgotPassword = async (phone: string) => {
  try {
    const res = await api.post<ApiResponse<ForgotPasswordData>>("/api/auth/forgot-password", { phone });
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const verifyResetOtp = async (payload: { phone: string; otp_code: string }) => {
  try {
    const res = await api.post<ApiResponse<VerifyResetOtpData>>("/api/auth/verify-reset-otp", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};

export const resetPassword = async (payload: ResetPasswordPayload) => {
  try {
    const res = await api.post<ApiResponse<ResetPasswordData>>("/api/auth/reset-password", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    throw toApiClientError(error);
  }
};
