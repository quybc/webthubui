"use client";

import { useState } from "react";
import { useOrders } from "../hooks/use-orders";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE = 4;
const formatOrderCode = (id: number | string) => `DH${String(id || "").padStart(6, "0")}`;

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  pending: { label: "Chờ xác nhận", className: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  confirmed: { label: "Đã xác nhận", className: "bg-blue-50 text-blue-700 border-blue-200" },
  processing: { label: "Đang xử lý", className: "bg-blue-50 text-blue-700 border-blue-200" },
  shipping: { label: "Đang giao hàng", className: "bg-purple-50 text-purple-700 border-purple-200" },
  completed: { label: "Hoàn thành", className: "bg-green-50 text-green-700 border-green-200" },
  cancelled: { label: "Đã hủy", className: "bg-red-50 text-red-700 border-red-200" },
};

interface OrderListTabProps {
  onViewDetail: (orderId: number) => void;
}

export default function OrderListTab({ onViewDetail }: OrderListTabProps) {
  const { data: orders, isLoading } = useOrders();
  const [page, setPage] = useState(1);

  if (isLoading) {
    return (
      <div className="flex h-[240px] items-center justify-center gap-3 rounded-2xl border border-border bg-white">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm font-medium text-neutral-500">Đang tải danh sách đơn hàng...</p>
      </div>
    );
  }

  if (!orders || orders.length === 0) {
    return (
      <div className="flex h-[240px] flex-col items-center justify-center rounded-2xl border border-border bg-white">
        <p className="text-neutral-500">Bạn chưa có đơn hàng nào.</p>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(orders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageOrders = orders.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4">
        <h2 className="text-lg font-bold text-foreground sm:text-xl">Đơn hàng của tôi</h2>
        <span className="text-xs font-medium text-neutral-500">{orders.length} đơn</span>
      </div>

      {/* Mobile: dạng thẻ gọn, bấm thẳng vào đơn để mở chi tiết (không có nút Xem chi tiết) */}
      <div className="space-y-2.5 md:hidden">
        {pageOrders.map((order) => {
          const status = STATUS_MAP[order.status] || { label: order.status, className: "bg-gray-50 text-gray-700 border-gray-200" };
          return (
            <button
              key={order.id}
              type="button"
              onClick={() => onViewDetail(order.id)}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-neutral-50/50 p-3.5 text-left transition active:scale-[0.99] hover:border-primary/40"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-foreground">{formatOrderCode(order.id)}</span>
                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.className}`}>
                    {status.label}
                  </span>
                </div>
                <p className="text-xs text-neutral-500">
                  {format(new Date(order.createdAt), "dd/MM/yyyy HH:mm", { locale: vi })}
                </p>
                <p className="text-base font-extrabold text-primary">
                  {Number(order.total_amount).toLocaleString("vi-VN")}đ
                </p>
              </div>
              <ChevronRight size={20} className="shrink-0 text-neutral-400" />
            </button>
          );
        })}
      </div>

      {/* Desktop: bảng đầy đủ */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs font-semibold uppercase text-neutral-500">
              <th className="px-4 py-3">Mã ĐH</th>
              <th className="px-4 py-3">Ngày đặt</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Tổng tiền</th>
              <th className="px-4 py-3 text-right" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pageOrders.map((order) => {
              const status = STATUS_MAP[order.status] || { label: order.status, className: "bg-gray-50 text-gray-700 border-gray-200" };
              return (
                <tr
                  key={order.id}
                  onClick={() => onViewDetail(order.id)}
                  className="cursor-pointer transition-colors hover:bg-neutral-50"
                >
                  <td className="px-4 py-4 font-semibold text-foreground">{formatOrderCode(order.id)}</td>
                  <td className="px-4 py-4 text-neutral-600">
                    {format(new Date(order.createdAt), "dd/MM/yyyy HH:mm", { locale: vi })}
                  </td>
                  <td className="px-4 py-4">
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${status.className}`}>
                      {status.label}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-semibold text-primary">
                    {Number(order.total_amount).toLocaleString("vi-VN")}đ
                  </td>
                  <td className="px-4 py-4 text-right text-neutral-400">
                    <ChevronRight size={18} className="ml-auto" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
          <span className="text-neutral-500">
            Trang <strong className="text-foreground">{safePage}</strong> / {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
            >
              <ChevronLeft size={14} />
              Trước
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
            >
              Sau
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
