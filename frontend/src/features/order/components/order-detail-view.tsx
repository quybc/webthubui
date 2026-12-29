"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useOrderDetail } from "../hooks/use-order-detail";
import { api } from "@/lib/axios";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { ArrowLeft, Info, X } from "lucide-react";

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  pending: { label: "Chờ xác nhận", className: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  confirmed: { label: "Đã xác nhận", className: "bg-blue-50 text-blue-700 border-blue-200" },
  processing: { label: "Đang xử lý", className: "bg-blue-50 text-blue-700 border-blue-200" },
  shipping: { label: "Đang giao hàng", className: "bg-purple-50 text-purple-700 border-purple-200" },
  completed: { label: "Hoàn thành", className: "bg-green-50 text-green-700 border-green-200" },
  cancelled: { label: "Đã hủy", className: "bg-red-50 text-red-700 border-red-200" },
};

const CANCEL_REASONS = [
  "Đổi ý không mua nữa",
  "Muốn đổi địa chỉ nhận hàng",
  "Muốn đổi sản phẩm / số lượng",
  "Đặt nhầm / trùng đơn",
  "Khác",
];

interface OrderDetailViewProps {
  orderId: number;
  onBack: () => void;
}

export default function OrderDetailView({ orderId, onBack }: OrderDetailViewProps) {
  const queryClient = useQueryClient();
  const { data: order, isLoading } = useOrderDetail(orderId);
  const [cancelError, setCancelError] = useState("");
  const [showCancelSheet, setShowCancelSheet] = useState(false);
  const [selectedReason, setSelectedReason] = useState("");
  const [otherReason, setOtherReason] = useState("");

  const finalCancelReason = selectedReason === "Khác" ? otherReason.trim() : selectedReason.trim();

  const cancelMutation = useMutation({
    mutationFn: async (reason: string) => {
      const res = await api.post(`/api/orders/${orderId}/cancel`, { reason });
      return res.data;
    },
    onSuccess: async () => {
      setCancelError("");
      setShowCancelSheet(false);
      setSelectedReason("");
      setOtherReason("");
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      await queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : "Không thể hủy đơn hàng.");
      setCancelError(msg);
    },
  });

  const handleCancel = () => {
    setCancelError("");
    setSelectedReason("");
    setOtherReason("");
    setShowCancelSheet(true);
  };

  const status = order
    ? STATUS_MAP[order.status] || { label: order.status, className: "bg-gray-50 text-gray-700 border-gray-200" }
    : null;

  const canCancel = order?.status === "pending";
  const alreadyConfirmed =
    order?.status === "confirmed" || order?.status === "processing" || order?.status === "shipping" || order?.status === "completed";

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-white p-4 shadow-sm sm:space-y-5 sm:p-5">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border hover:bg-neutral-50"
            aria-label="Quay lại"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-base font-bold text-foreground sm:text-xl">Chi tiết đơn #{orderId}</h2>
            {order && (
              <p className="text-xs text-neutral-500">
                {format(new Date(order.createdAt), "dd/MM/yyyy HH:mm", { locale: vi })}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-neutral-500 hover:bg-neutral-50 sm:hidden"
          aria-label="Đóng"
        >
          <X size={16} />
        </button>
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center gap-2 text-sm text-neutral-500">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          Đang tải chi tiết...
        </div>
      ) : !order ? (
        <div className="py-10 text-center text-sm text-neutral-500">Không tìm thấy đơn hàng.</div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 rounded-xl border border-border p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">Trạng thái</p>
              {status && (
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
                  {status.label}
                </span>
              )}
            </div>
            <div className="space-y-1 rounded-xl border border-border p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">Địa chỉ nhận hàng</p>
              <p className="text-xs font-medium leading-relaxed text-neutral-800 sm:text-sm">
                {order.shipping_address || "Chưa cập nhật"}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">Sản phẩm đã mua</p>
            <div className="divide-y divide-border rounded-xl border border-border">
              {order.OrderItems?.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">
                      {item.Product?.name || `Sản phẩm #${item.product_id}`}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      SL: {item.quantity} × {Number(item.price_unit).toLocaleString("vi-VN")}đ
                    </p>
                  </div>
                  <p className="shrink-0 font-bold text-foreground">
                    {Number(item.subtotal).toLocaleString("vi-VN")}đ
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-600">Hình thức thanh toán</span>
              {order.payment_method === "BANK" || order.payment_status === "paid" ? (
                order.payment_status === "paid" || order.status !== "pending" ? (
                  <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Đã chuyển khoản
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    Chờ chuyển khoản
                  </span>
                )
              ) : (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  Nhận tiền khi lấy (COD)
                </span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-600">Tổng thanh toán</span>
              <span className="text-xl font-extrabold text-primary">
                {Number(order.total_amount).toLocaleString("vi-VN")}đ
              </span>
            </div>
          </div>

          {cancelError && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{cancelError}</p>
          )}

          {canCancel && (
            <button
              type="button"
              disabled={cancelMutation.isPending}
              onClick={handleCancel}
              className="w-full rounded-xl border border-red-200 bg-red-50 py-3 text-sm font-bold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
            >
              {cancelMutation.isPending ? "Đang hủy đơn..." : "Hủy đơn hàng"}
            </button>
          )}

          {alreadyConfirmed && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <Info size={16} className="mt-0.5 shrink-0 text-amber-600" />
              <p>
                <strong>Lưu ý:</strong> Đơn hàng đã được xác nhận nên không thể tự hủy. Nếu muốn hủy hoặc thay đổi,
                quý khách vui lòng <strong>liên hệ nhân viên</strong> qua Zalo hoặc Facebook để được hỗ trợ.
              </p>
            </div>
          )}

          {showCancelSheet && (
            <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Lý do hủy đơn">
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setShowCancelSheet(false)}
                className="absolute inset-0 bg-black/40"
              />
              <div className="relative w-full max-w-md space-y-4 rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-foreground">Lý do hủy đơn #{orderId}</h3>
                  <button
                    type="button"
                    onClick={() => setShowCancelSheet(false)}
                    aria-label="Đóng"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-neutral-500 hover:bg-neutral-50"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-2">
                  {CANCEL_REASONS.map((reason) => {
                    const selected = selectedReason === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => setSelectedReason(reason)}
                        className={`flex w-full items-center justify-between rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-medium transition ${
                          selected
                            ? "border-red-500 bg-red-50 text-red-700"
                            : "border-border bg-white text-foreground hover:border-red-200"
                        }`}
                      >
                        <span>{reason}</span>
                        <span
                          className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                            selected ? "border-red-500 bg-red-500" : "border-neutral-300"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {selectedReason === "Khác" && (
                  <input
                    type="text"
                    autoFocus
                    value={otherReason}
                    onChange={(e) => setOtherReason(e.target.value)}
                    placeholder="Nhập lý do hủy đơn..."
                    className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm outline-none focus:border-red-400"
                  />
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCancelSheet(false)}
                    className="rounded-xl border border-border bg-white py-3 text-sm font-bold text-neutral-700 hover:bg-neutral-50"
                  >
                    Giữ lại đơn
                  </button>
                  <button
                    type="button"
                    disabled={!finalCancelReason || cancelMutation.isPending}
                    onClick={() => cancelMutation.mutate(finalCancelReason)}
                    className="rounded-xl bg-red-600 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                  >
                    {cancelMutation.isPending ? "Đang hủy..." : "Xác nhận hủy"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
