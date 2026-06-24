"use client";

import { useOrders } from "../hooks/use-orders";
import { format } from "date-fns";
import { vi } from "date-fns/locale";

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  pending: { label: "Chờ xác nhận", className: "bg-yellow-50 text-yellow-700 border-yellow-200" },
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

  if (isLoading) {
    return (
      <div className="flex h-[300px] items-center justify-center gap-3 bg-white rounded-2xl border border-border">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm font-medium text-neutral-500">Đang tải danh sách đơn hàng...</p>
      </div>
    );
  }

  if (!orders || orders.length === 0) {
    return (
      <div className="flex h-[300px] flex-col items-center justify-center bg-white rounded-2xl border border-border">
        <p className="text-neutral-500">Bạn chưa có đơn hàng nào.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-xl font-bold text-foreground">Đơn hàng của tôi</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs font-semibold uppercase text-neutral-500">
              <th className="px-4 py-3">Mã ĐH</th>
              <th className="px-4 py-3">Ngày đặt</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Tổng tiền</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {orders.map((order) => {
              const status = STATUS_MAP[order.status] || { label: order.status, className: "bg-gray-50 text-gray-700" };
              return (
                <tr key={order.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-4 py-4 font-semibold text-foreground">#{order.id}</td>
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
                  <td className="px-4 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => onViewDetail(order.id)}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      Xem chi tiết
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
