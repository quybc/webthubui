"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuthRole, getAuthToken } from "@/lib/auth";

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    const role = getAuthRole();
    if (!token || role !== "admin") {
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
