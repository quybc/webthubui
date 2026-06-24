"use client";

import { useOrderDetail } from "../hooks/use-order-detail";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { ArrowLeft } from "lucide-react";

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  pending: { label: "Chờ xác nhận", className: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  processing: { label: "Đang xử lý", className: "bg-blue-50 text-blue-700 border-blue-200" },
  shipping: { label: "Đang giao hàng", className: "bg-purple-50 text-purple-700 border-purple-200" },
  completed: { label: "Hoàn thành", className: "bg-green-50 text-green-700 border-green-200" },
  cancelled: { label: "Đã hủy", className: "bg-red-50 text-red-700 border-red-200" },
};

interface OrderDetailViewProps {
  orderId: number;
  onBack: () => void;
}

export default function OrderDetailView({ orderId, onBack }: OrderDetailViewProps) {
  const { data: order, isLoading } = useOrderDetail(orderId);

  if (isLoading) {
    return (
      <div className="flex h-[300px] items-center justify-center gap-3 bg-white rounded-2xl border border-border">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm font-medium text-neutral-500">Đang tải chi tiết đơn hàng...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex h-[300px] flex-col items-center justify-center bg-white rounded-2xl border border-border">
        <p className="text-neutral-500">Không tìm thấy đơn hàng.</p>
        <button onClick={onBack} className="mt-4 text-sm font-medium text-primary hover:underline">
          Quay lại
        </button>
      </div>
    );
  }

  const status = STATUS_MAP[order.status] || { label: order.status, className: "bg-gray-50 text-gray-700" };

  return (
    <div className="rounded-2xl border border-border bg-white p-5 shadow-sm space-y-6">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <button onClick={onBack} className="flex h-8 w-8 items-center justify-center rounded-full border border-border hover:bg-neutral-50" aria-label="Quay lại">
          <ArrowLeft size={16} />
        </button>
        <div>
          <h2 className="text-xl font-bold text-foreground">Chi tiết Đơn hàng #{order.id}</h2>
          <p className="text-xs text-neutral-500">
            Ngày đặt: {format(new Date(order.createdAt), "dd/MM/yyyy HH:mm", { locale: vi })}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1 rounded-xl border border-border p-4">
          <p className="text-xs font-semibold uppercase text-neutral-500 tracking-wide">Trạng thái</p>
          <div>
            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${status.className}`}>
              {status.label}
            </span>
          </div>
        </div>
        <div className="space-y-1 rounded-xl border border-border p-4">
          <p className="text-xs font-semibold uppercase text-neutral-500 tracking-wide">Địa chỉ nhận hàng</p>
          <p className="font-medium text-neutral-800 text-sm">{order.shipping_address || "Chưa cập nhật"}</p>
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold text-neutral-700">Sản phẩm đã mua</p>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 border-b border-border">
              <tr className="text-xs font-semibold uppercase text-neutral-500">
                <th className="px-4 py-3">Sản phẩm</th>
                <th className="px-4 py-3 text-center">SL</th>
                <th className="px-4 py-3 text-right">Đơn giá</th>
                <th className="px-4 py-3 text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {order.OrderItems?.map((item) => (
                <tr key={item.id} className="text-sm">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {item.Product?.name || `Sản phẩm #${item.product_id}`}
                  </td>
                  <td className="px-4 py-3 text-center text-neutral-600">{item.quantity}</td>
                  <td className="px-4 py-3 text-right text-neutral-600">
                    {Number(item.price_unit).toLocaleString("vi-VN")}đ
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-foreground">
                    {Number(item.subtotal).toLocaleString("vi-VN")}đ
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col items-end gap-1 border-t border-border pt-4">
        <p className="text-xs text-neutral-500">Tổng thanh toán</p>
        <p className="text-xl font-bold text-primary">
          {Number(order.total_amount).toLocaleString("vi-VN")}đ
        </p>
      </div>
    </div>
  );
}
