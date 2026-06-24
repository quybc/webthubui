import { api } from "@/lib/axios";
import { UserProfile } from "../types/user.types";

export const getProfile = async (): Promise<UserProfile> => {
  const res = await api.get("/api/users/me");
  return res.data.data;
};

export const updateProfile = async (data: Partial<UserProfile>): Promise<UserProfile> => {
  const res = await api.put("/api/users/me", data);
  return res.data.data;
};
