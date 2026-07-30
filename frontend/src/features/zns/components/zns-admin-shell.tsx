"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Bot, FileText, History, Megaphone, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { ZnsToastProvider } from "./zns-toast";
import AdminSidebar from "@/features/admin/components/admin-sidebar";

const navItems = [
  { href: "/admin/zns", label: "Tổng quan", icon: BarChart3 },
  { href: "/admin/zns/automations", label: "Tự động", icon: Bot },
  { href: "/admin/zns/templates", label: "Mẫu Template", icon: FileText },
  { href: "/admin/zns/messages", label: "Lịch sử gửi", icon: History },
  { href: "/admin/zns/campaigns", label: "Chiến dịch", icon: Megaphone },
  { href: "/admin/zns/settings", label: "Cấu hình", icon: Settings },
];

export function ZnsAdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <ZnsToastProvider>
      <div className="min-h-screen bg-[#f4f7f6] dark:bg-[#0c1613] p-3 text-slate-800 dark:text-slate-100">
        <div className="flex gap-4">
          {/* Admin Navigation Sidebar on Left */}
          <AdminSidebar activeId="zalo" />

          {/* ZNS Main Area */}
          <main className="flex-1 min-w-0 space-y-4">
            {/* Header and Sub Navigation */}
            <div className="rounded-2xl border border-[#dbe7e4] dark:border-[#2b4c43] bg-white dark:bg-[#11221e] p-4 shadow-sm">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#1f6a52] dark:text-emerald-400">
                      ADMIN / KẾT NỐI & TÍCH HỢP
                    </div>
                    <h1 className="text-2xl font-bold text-[#1f3f38] dark:text-emerald-100">
                      Zalo ZNS & Tin nhắn
                    </h1>
                  </div>
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#5f766f] hover:text-[#1f6a52] dark:text-slate-400 dark:hover:text-emerald-400"
                  >
                    ← Quay lại Admin
                  </Link>
                </div>
                <nav className="flex gap-2 overflow-x-auto border-t border-slate-100 dark:border-[#1a382e] pt-3">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all",
                          active
                            ? "border-[#1f6a52] bg-[#1f6a52] text-white shadow-sm"
                            : "border-slate-200 bg-slate-50/50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-[#1f6a52]",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* Page Content */}
            <div className="rounded-2xl border border-[#dbe7e4] dark:border-[#2b4c43] bg-white dark:bg-[#11221e] p-5 shadow-sm">
              {children}
            </div>
          </main>
        </div>
      </div>
    </ZnsToastProvider>
  );
}
