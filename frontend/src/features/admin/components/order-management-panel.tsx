"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ShoppingBag, RefreshCw, Trash2, X } from "lucide-react";
import {
  deleteAdminOrder,
  listAdminOrders,
  listDeletedAdminOrders,
  updateAdminOrderStatus,
} from "../api/admin.api";

const PAGE_SIZE_OPTIONS = [5, 10, 20];

const formatMoney = (value: number | string | undefined | null) =>
  (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("vi-VN") + "đ";

const formatOrderCode = (id: number | string) =>
  `DH${String(id || "").padStart(6, "0")}`;

const formatCustomerCode = (id: number | string | undefined | null) =>
  id != null && String(id).trim() !== ""
    ? `KH${String(id).padStart(6, "0")}`
    : "";

const formatVariantSnapshot = (raw: unknown): string => {
  if (!raw) return "";
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return raw.trim();
    }
  }
  if (Array.isArray(parsed)) {
    return parsed
      .map((item) => {
        if (item == null) return "";
        if (typeof item === "string" || typeof item === "number") return String(item);
        if (typeof item === "object") {
          const obj = item as Record<string, unknown>;
          return String(obj.value ?? obj.label ?? obj.name ?? "");
        }
        return "";
      })
      .filter(Boolean)
      .join(" / ");
  }
  return "";
};

type OrderDetailItem = {
  id: number;
  product_id?: number;
  quantity?: number;
  price_unit?: number | string;
  subtotal?: number | string;
  sku_snapshot?: string | null;
  variant_snapshot?: unknown;
  Product?: { name?: string };
};

type OrderDetail = {
  id: number;
  user_id?: number | null;
  status: string;
  payment_method?: string | null;
  payment_status?: string | null;
  deleted_at?: string | null;
  deleted_by_name?: string | null;
  delete_reason?: string | null;
  createdAt?: string;
  shipping_address?: string;
  sub_total?: number | string;
  discount_amount?: number | string;
  shipping_fee?: number | string;
  total_amount?: number | string;
  Discount?: { code?: string | null } | null;
  OrderItems?: OrderDetailItem[];
};

const getOrderBreakdown = (order: OrderDetail) => {
  const items = Array.isArray(order?.OrderItems) ? order.OrderItems : [];
  const itemsSum = items.reduce((sum: number, item) => sum + Number(item?.subtotal || 0), 0);
  const rawSubTotal = Number(order?.sub_total || 0);
  const subTotal = rawSubTotal > 0 ? rawSubTotal : itemsSum;
  const discountAmount = Number(order?.discount_amount || 0);
  const shippingFee = Number(order?.shipping_fee || 0);
  const totalAmount = Number(order?.total_amount || 0);
  const netProductAmount = Math.max(0, totalAmount - shippingFee);
  return { items, subTotal, discountAmount, shippingFee, totalAmount, netProductAmount };
};

export default function OrderManagementPanel({
  canManage = true,
  isAdmin = false,
  searchQuery = "",
}: {
  canManage?: boolean;
  isAdmin?: boolean;
  searchQuery?: string;
}) {
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);
  const [deletingOrderId, setDeletingOrderId] = useState<number | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);

  useEffect(() => {
    setPage(1);
  }, [filterStatus, searchQuery, pageSize]);

  useEffect(() => {
    if (!selectedOrder) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedOrder(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedOrder]);

  const { data: orders = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: listAdminOrders,
  });

  const deletedOrdersQuery = useQuery({
    queryKey: ["admin-deleted-orders"],
    queryFn: listDeletedAdminOrders,
    enabled: isAdmin && filterStatus === "deleted",
  });

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateAdminOrderStatus(id, status),
    onSuccess: () => {
      refetch();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => deleteAdminOrder(id, reason),
    onSuccess: () => {
      setDeletingOrderId(null);
      setDeleteReason("");
      setDeleteError("");
      refetch();
      deletedOrdersQuery.refetch();
    },
    onError: (err: any) => {
      setDeleteError(err?.response?.data?.message || err?.message || "Không thể xóa đơn hàng");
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
    if (!address) return { name: "N/A", phone: "N/A", detailAddress: "" };
    const parts = address.split(" - ");
    return {
      name: (parts[0] || "N/A").trim(),
      phone: (parts[1] || "N/A").trim(),
      detailAddress: parts.slice(2).join(" - ").trim(),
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
          <p className="text-[12.5px] text-neutral-500 font-medium">Tổng đơn hàng</p>
          <p className="text-xl font-semibold text-neutral-800">{stats.total}</p>
        </div>
        
        <div className="bg-white p-4 rounded-xl border border-border shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <div className="p-2 bg-orange-50 text-orange-600 rounded-lg">
              <RefreshCw size={18} />
            </div>
          </div>
          <p className="text-[12.5px] text-neutral-500 font-medium">Chờ xác nhận</p>
          <p className="text-xl font-semibold text-neutral-800">{stats.pending}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <div className="p-2 bg-green-50 text-green-600 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v1m0 8v1m0-1c-1.11 0-2.08-.402-2.599-1M12 16v1" />
              </svg>
            </div>
          </div>
          <p className="text-[12.5px] text-neutral-500 font-medium">Doanh thu thật (Thành công)</p>
          <p className="text-xl font-semibold text-emerald-600">{formatMoney(stats.revenue)}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <div className="p-2 bg-red-50 text-red-600 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
          </div>
          <p className="text-[12.5px] text-neutral-500 font-medium">Đơn hàng đã hủy</p>
          <p className="text-xl font-semibold text-red-600">{stats.cancelled}</p>
        </div>
      </div>

      {/* Danh sách & Bộ lọc */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border flex flex-wrap gap-4 items-center justify-between bg-neutral-50">
          <div className="flex flex-wrap bg-neutral-100 p-1 rounded-lg gap-1">
            {[
              { key: "all", label: "Tất cả" },
              { key: "pending", label: "Chờ xử lý" },
              { key: "confirmed", label: "Đã xác nhận" },
              { key: "shipping", label: "Giao hàng" },
              { key: "completed", label: "Hoàn thành" },
              { key: "cancelled", label: "Đã hủy" },
              ...(isAdmin ? [{ key: "deleted", label: "Lịch sử xóa" }] : []),
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterStatus(tab.key)}
                className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium transition-all ${
                  filterStatus === tab.key 
                    ? "bg-white text-primary shadow-sm font-semibold" 
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          
          <button
            onClick={() => (filterStatus === "deleted" ? deletedOrdersQuery.refetch() : refetch())}
            className="flex items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 transition-colors"
          >
            <RefreshCw
              size={14}
              className={(filterStatus === "deleted" ? deletedOrdersQuery.isFetching : isLoading) ? "animate-spin" : ""}
            />
            Làm mới
          </button>
        </div>

        {filterStatus === "deleted" && isAdmin ? (
          deletedOrdersQuery.isLoading ? (
            <p className="p-5 text-sm text-neutral-500">Đang tải lịch sử xóa đơn hàng...</p>
          ) : deletedOrdersQuery.error ? (
            <p className="p-5 text-sm text-red-500">
              Có lỗi xảy ra: {(deletedOrdersQuery.error as Error).message}
            </p>
          ) : !Array.isArray(deletedOrdersQuery.data) || deletedOrdersQuery.data.length === 0 ? (
            <div className="py-10 text-center text-neutral-400">
              <p>Chưa có đơn hàng nào bị xóa.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 border-b border-border text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                    <th className="px-4 py-2.5">Mã đơn</th>
                    <th className="px-4 py-2.5">Khách hàng</th>
                    <th className="px-4 py-2.5 text-right">Tổng cộng</th>
                    <th className="px-4 py-2.5">Người xóa</th>
                    <th className="px-4 py-2.5">Thời gian xóa</th>
                    <th className="px-4 py-2.5">Lý do xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {deletedOrdersQuery.data.map((order: OrderDetail) => {
                    const customer = parseCustomerInfo(order.shipping_address || "");
                    return (
                      <tr key={order.id} className="hover:bg-neutral-50/80 transition-colors">
                        <td className="px-4 py-3 text-[13px] font-semibold text-neutral-800">
                          {formatOrderCode(order.id)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[13px] font-medium text-neutral-800">{customer.name}</p>
                          <p className="text-[11px] text-neutral-500">{customer.phone}</p>
                        </td>
                        <td className="px-4 py-3 text-right text-[13px] font-semibold text-neutral-800">
                          {formatMoney(order.total_amount)}
                        </td>
                        <td className="px-4 py-3 text-[12.5px] font-medium text-neutral-700">
                          {order.deleted_by_name || "Admin"}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-neutral-500">
                          {order.deleted_at
                            ? new Date(order.deleted_at).toLocaleString("vi-VN")
                            : "N/A"}
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-rose-700 max-w-xs break-words">
                          {order.delete_reason || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <>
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
                <tr className="bg-neutral-50 border-b border-border text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                  <th className="px-4 py-2.5">Mã đơn</th>
                  <th className="px-4 py-2.5">Khách hàng</th>
                  <th className="px-4 py-2.5">Sản phẩm</th>
                  <th className="px-4 py-2.5 text-right">Tổng cộng</th>
                  <th className="px-4 py-2.5 text-center">Trạng thái</th>
                  <th className="px-4 py-2.5">Ngày đặt</th>
                  <th className="px-4 py-2.5 text-center">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {pageOrders.map((order: any) => {
                  const customer = parseCustomerInfo(order.shipping_address);
                  const itemsCount = order.OrderItems?.length || 0;
                  const initials = getInitials(customer.name);
                  const status = STATUS_MAP[order.status] || { label: order.status, className: "bg-gray-50 text-gray-700", dot: "bg-gray-500" };

                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className="cursor-pointer hover:bg-neutral-50 transition-colors"
                      title="Nhấn để xem chi tiết đơn hàng"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrder(order);
                          }}
                          className="text-left group focus:outline-none focus-visible:underline"
                        >
                          <p className="text-[13px] font-semibold text-neutral-800 group-hover:text-primary group-hover:underline">
                            {formatOrderCode(order.id)}
                          </p>
                          {order.user_id != null && (
                            <p className="text-[11px] font-normal text-neutral-400">{formatCustomerCode(order.user_id)}</p>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[11px] font-semibold">
                            {initials}
                          </div>
                          <div>
                            <p className="text-[13px] font-medium text-neutral-800 leading-none">{customer.name}</p>
                            <p className="text-[11px] text-neutral-500 mt-1">{customer.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[13px] text-neutral-700 max-w-[220px] truncate">
                          {itemsCount > 0 ? (
                            <>
                              {order.OrderItems[0]?.Product?.name}
                              {itemsCount > 1 && <span className="text-[11px] text-neutral-400"> (+{itemsCount - 1} khác)</span>}
                            </>
                          ) : "Trống"}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right text-[13px] font-semibold text-neutral-800">
                        {formatMoney(order.total_amount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11.5px] font-medium ${status.className}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${status.dot} mr-1.5`}></span>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[12px] text-neutral-500">
                        {order.createdAt ? new Date(order.createdAt).toLocaleDateString("vi-VN") : "N/A"}
                      </td>
                      <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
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
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingOrderId(order.id);
                                setDeleteReason("");
                                setDeleteError("");
                              }}
                              disabled={deleteMutation.isPending}
                              title="Xóa đơn hàng (Chỉ Admin)"
                              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                            >
                              <Trash2 size={12} />
                              Xóa
                            </button>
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
          </>
        )}
      </div>

      {!canManage ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Tài khoản này chỉ có quyền xem đơn hàng. Các thao tác cập nhật trạng thái đã bị khóa.
        </div>
      ) : null}

      {/* Modal Chi tiết Đơn hàng */}
      {selectedOrder && (() => {
        const customer = parseCustomerInfo(selectedOrder.shipping_address || "");
        const status = STATUS_MAP[selectedOrder.status] || {
          label: selectedOrder.status,
          className: "bg-gray-50 text-gray-700 border-gray-200",
          dot: "bg-gray-500",
        };
        const { items, subTotal, discountAmount, shippingFee, totalAmount, netProductAmount } =
          getOrderBreakdown(selectedOrder);

        return (
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setSelectedOrder(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`Chi tiết đơn hàng ${formatOrderCode(selectedOrder.id)}`}
          >
            <div
              className="bg-white rounded-xl shadow-xl max-w-md w-full max-h-[85vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-neutral-800">
                      {formatOrderCode(selectedOrder.id)}
                    </h3>
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${status.className}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${status.dot} mr-1.5`}></span>
                      {status.label}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-1">
                    {selectedOrder.createdAt
                      ? new Date(selectedOrder.createdAt).toLocaleString("vi-VN")
                      : "N/A"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Đóng"
                  className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="overflow-y-auto px-5 py-4 space-y-4 text-sm">
                <div className="rounded-lg bg-neutral-50 border border-border p-3 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">Khách hàng</p>
                  <p className="font-semibold text-neutral-800">
                    {customer.name}
                    {selectedOrder.user_id != null && (
                      <span className="ml-1.5 text-xs font-normal text-neutral-500">
                        ({formatCustomerCode(selectedOrder.user_id)})
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-neutral-600">{customer.phone}</p>
                  {customer.detailAddress && (
                    <p className="text-xs text-neutral-600 leading-relaxed">{customer.detailAddress}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">
                    Sản phẩm ({items.length})
                  </p>
                  {items.length === 0 ? (
                    <p className="text-xs text-neutral-400">Không có sản phẩm.</p>
                  ) : (
                    <div className="divide-y divide-neutral-100 rounded-lg border border-border">
                      {items.map((item) => {
                        const variantLabel = formatVariantSnapshot(item.variant_snapshot);
                        return (
                          <div key={item.id} className="flex items-start justify-between gap-3 p-3">
                            <div className="min-w-0">
                              <p className="font-medium text-neutral-800 leading-snug">
                                {item.Product?.name || `Sản phẩm #${item.product_id}`}
                              </p>
                              {(variantLabel || item.sku_snapshot) && (
                                <p className="text-[11px] text-neutral-500 mt-0.5">
                                  {[variantLabel, item.sku_snapshot ? `SKU: ${item.sku_snapshot}` : ""]
                                    .filter(Boolean)
                                    .join(" • ")}
                                </p>
                              )}
                              <p className="text-xs text-neutral-500 mt-0.5">
                                {item.quantity} × {formatMoney(item.price_unit)}
                              </p>
                            </div>
                            <p className="shrink-0 font-semibold text-neutral-800">
                              {formatMoney(item.subtotal)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-border bg-neutral-50/70 p-3 space-y-2 text-xs">
                  <div className="flex justify-between text-neutral-600">
                    <span>Tiền hàng (tạm tính)</span>
                    <span className="font-medium text-neutral-800">{formatMoney(subTotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>
                        Giảm giá{selectedOrder.Discount?.code ? ` (${selectedOrder.Discount.code})` : ""}
                      </span>
                      <span className="font-medium">-{formatMoney(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-600">
                    <span>Phí vận chuyển</span>
                    <span className="font-medium text-neutral-800">
                      {shippingFee > 0 ? formatMoney(shippingFee) : "Miễn phí"}
                    </span>
                  </div>
                  <div className="border-t border-border pt-2 flex justify-between text-neutral-700">
                    <span>Tiền hàng sau giảm (trừ ship)</span>
                    <span className="font-bold text-neutral-900">{formatMoney(netProductAmount)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-neutral-900">
                    <span>Tổng khách thanh toán</span>
                    <span className="text-emerald-600">{formatMoney(totalAmount)}</span>
                  </div>
                  <div className="border-t border-border pt-2 flex items-center justify-between text-xs">
                    <span className="text-neutral-600">Hình thức thanh toán</span>
                    {selectedOrder.payment_method === "BANK" || selectedOrder.payment_status === "paid" ? (
                      selectedOrder.payment_status === "paid" || selectedOrder.status !== "pending" ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Đã chuyển khoản
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                          Chờ chuyển khoản
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        Nhận tiền khi lấy (COD)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-border px-5 py-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-1.5 rounded-lg border border-border text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Xác nhận Xóa đơn hàng (Chỉ Admin) */}
      {deletingOrderId && isAdmin && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 animate-scale-up">
            <h3 className="text-lg font-bold text-neutral-800">
              Xóa đơn hàng {formatOrderCode(deletingOrderId)}
            </h3>
            <p className="text-xs text-neutral-500 mt-1">
              Đơn hàng sẽ được chuyển vào mục <strong>Lịch sử xóa</strong> và ghi nhận lý do.
            </p>
            <div className="mt-4">
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Lý do xóa đơn hàng <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={3}
                value={deleteReason}
                onChange={(e) => {
                  setDeleteReason(e.target.value);
                  if (deleteError) setDeleteError("");
                }}
                placeholder="Nhập lý do xóa (ví dụ: Đơn trùng, khách đặt nhầm, đơn test...)"
                className="w-full rounded-lg border border-border px-3 py-2 text-sm text-neutral-800 outline-none focus:border-primary"
              />
              {deleteError && <p className="mt-1.5 text-xs text-rose-600">{deleteError}</p>}
            </div>
            <div className="flex justify-end gap-3 mt-5">
              <button
                type="button"
                onClick={() => {
                  setDeletingOrderId(null);
                  setDeleteReason("");
                  setDeleteError("");
                }}
                className="px-4 py-1.5 border border-border rounded-lg text-sm text-neutral-600 hover:bg-neutral-50"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!deleteReason.trim()) {
                    setDeleteError("Vui lòng nhập lý do xóa đơn hàng.");
                    return;
                  }
                  deleteMutation.mutate({ id: deletingOrderId, reason: deleteReason.trim() });
                }}
                disabled={deleteMutation.isPending}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg text-sm disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}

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
