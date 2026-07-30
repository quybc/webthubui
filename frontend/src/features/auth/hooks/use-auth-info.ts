"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getAuthPermissions,
  getAuthRole,
  getIsSuperAdmin,
  getWholesaleApproved,
  setAuthSession,
} from "@/lib/auth";
import { getProfile } from "@/features/user/api/user.api";
import { UserProfile } from "@/features/user/types/user.types";

export const useAuthInfo = () => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const token = typeof window !== "undefined" ? localStorage.getItem("shopthubui_token") : null;

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["profile"],
    queryFn: getProfile,
    enabled: typeof window !== "undefined" && !!token,
    staleTime: 5 * 60 * 1000,
  });

  // Keep local storage session in sync with the fetched profile
  useEffect(() => {
    if (profile && typeof window !== "undefined") {
      const activeToken = localStorage.getItem("shopthubui_token") || "";
      if (activeToken) {
        setAuthSession(
          activeToken,
          profile.role,
          profile.wholesale_approved,
          profile.permissions || [],
          Boolean(profile.is_super_admin),
        );
      }
    }
  }, [profile]);

  const role = profile?.role || (typeof window !== "undefined" ? getAuthRole() : "");
  const permissions =
    profile?.permissions || (typeof window !== "undefined" ? getAuthPermissions() : []);
  const isSuperAdmin =
    profile?.is_super_admin ?? (typeof window !== "undefined" ? getIsSuperAdmin() : false);
  const wholesaleApproved = profile !== undefined 
    ? profile.wholesale_approved 
    : (typeof window !== "undefined" ? getWholesaleApproved() : false);

  return { role, permissions, isSuperAdmin, wholesaleApproved, isMounted };
};
