import { api } from "@/lib/axios";
import { UserAddress } from "../types/address.types";

export const getAddresses = async (): Promise<UserAddress[]> => {
  const res = await api.get("/api/addresses");
  return res.data.data;
};

export const createAddress = async (
  data: Omit<UserAddress, "id" | "user_id" | "created_at" | "updated_at">
): Promise<UserAddress> => {
  const res = await api.post("/api/addresses", data);
  return res.data.data;
};

export const updateAddress = async (
  id: number,
  data: Partial<Omit<UserAddress, "id" | "user_id">>
): Promise<UserAddress> => {
  const res = await api.put(`/api/addresses/${id}`, data);
  return res.data.data;
};

export const deleteAddress = async (id: number): Promise<{ success: boolean }> => {
  const res = await api.delete(`/api/addresses/${id}`);
  return res.data.data;
};

export const setDefaultAddress = async (id: number): Promise<UserAddress[]> => {
  const res = await api.put(`/api/addresses/${id}/default`);
  return res.data.data;
};
