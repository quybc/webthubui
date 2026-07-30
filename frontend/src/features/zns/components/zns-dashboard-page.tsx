"use client";

import { RefreshCw } from "lucide-react";
import { useZnsDashboard } from "../hooks/use-zns";
import { ZnsEmptyState, ZnsErrorState, ZnsMetricCard, ZnsPageHeader, ZnsSkeleton, ZnsStatusBadge, ZnsTableShell } from "./zns-ui";

const formatMoney = (value: number) => value.toLocaleString("vi-VN") + "đ";

export function ZnsDashboardPage() {
  const dashboard = useZnsDashboard();
  const data = dashboard.data;
  const maxDaily = Math.max(...(data?.daily.map((item) => item.total) || [1]), 1);

  return (
    <div className="space-y-5">
      <ZnsPageHeader
        title="Tổng quan ZNS"
        action={
          <button
            type="button"
            onClick={() => dashboard.refetch()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-bold text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-4 w-4" />
            Tải lại
          </button>
        }
      />

      {dashboard.isLoading ? <ZnsSkeleton rows={5} /> : null}
      {dashboard.isError ? <ZnsErrorState message="Không tải được thống kê ZNS." onRetry={() => dashboard.refetch()} /> : null}

      {data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <ZnsMetricCard label="Tổng tin" value={data.totalSent.toLocaleString("vi-VN")} />
            <ZnsMetricCard label="Thành công" value={data.success.toLocaleString("vi-VN")} />
            <ZnsMetricCard label="Thất bại" value={data.failed.toLocaleString("vi-VN")} />
            <ZnsMetricCard label="Đang xử lý" value={data.processing.toLocaleString("vi-VN")} />
            <ZnsMetricCard label="Tỷ lệ thành công" value={`${data.successRate}%`} />
            <ZnsMetricCard label="Tổng chi phí" value={formatMoney(data.totalCost)} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-sm">
              <div className="mb-4 text-sm font-bold text-slate-800 dark:text-slate-100">Số tin gửi theo ngày</div>
              <div className="flex h-64 items-end gap-2 overflow-x-auto">
                {data.daily.map((item) => (
                  <div key={item.date} className="flex min-w-14 flex-1 flex-col items-center gap-2">
                    <div className="flex h-48 w-full items-end rounded bg-slate-50 dark:bg-slate-800 px-1">
                      <div
                        className="w-full rounded-t bg-[#1f6a52]"
                        style={{ height: `${Math.max(8, (item.total / maxDaily) * 100)}%` }}
                        title={`${item.total} tin`}
                      />
                    </div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{item.date}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-sm">
              <div className="mb-4 text-sm font-bold text-slate-800 dark:text-slate-100">Thống kê theo loại tin</div>
              <div className="space-y-3">
                {data.byType.map((item) => (
                  <div key={item.type} className="rounded-lg border border-slate-100 dark:border-slate-800 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-bold text-slate-800 dark:text-slate-200">{item.label}</div>
                      <div className="text-xs font-bold text-[#1f6a52] dark:text-emerald-400">{formatMoney(item.cost)}</div>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-2 rounded-full bg-[#1f6a52]" style={{ width: `${item.sent ? (item.success / item.sent) * 100 : 0}%` }} />
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>{item.sent} đã gửi</span>
                      <span className="text-rose-600 dark:text-rose-400">{item.failed} lỗi</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section>
            <div className="mb-3 text-sm font-bold text-slate-800 dark:text-slate-100">Lỗi gần nhất</div>
            {data.recentErrors.length === 0 ? (
              <ZnsEmptyState title="Chưa có lỗi gửi ZNS gần đây" />
            ) : (
              <ZnsTableShell>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="bg-slate-50 dark:bg-[#1a382e]/50 text-left text-xs font-bold uppercase text-slate-500 dark:text-emerald-400">
                      <tr>
                        <th className="px-4 py-3">Thời gian</th>
                        <th className="px-4 py-3">Số điện thoại</th>
                        <th className="px-4 py-3">Loại</th>
                        <th className="px-4 py-3">Template</th>
                        <th className="px-4 py-3">Mã lỗi</th>
                        <th className="px-4 py-3">Mô tả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.recentErrors.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-[#1f3f38]/30">
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{new Date(item.time).toLocaleString("vi-VN")}</td>
                          <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">{item.phoneMasked}</td>
                          <td className="px-4 py-3"><ZnsStatusBadge status={item.type} /></td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{item.templateId}</td>
                          <td className="px-4 py-3 font-bold text-rose-600 dark:text-rose-400">{item.errorCode}</td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.errorMessage}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ZnsTableShell>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
