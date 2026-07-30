"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuthPermissions, getAuthToken, getIsSuperAdmin } from "@/lib/auth";
import { ADMIN_PERMISSIONS } from "../admin-permissions";

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    const permissions = getAuthPermissions();
    const isSuperAdmin = getIsSuperAdmin();
    if (!token || (!isSuperAdmin && !permissions.includes(ADMIN_PERMISSIONS.ADMIN_ACCESS))) {
      router.replace("/login");
      return;
    }
    setReady(true);
  }, [router]);

  if (!ready) {
    return (
      <div className="rounded-2xl border border-border bg-white p-6 text-sm text-neutral-600">
        Đang xác thực quyền admin...
      </div>
    );
  }

  return <>{children}</>;
}
