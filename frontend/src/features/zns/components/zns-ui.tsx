"use client";

import { AlertCircle, Inbox, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  ZnsAutomationStatus,
  ZnsCampaignStatus,
  ZnsMessageStatus,
  ZnsTemplateStatus,
} from "../types/zns.types";

type Status = ZnsMessageStatus | ZnsTemplateStatus | ZnsAutomationStatus | ZnsCampaignStatus | string;

const statusLabel: Record<string, string> = {
  success: "Thành công",
  failed: "Thất bại",
  processing: "Đang xử lý",
  queued: "Đang chờ",
  cancelled: "Đã hủy",
  approved: "Đã duyệt",
  pending: "Đang duyệt",
  rejected: "Bị từ chối",
  locked: "Bị khóa",
  active: "Đang bật",
  paused: "Tạm dừng",
  draft: "Bản nháp",
  error: "Lỗi",
  pending_approval: "Chờ duyệt",
  scheduled: "Đã lên lịch",
  sending: "Đang gửi",
  completed: "Hoàn thành",
};

const statusClass = (status: Status) => {
  if (["success", "approved", "active", "completed"].includes(status)) return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800";
  if (["failed", "rejected", "error", "cancelled"].includes(status)) return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800";
  if (["processing", "queued", "pending", "pending_approval", "scheduled", "sending"].includes(status)) return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800";
  if (["paused", "locked", "draft"].includes(status)) return "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  return "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
};

export function ZnsStatusBadge({ status }: { status: Status }) {
  return (
    <span className={cn("inline-flex rounded-full border px-2 py-1 text-[11px] font-bold", statusClass(status))}>
      {statusLabel[status] || status}
    </span>
  );
}

export function ZnsMetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-4 shadow-sm">
      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-emerald-400">{label}</div>
      <div className="mt-2 text-2xl font-bold text-[#1f3f38] dark:text-emerald-100">{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div> : null}
    </div>
  );
}

export function ZnsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
      ))}
    </div>
  );
}

export function ZnsEmptyState({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#162a24] px-4 py-10 text-center">
      <Inbox className="h-8 w-8 text-slate-300 dark:text-slate-600" />
      <div className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-300">{title}</div>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ZnsErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-rose-700 dark:text-rose-300">
      <div className="flex items-center gap-2 text-sm font-bold">
        <AlertCircle className="h-4 w-4" />
        {message}
      </div>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="mt-3 rounded-lg bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
          Thử lại
        </button>
      ) : null}
    </div>
  );
}

export function ZnsConfirmModal({
  open,
  title,
  description,
  confirmText = "Xác nhận",
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmText?: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-base font-bold text-slate-900 dark:text-white">{title}</div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{description}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            Đóng
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-bold text-white hover:bg-[#16513e] disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ZnsTableShell({ children }: { children: React.ReactNode }) {
  return <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] shadow-sm">{children}</div>;
}

export function ZnsPageHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 dark:border-[#2b4c43] pb-4 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-xl font-bold text-[#1f3f38] dark:text-emerald-100">{title}</h1>
      {action}
    </div>
  );
}
