"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ShoppingBag, RefreshCw } from "lucide-react";
import { listAdminOrders, updateAdminOrderStatus } from "../api/admin.api";

const PAGE_SIZE_OPTIONS = [5, 10, 20];

const formatMoney = (value: number | string | undefined | null) =>
  (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("vi-VN") + "đ";

const formatOrderCode = (id: number | string) =>
  `DH${String(id || "").padStart(6, "0")}`;

const formatCustomerCode = (id: number | string | undefined | null) =>
  id != null && String(id).trim() !== ""
    ? `KH${String(id).padStart(6, "0")}`
    : "";

export default function OrderManagementPanel({
  canManage = true,
  searchQuery = "",
}: {
  canManage?: boolean;
  searchQuery?: string;
}) {
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);

  useEffect(() => {
    setPage(1);
  }, [filterStatus, searchQuery, pageSize]);

  const { data: orders = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: listAdminOrders,
  });

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateAdminOrderStatus(id, status),
    onSuccess: () => {
      refetch();
    },
  });

  // Số liệu stats thật
  const stats = {
    total: Array.isArray(orders) ? orders.length : 0,
    pending: Array.isArray(orders) ? orders.filter((o: any) => o.status === "pending").length : 0,
    revenue: Array.isArray(orders) 
      ? orders
          .filter((o: any) => o.status === "completed")
          .reduce((sum: number, o: any) => sum + Number(o.total_amount), 0)
      : 0,
    cancelled: Array.isArray(orders) ? orders.filter((o: any) => o.status === "cancelled").length : 0,
  };

  const parseCustomerInfo = (address: string) => {
    if (!address) return { name: "N/A", phone: "N/A" };
    const parts = address.split(" - ");
    return {
      name: (parts[0] || "N/A").trim(),
      phone: (parts[1] || "N/A").trim(),
    };
  };

  const normalizedQuery = searchQuery.trim().toLowerCase().replace(/^#/, "");
  const filteredOrders = Array.isArray(orders)
    ? orders.filter((o: any) => {
        if (filterStatus !== "all" && o.status !== filterStatus) return false;
        if (!normalizedQuery) return true;
        const orderCode = formatOrderCode(o.id).toLowerCase();
        const customerCode = formatCustomerCode(o.user_id).toLowerCase();
        const customer = parseCustomerInfo(o.shipping_address);
        return (
          orderCode.includes(normalizedQuery) ||
          String(o.id).includes(normalizedQuery) ||
          customerCode.includes(normalizedQuery) ||
          String(o.user_id || "").includes(normalizedQuery) ||
          customer.name.toLowerCase().includes(normalizedQuery) ||
          customer.phone.toLowerCase().includes(normalizedQuery)
        );
      })
    : [];

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageOrders = filteredOrders.slice(startIdx, startIdx + pageSize);

  const getInitials = (name: string) => {
    if (!name || name === "N/A" || name === "N_A") return "?";
    const parts = name.split(" ");
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return (name[0] || "").toUpperCase();
  };

  const STATUS_MAP: Record<string, { label: string; className: string; dot: string }> = {
    pending: { label: "Chờ xác nhận", className: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
    confirmed: { label: "Đã xác nhận", className: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-500" },
    shipping: { label: "Đang giao hàng", className: "bg-purple-50 text-purple-700 border-purple-200", dot: "bg-purple-500" },
    completed: { label: "Hoàn thành", className: "bg-green-50 text-green-700 border-green-200", dot: "bg-green-500" },
    cancelled: { label: "Đã hủy", className: "bg-red-50 text-red-700 border-red-200", dot: "bg-red-500" },
  };

  return (
    <div className="space-y-6">
      {/* Bento Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-border shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <ShoppingBag size={20} />
            </div>
            <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded">Mới</span>
          </div>
          <p className="text-sm text-neutral-500 font-medium">Tổng đơn hàng</p>
          <p className="text-2xl font-bold text-neutral-800">{stats.total}</p>
        </div>
        
        <div className="bg-white p-5 rounded-xl border border-border shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <div className="p-2 bg-orange-50 text-orange-600 rounded-lg">
              <RefreshCw size={20} />
            </div>
          </div>
          <p className="text-sm text-neutral-500 font-medium">Chờ xác nhận</p>
          <p className="text-xl font-bold text-neutral-800">{stats.pending}</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <div className="p-2 bg-green-50 text-green-600 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v1m0 8v1m0-1c-1.11 0-2.08-.402-2.599-1M12 16v1" />
              </svg>
            </div>
          </div>
          <p className="text-sm text-neutral-500 font-medium">Doanh thu thật (Thành công)</p>
          <p className="text-xl font-bold text-emerald-600">{formatMoney(stats.revenue)}</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <div className="p-2 bg-red-50 text-red-600 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
          </div>
          <p className="text-sm text-neutral-500 font-medium">Đơn hàng đã hủy</p>
          <p className="text-xl font-bold text-red-600">{stats.cancelled}</p>
        </div>
      </div>

      {/* Danh sách & Bộ lọc */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border flex flex-wrap gap-4 items-center justify-between bg-neutral-50">
          <div className="flex bg-neutral-100 p-1 rounded-lg gap-1">
            {[
              { key: "all", label: "Tất cả" },
              { key: "pending", label: "Chờ xử lý" },
              { key: "confirmed", label: "Đã xác nhận" },
              { key: "shipping", label: "Giao hàng" },
              { key: "completed", label: "Hoàn thành" },
              { key: "cancelled", label: "Đã hủy" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterStatus(tab.key)}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                  filterStatus === tab.key 
                    ? "bg-white text-primary shadow-sm font-bold" 
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 transition-colors"
          >
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            Làm mới
          </button>
        </div>

        {isLoading && <p className="p-5 text-sm text-neutral-500">Đang tải danh sách đơn hàng...</p>}
        {error && <p className="p-5 text-sm text-red-500">Có lỗi xảy ra: {(error as Error).message}</p>}

        {!isLoading && filteredOrders.length === 0 ? (
          <div className="py-10 text-center text-neutral-400">
            <p>Hiện tại chưa có đơn hàng nào trong mục này.</p>
          </div>
        ) : !isLoading && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 border-b border-border">
                  <th className="px-5 py-3 text-xs font-bold text-neutral-500 uppercase tracking-wider">Mã đơn</th>
                  <th className="px-5 py-3 text-xs font-bold text-neutral-500 uppercase tracking-wider">Khách hàng</th>
                  <th className="px-5 py-3 text-xs font-bold text-neutral-500 uppercase tracking-wider">Sản phẩm</th>
                  <th className="px-5 py-3 text-xs font-bold text-neutral-500 uppercase tracking-wider text-right">Tổng cộng</th>
                  <th className="px-5 py-3 text-xs font-bold text-neutral-500 uppercase tracking-wider text-center">Trạng thái</th>
                  <th className="px-5 py-3 text-xs font-bold text-neutral-500 uppercase tracking-wider">Ngày đặt</th>
                  <th className="px-5 py-3 text-xs font-bold text-neutral-500 uppercase tracking-wider text-center">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {pageOrders.map((order: any) => {
                  const customer = parseCustomerInfo(order.shipping_address);
                  const itemsCount = order.OrderItems?.length || 0;
                  const initials = getInitials(customer.name);
                  const status = STATUS_MAP[order.status] || { label: order.status, className: "bg-gray-50 text-gray-700", dot: "bg-gray-500" };

                  return (
                    <tr key={order.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="px-5 py-4">
                        <p className="font-bold text-neutral-800">{formatOrderCode(order.id)}</p>
                        {order.user_id != null && (
                          <p className="text-[11px] font-medium text-neutral-400">{formatCustomerCode(order.user_id)}</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                            {initials}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-neutral-800 leading-none">{customer.name}</p>
                            <p className="text-xs text-neutral-500 mt-1">{customer.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-sm text-neutral-700 max-w-[220px] truncate">
                          {itemsCount > 0 ? (
                            <>
                              {order.OrderItems[0]?.Product?.name}
                              {itemsCount > 1 && <span className="text-xs text-neutral-400"> (+{itemsCount - 1} khác)</span>}
                            </>
                          ) : "Trống"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-right font-bold text-neutral-800">
                        {formatMoney(order.total_amount)}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${status.className}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${status.dot} mr-1.5`}></span>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-neutral-500">
                        {order.createdAt ? new Date(order.createdAt).toLocaleDateString("vi-VN") : "N/A"}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <div className="flex flex-wrap justify-center gap-1.5">
                          {canManage && order.status === "pending" && (
                            <button
                              type="button"
                              onClick={() => mutation.mutate({ id: order.id, status: "confirmed" })}
                              disabled={mutation.isPending}
                              className="rounded bg-blue-600 px-3 py-1 text-xs font-bold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
                            >
                              Xác nhận
                            </button>
                          )}
                          {canManage && order.status === "confirmed" && (
                            <button
                              type="button"
                              onClick={() => mutation.mutate({ id: order.id, status: "shipping" })}
                              disabled={mutation.isPending}
                              className="rounded bg-purple-600 px-3 py-1 text-xs font-bold text-white shadow-sm transition-colors hover:bg-purple-700 disabled:opacity-50"
                            >
                              Giao hàng
                            </button>
                          )}
                          {canManage && order.status === "shipping" && (
                            <button
                              type="button"
                              onClick={() => mutation.mutate({ id: order.id, status: "completed" })}
                              disabled={mutation.isPending}
                              className="rounded bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Hoàn thành & Cộng điểm
                            </button>
                          )}
                          {canManage && (order.status === "pending" || order.status === "confirmed") && (
                            <button
                              type="button"
                              onClick={() => setCancellingOrderId(order.id)}
                              disabled={mutation.isPending}
                              className="rounded bg-red-600 px-3 py-1 text-xs font-bold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-50"
                            >
                              Hủy
                            </button>
                          )}
                          {order.status === "completed" && (
                            <span className="rounded bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                              Đã cộng điểm
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {filteredOrders.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-neutral-50/60 px-5 py-3 text-xs text-neutral-600">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Hiển thị <strong>{startIdx + 1}</strong>–<strong>{Math.min(startIdx + pageSize, filteredOrders.length)}</strong> trong tổng số <strong>{filteredOrders.length}</strong> đơn hàng
              </span>
              <label className="inline-flex items-center gap-1.5 text-neutral-500">
                <span>Mỗi trang:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded-lg border border-border bg-white px-2 py-1 text-xs font-semibold text-neutral-700 outline-none focus:border-primary"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                Trước
              </button>
              <span className="font-semibold text-neutral-700">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
              >
                Sau
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {!canManage ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Tài khoản này chỉ có quyền xem đơn hàng. Các thao tác cập nhật trạng thái đã bị khóa.
        </div>
      ) : null}

      {/* Modal Xác nhận Hủy */}
      {cancellingOrderId && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 animate-scale-up">
            <h3 className="text-lg font-bold text-neutral-800">Xác nhận Hủy Đơn hàng</h3>
            <p className="text-sm text-neutral-600 mt-2">
              Bạn có chắc chắn muốn hủy đơn hàng **#{cancellingOrderId}** không? Thao tác này có hiệu lực ngay lập tức.
            </p>
            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setCancellingOrderId(null)}
                className="px-4 py-1.5 border border-border rounded-lg text-sm text-neutral-600 hover:bg-neutral-50"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  mutation.mutate({ id: cancellingOrderId, status: "cancelled" });
                  setCancellingOrderId(null);
                }}
                disabled={mutation.isPending}
                className="px-4 py-1.5 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                {mutation.isPending ? "Đang xử lý..." : "Đồng ý Hủy"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
