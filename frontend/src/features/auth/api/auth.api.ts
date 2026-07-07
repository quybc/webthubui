import axios from "axios";
import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";

type LoginPayload = {
  phone: string;
  password: string;
};

type LoginData = {
  token: string;
  user: {
    id: number;
    role: string;
    email?: string;
    phone?: string;
    full_name: string;
    wholesale_approved?: boolean;
  };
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

export const loginWithPassword = async (payload: LoginPayload) => {
  try {
    const res = await api.post<ApiResponse<LoginData>>("/api/auth/login", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data?.message) {
      throw new Error(error.response.data.message);
    }
    throw error;
  }
};

export const registerCustomer = async (payload: RegisterPayload) => {
  try {
    const res = await api.post<ApiResponse<RegisterData>>("/api/auth/register", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data?.message) {
      throw new Error(error.response.data.message);
    }
    throw error;
  }
};

export type ResetPasswordPayload = {
  phone: string;
  otp_code: string;
  new_password: string;
};

export const forgotPassword = async (phone: string) => {
  try {
    const res = await api.post<ApiResponse<any>>("/api/auth/forgot-password", { phone });
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data?.message) {
      throw new Error(error.response.data.message);
    }
    throw error;
  }
};

export const verifyResetOtp = async (payload: { phone: string; otp_code: string }) => {
  try {
    const res = await api.post<ApiResponse<any>>("/api/auth/verify-reset-otp", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data?.message) {
      throw new Error(error.response.data.message);
    }
    throw error;
  }
};

export const resetPassword = async (payload: ResetPasswordPayload) => {
  try {
    const res = await api.post<ApiResponse<any>>("/api/auth/reset-password", payload);
    if (!res.data.success) throw new Error(res.data.message);
    return res.data.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data?.message) {
      throw new Error(error.response.data.message);
    }
    throw error;
  }
};
