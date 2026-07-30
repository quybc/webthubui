"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { messageFilterSchema, type MessageFilterValues } from "../schemas/zns.schemas";
import type { ZnsMessage } from "../types/zns.types";
import { sanitizeZnsVariables } from "../api/zns.api";
import { useZnsMessages } from "../hooks/use-zns";
import { ZnsEmptyState, ZnsErrorState, ZnsPageHeader, ZnsSkeleton, ZnsStatusBadge, ZnsTableShell } from "./zns-ui";

export function ZnsMessagesPage() {
  const searchParams = useSearchParams();
  const initialTemplateId = searchParams.get("templateId") || "";
  const [filters, setFilters] = useState<MessageFilterValues>({ templateId: initialTemplateId });
  const [selected, setSelected] = useState<ZnsMessage | null>(null);
  const messages = useZnsMessages(filters);
  const { register, handleSubmit, reset } = useForm<MessageFilterValues>({
    resolver: zodResolver(messageFilterSchema),
    defaultValues: filters,
  });
  const safeVariables = useMemo(() => sanitizeZnsVariables(selected?.variables || {}), [selected]);

  return (
    <div className="space-y-5">
      <ZnsPageHeader title="Lịch sử gửi tin ZNS" />
      <form
        className="grid gap-3 rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-4 shadow-sm md:grid-cols-3 xl:grid-cols-6"
        onSubmit={handleSubmit((values) => setFilters(values))}
      >
        <input {...register("phone")} placeholder="Số điện thoại" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white" />
        <input {...register("templateId")} placeholder="Template ID" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white" />
        <select {...register("status")} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white">
          <option value="">Tất cả trạng thái</option>
          <option value="success">Thành công</option>
          <option value="failed">Thất bại</option>
          <option value="processing">Đang xử lý</option>
          <option value="queued">Đang chờ</option>
        </select>
        <input {...register("campaign")} placeholder="Chiến dịch/Event" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white" />
        <input type="date" {...register("dateFrom")} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white" />
        <div className="flex gap-2">
          <input type="date" {...register("dateTo")} className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white" />
          <button className="rounded-lg bg-[#1f6a52] p-2 text-white hover:bg-[#16513e]" title="Lọc">
            <Search className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => { reset({}); setFilters({}); }} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Xóa lọc">
            <X className="h-4 w-4" />
          </button>
        </div>
      </form>

      {messages.isLoading ? <ZnsSkeleton rows={6} /> : null}
      {messages.isError ? <ZnsErrorState message="Không tải được lịch sử gửi tin." onRetry={() => messages.refetch()} /> : null}
      {messages.data ? (
        messages.data.length === 0 ? <ZnsEmptyState title="Không có tin nhắn phù hợp bộ lọc" /> : (
          <ZnsTableShell>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="bg-slate-50 dark:bg-[#1a382e]/50 text-left text-xs font-bold uppercase text-slate-500 dark:text-emerald-400">
                  <tr>
                    <th className="px-4 py-3">Thời gian</th>
                    <th className="px-4 py-3">Số điện thoại</th>
                    <th className="px-4 py-3">Loại tin</th>
                    <th className="px-4 py-3">Template</th>
                    <th className="px-4 py-3">Nguồn</th>
                    <th className="px-4 py-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {messages.data.map((item) => (
                    <tr key={item.id} onClick={() => setSelected(item)} className="cursor-pointer hover:bg-slate-50/50 dark:hover:bg-[#1f3f38]/30">
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{new Date(item.time).toLocaleString("vi-VN")}</td>
                      <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">{item.phoneMasked}</td>
                      <td className="px-4 py-3"><ZnsStatusBadge status={item.type} /></td>
                      <td className="px-4 py-3 text-slate-800 dark:text-slate-200">{item.templateName} <span className="text-xs text-slate-400">#{item.templateId}</span></td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.source}</td>
                      <td className="px-4 py-3"><ZnsStatusBadge status={item.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ZnsTableShell>
        )
      ) : null}

      {selected ? (
        <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-xl overflow-y-auto border-l border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-base font-bold text-slate-900 dark:text-white">Chi tiết tin gửi</div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{selected.requestId}</div>
            </div>
            <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-5 grid gap-3 text-sm">
            <Detail label="Request ID" value={selected.requestId} />
            <Detail label="Message ID" value={selected.messageId || "-"} />
            <Detail label="Template" value={`${selected.templateName} #${selected.templateId}`} />
            <Detail label="Mã lỗi" value={selected.errorCode || "-"} />
            <Detail label="Số lần thử lại" value={String(selected.retryCount)} />
          </div>
          <div className="mt-5">
            <div className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-200">Biến đã gửi</div>
            <pre className="overflow-auto rounded-lg bg-slate-50 dark:bg-slate-900 p-3 text-xs text-slate-700 dark:text-slate-300">{JSON.stringify(safeVariables, null, 2)}</pre>
          </div>
          <div className="mt-5">
            <div className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-200">Timeline tiến trình</div>
            <div className="space-y-3">
              {selected.timeline.map((item, index) => (
                <div key={`${item.time}-${index}`} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-200">{item.title}</div>
                    <ZnsStatusBadge status={item.status} />
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{new Date(item.time).toLocaleString("vi-VN")}</div>
                  {item.detail ? <div className="mt-1 text-xs text-rose-600 dark:text-rose-400">{item.detail}</div> : null}
                </div>
              ))}
            </div>
          </div>
        </aside>
      ) : null}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-slate-50/50 dark:bg-slate-900/50">
      <div className="text-xs font-bold uppercase text-slate-500 dark:text-emerald-400">{label}</div>
      <div className="mt-1 break-all font-semibold text-slate-800 dark:text-slate-200">{value}</div>
    </div>
  );
}
