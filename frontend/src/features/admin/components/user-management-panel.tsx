"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  exportUsersExcel,
  exportUsersPdf,
  getAdminUserDetail,
  listAdminUsers,
  listWholesaleApplications,
  updateAdminUser,
  getAdminUserStats,
  deleteAdminUser,
} from "../api/admin.api";
import type { AdminUser } from "../types/admin.types";
import WholesaleApplicationDetail from "./wholesale-application-detail";
import { toAccountStatusLabel, toCustomerTypeLabel } from "../user-management.contract";
import {
  Users,
  UserCheck,
  UserX,
  ClipboardList,
  Clock,
  Search,
  Filter,
  Download,
  Lock,
  Unlock,
  MapPin,
  Calendar,
  DollarSign,
  ShoppingBag,
  User,
  Building,
  FileText,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Award,
  ShieldAlert,
  DownloadCloud,
  Trash2,
} from "lucide-react";

const LIMIT = 10;

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);
};

// Avatar generator helper based on name initials
const getInitials = (name: string) => {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
  ).toUpperCase();
};

const getAvatarBg = (id: number) => {
  const colors = [
    "bg-emerald-100 text-emerald-800 border-emerald-200",
    "bg-blue-100 text-blue-800 border-blue-200",
    "bg-indigo-100 text-indigo-800 border-indigo-200",
    "bg-purple-100 text-purple-800 border-purple-200",
    "bg-amber-100 text-amber-800 border-amber-200",
    "bg-rose-100 text-rose-800 border-rose-200",
  ];
  return colors[id % colors.length];
};

export default function UserManagementPanel({
  canManage = true,
  canDelete = true,
  canReviewWholesale = true,
}: {
  canManage?: boolean;
  canDelete?: boolean;
  canReviewWholesale?: boolean;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "retail" | "wholesale" | "pending" | "locked">("all");
  const [page, setPage] = useState(1);
  const [detailUserId, setDetailUserId] = useState<number | null>(null);
  
  // Advanced filters state
  const [showFilters, setShowFilters] = useState(false);
  const [minOrders, setMinOrders] = useState<number | "">("");
  const [minSpending, setMinSpending] = useState<number | "">("");
  const [locationFilter, setLocationFilter] = useState("");

  // Bulk action selection state
  const [selectedUserIds, setSelectedUserIds] = useState<Set<number>>(new Set());

  // Review & wholesale application states
  const [drawerTab, setDrawerTab] = useState<"info" | "orders" | "wholesale">("info");

  // Query mapping based on Active Tab
  const queryParams = useMemo(() => {
    const customer_type: "all" | "retail" | "wholesale" = activeTab === "retail" ? "retail" : activeTab === "wholesale" ? "wholesale" : "all";
    const account_status: "all" | "pending" | "approved" | "rejected" = activeTab === "pending" ? "pending" : "all";
    const is_active: "all" | "active" | "inactive" = activeTab === "locked" ? "inactive" : "all";

    return {
      page,
      limit: LIMIT,
      search,
      customer_type,
      account_status,
      is_active,
    };
  }, [page, search, activeTab]);

  // Main list users query
  const usersQuery = useQuery({
    queryKey: ["admin-users", queryParams],
    queryFn: () => listAdminUsers(queryParams),
  });

  // Top KPI Stats query
  const statsQuery = useQuery({
    queryKey: ["admin-user-stats"],
    queryFn: () => getAdminUserStats(),
  });

  // Wholesale application pending queue
  const wholesalePendingQuery = useQuery({
    queryKey: ["admin-wholesale-pending"],
    queryFn: () =>
      listWholesaleApplications({
        page: 1,
        limit: 100,
        search: "",
        status: "pending",
      }),
    enabled: canReviewWholesale,
  });

  // Fetch all pending users (even those without application records)
  const pendingUsersQuery = useQuery({
    queryKey: ["admin-users-pending-list"],
    queryFn: () =>
      listAdminUsers({
        page: 1,
        limit: 100,
        search: "",
        customer_type: "all",
        account_status: "pending",
      }),
    enabled: canReviewWholesale,
  });

  // User detail query
  const userDetailQuery = useQuery({
    queryKey: ["admin-user-detail", detailUserId],
    queryFn: () => getAdminUserDetail(Number(detailUserId)),
    enabled: detailUserId != null,
  });

  // Mutation to update users (lock/unlock, change role)
  const updateUserMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof updateAdminUser>[1] }) =>
      updateAdminUser(id, payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-users"] });
      await qc.invalidateQueries({ queryKey: ["admin-user-detail"] });
      await qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
      await qc.invalidateQueries({ queryKey: ["admin-wholesale-pending"] });
      await qc.invalidateQueries({ queryKey: ["admin-users-pending-list"] });
    },
  });

  // Mutation to delete users
  const deleteUserMutation = useMutation({
    mutationFn: (id: number) => deleteAdminUser(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-users"] });
      await qc.invalidateQueries({ queryKey: ["admin-user-detail"] });
      await qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
      await qc.invalidateQueries({ queryKey: ["admin-wholesale-pending"] });
      await qc.invalidateQueries({ queryKey: ["admin-users-pending-list"] });
      setDetailUserId(null);
      alert("Xóa người dùng thành công!");
    },
    onError: (err: any) => {
      alert("Lỗi khi xóa người dùng: " + err.message);
    },
  });

  const users = usersQuery.data?.items || [];
  const pagination = usersQuery.data?.pagination;
  const stats = statsQuery.data;

  // Selected User Object
  const selectedUser = useMemo(() => {
    if (!detailUserId) return null;
    return userDetailQuery.data || users.find((item) => item.id === detailUserId) || null;
  }, [detailUserId, userDetailQuery.data, users]);

  // Client-side filtering for advanced queries
  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      if (minOrders !== "" && user.total_orders < minOrders) return false;
      if (minSpending !== "" && user.total_spending < minSpending) return false;
      if (
        locationFilter &&
        (!user.address || !user.address.toLowerCase().includes(locationFilter.toLowerCase()))
      ) {
        return false;
      }
      return true;
    });
  }, [users, minOrders, minSpending, locationFilter]);

  // Checkbox interactions
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const pageIds = filteredUsers.map((u) => u.id);
      setSelectedUserIds(new Set([...selectedUserIds, ...pageIds]));
    } else {
      const pageIds = filteredUsers.map((u) => u.id);
      const newSelected = new Set(selectedUserIds);
      pageIds.forEach((id) => newSelected.delete(id));
      setSelectedUserIds(newSelected);
    }
  };

  const handleSelectRow = (id: number, checked: boolean) => {
    const newSelected = new Set(selectedUserIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedUserIds(newSelected);
  };

  const handleBulkAction = async (action: "lock" | "unlock" | "exportExcel" | "exportPdf") => {
    if (selectedUserIds.size === 0) return;
    const idsArray = Array.from(selectedUserIds);

    if (action === "lock" || action === "unlock") {
      const isActive = action === "unlock";
      const confirmed = window.confirm(
        `Bạn có chắc muốn ${isActive ? "Mở khóa" : "Khóa"} ${idsArray.length} người dùng đã chọn?`
      );
      if (!confirmed) return;

      try {
        await Promise.all(
          idsArray.map((id) =>
            updateUserMutation.mutateAsync({ id, payload: { is_active: isActive } })
          )
        );
        setSelectedUserIds(new Set());
        alert("Thao tác hàng loạt hoàn tất!");
      } catch (err: any) {
        alert("Lỗi khi xử lý hàng loạt: " + err.message);
      }
    } else if (action === "exportExcel") {
      // For demo or targeted export, we export with query selection if available
      exportUsersExcel({
        search,
        customer_type: queryParams.customer_type as any,
        account_status: queryParams.account_status as any,
      });
    } else if (action === "exportPdf") {
      exportUsersPdf({
        search,
        customer_type: queryParams.customer_type as any,
        account_status: queryParams.account_status as any,
      });
    }
  };

  const isAllSelected = useMemo(() => {
    if (filteredUsers.length === 0) return false;
    return filteredUsers.every((u) => selectedUserIds.has(u.id));
  }, [filteredUsers, selectedUserIds]);

  return (
    <section className="space-y-6">
      {/* 1. TOP STATS CARDS / KPI SECTION */}
      <article className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tổng Khách Hàng</span>
            <div className="rounded-xl bg-slate-50 p-2 text-slate-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{stats?.totalUsers ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-slate-300"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">Khách Lẻ</span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <UserCheck className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{stats?.retailUsers ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-emerald-500"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Khách Sỉ</span>
            <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
              <ClipboardList className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{stats?.wholesaleUsers ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-blue-500"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-amber-100 bg-white p-5 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-600 uppercase tracking-wider">Sỉ Chờ Duyệt</span>
            <div className="rounded-xl bg-amber-50 p-2 text-amber-600">
              <Clock className="h-5 w-5 animate-pulse" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{stats?.pendingWholesaleApplications ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-amber-500"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-rose-100 bg-white p-5 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-600 uppercase tracking-wider">Tài Khoản Khóa</span>
            <div className="rounded-xl bg-rose-50 p-2 text-rose-600">
              <UserX className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{stats?.disabledUsers ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-rose-500"></div>
        </div>
      </article>

      {/* 2. CRM MAIN CONTENT WORKSPACE */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        {/* LEFT WORKSPACE (TABLE, TABS, SEARCH, FILTERS) */}
        <article className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm xl:col-span-3">
          
          {/* HEADER ROW WITH SEARCH AND EXPORT */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
                placeholder="Tìm khách hàng theo tên, email..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm font-medium placeholder-slate-400 outline-none transition-all focus:border-[#12372d] focus:ring-2 focus:ring-[#e9f4f0]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
                  showFilters
                    ? "border-[#12372d] bg-[#e9f4f0] text-[#12372d]"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Filter className="h-4 w-4" />
                Bộ lọc nâng cao
              </button>

              <button
                type="button"
                onClick={() => exportUsersExcel({ search, customer_type: queryParams.customer_type as any, account_status: queryParams.account_status as any })}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all hover:bg-slate-50"
              >
                <DownloadCloud className="h-4 w-4" />
                Xuất Excel
              </button>
            </div>
          </div>

          {!canManage ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Tài khoản này chỉ có quyền xem khách hàng. Các thao tác cập nhật và xóa sẽ bị chặn.
            </div>
          ) : null}

          {/* ADVANCED FILTER DRAWER PANEL */}
          {showFilters && (
            <div className="grid gap-4 rounded-xl border border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Đơn hàng tối thiểu
                </label>
                <input
                  type="number"
                  placeholder="Ví dụ: 5"
                  value={minOrders}
                  onChange={(e) => setMinOrders(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#12372d]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Chi tiêu tối thiểu (VND)
                </label>
                <input
                  type="number"
                  placeholder="Ví dụ: 1000000"
                  value={minSpending}
                  onChange={(e) => setMinSpending(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#12372d]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Khu vực / Tỉnh thành
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Hà Nội"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#12372d]"
                />
              </div>
            </div>
          )}

          {/* TAB NAVIGATION REPLACING DROPDOWNS */}
          <div className="flex border-b border-slate-100">
            {(["all", "retail", "wholesale", "pending", "locked"] as const).map((tab) => {
              const isActive = activeTab === tab;
              const labels = {
                all: "Tất cả",
                retail: "Khách lẻ",
                wholesale: "Khách sỉ",
                pending: "Sỉ chờ duyệt",
                locked: "Đang khóa",
              };
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab);
                    setPage(1);
                  }}
                  className={`border-b-2 px-5 py-3 text-sm font-semibold transition-all flex items-center gap-1.5 ${
                    isActive
                      ? "border-[#12372d] text-[#12372d]"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <span>{labels[tab]}</span>
                  {tab === "pending" && stats && stats.pendingWholesaleApplications > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white animate-pulse">
                      {stats.pendingWholesaleApplications}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* BULK ACTIONS POPUP/TOOLBAR */}
          {canManage && selectedUserIds.size > 0 && (
            <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-200">
              <span className="text-sm font-medium">
                Đã chọn <strong className="text-emerald-400">{selectedUserIds.size}</strong> khách hàng
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleBulkAction("unlock")}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  Mở khóa hàng loạt
                </button>
                <button
                  onClick={() => handleBulkAction("lock")}
                  className="flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Khóa hàng loạt
                </button>
                <button
                  onClick={() => handleBulkAction("exportExcel")}
                  className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" />
                  Xuất Excel
                </button>
                <button
                  onClick={() => setSelectedUserIds(new Set())}
                  className="ml-2 rounded-full p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ENTERPRISE DATA TABLE */}
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full border-collapse text-left text-sm text-slate-500">
              <thead className="bg-slate-50 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <tr>
                  <th className="py-4 pl-4 pr-3">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d]"
                    />
                  </th>
                  <th className="px-4 py-4">Khách Hàng</th>
                  <th className="px-4 py-4">Phân Loại</th>
                  <th className="px-4 py-4">Kiểm Duyệt</th>
                  <th className="px-4 py-4 text-center">Đơn Hàng</th>
                  <th className="px-4 py-4 text-right">Chi Tiêu</th>
                  <th className="px-4 py-4">Tham Gia</th>
                  <th className="px-4 py-4">Trạng Thái</th>
                  <th className="py-4 pl-3 pr-4 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {usersQuery.isLoading ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-sm font-medium text-slate-400">
                      Đang tải danh sách người dùng...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-sm font-medium text-slate-400">
                      Không tìm thấy khách hàng nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => {
                    const isSelected = selectedUserIds.has(user.id);
                    const isUserActive = user.is_active;
                    return (
                      <tr
                        key={user.id}
                        onClick={() => {
                          setDetailUserId(user.id);
                        }}
                        className={`cursor-pointer hover:bg-slate-50 transition-all ${
                          detailUserId === user.id ? "bg-[#f8faf9]" : ""
                        }`}
                      >
                        <td
                          className="py-4 pl-4 pr-3"
                          onClick={(e) => e.stopPropagation()} // Prevent opening details panel
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => handleSelectRow(user.id, e.target.checked)}
                            className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d]"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-10 w-10 items-center justify-center rounded-full border font-bold ${getAvatarBg(
                                user.id
                              )}`}
                            >
                              {getInitials(user.full_name)}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900">{user.full_name}</p>
                              <p className="text-xs text-slate-500">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              user.customer_type === "wholesale"
                                ? "bg-blue-50 text-blue-700 border border-blue-100"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                            }`}
                          >
                            {toCustomerTypeLabel(user.customer_type)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                              user.account_status === "approved"
                                ? "text-emerald-600"
                                : user.account_status === "rejected"
                                  ? "text-rose-600"
                                  : "text-amber-600"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                user.account_status === "approved"
                                  ? "bg-emerald-500"
                                  : user.account_status === "rejected"
                                    ? "bg-rose-500"
                                    : "bg-amber-500"
                              }`}
                            ></span>
                            {toAccountStatusLabel(user.account_status)}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-center font-medium text-slate-900">
                          {user.total_orders}
                        </td>
                        <td className="px-4 py-4 text-right font-semibold text-slate-900">
                          {formatCurrency(user.total_spending)}
                        </td>
                        <td className="px-4 py-4 text-xs font-medium text-slate-600">
                          {formatDate(user.registered_at)}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${
                              isUserActive
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {isUserActive ? "Hoạt động" : "Bị khóa"}
                          </span>
                        </td>
                        <td
                          className="py-4 pl-3 pr-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateUserMutation.mutate({
                                  id: user.id,
                                  payload: { is_active: !user.is_active },
                                })
                              }
                              title={user.is_active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                              className={`rounded-lg border p-1.5 transition-all hover:bg-slate-50 ${
                                user.is_active
                                  ? "border-rose-100 text-rose-600"
                                  : "border-emerald-100 text-emerald-600"
                              }`}
                            >
                              {user.is_active ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateUserMutation.mutate({
                                  id: user.id,
                                  payload: {
                                    customer_type:
                                      user.customer_type === "wholesale" ? "retail" : "wholesale",
                                  },
                                })
                              }
                              title="Đổi nhóm khách hàng"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-all hover:bg-slate-50"
                            >
                              <Award className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const confirmed = window.confirm(
                                  `Bạn có chắc chắn muốn xóa vĩnh viễn người dùng "${user.full_name}" khỏi hệ thống? Hành động này sẽ xóa toàn bộ đơn hàng, giỏ hàng, thông tin cá nhân liên quan và không thể khôi phục.`
                                );
                                if (confirmed) {
                                  deleteUserMutation.mutate(user.id);
                                }
                              }}
                              title="Xóa vĩnh viễn người dùng"
                              className="rounded-lg border border-rose-200 p-1.5 text-rose-600 transition-all hover:bg-slate-50 hover:bg-rose-100/50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* CRM PAGINATION CONTROLLER */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-sm font-medium text-slate-500">
              Hiển thị từ {((page - 1) * LIMIT) + 1} đến{" "}
              {Math.min(page * LIMIT, pagination?.total || 0)} trong tổng số{" "}
              <strong>{pagination?.total || 0}</strong> khách hàng
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!pagination || pagination.page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Trước
              </button>
              <button
                type="button"
                disabled={!pagination || pagination.page >= pagination.totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:opacity-40"
              >
                Sau
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </article>

        {/* RIGHT WORKSPACE SIDE PANEL DRAWER (DETAILED DRAWER) */}
        <aside className="xl:col-span-1">
          {selectedUser ? (
            <div className="sticky top-4 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              
              {/* CLOSE DRAWER TRIGGER */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-sm font-bold text-slate-800 uppercase tracking-wider">Chi Tiết Khách Hàng</span>
                <button
                  onClick={() => setDetailUserId(null)}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* DRAWER AVATAR & LEVEL HEADER */}
              <div className="flex flex-col items-center py-4 text-center border-b border-slate-100">
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-full border-2 border-white font-bold text-xl shadow-sm ${getAvatarBg(
                    selectedUser.id
                  )}`}
                >
                  {getInitials(selectedUser.full_name)}
                </div>
                <h3 className="mt-3 text-lg font-bold text-slate-900">{selectedUser.full_name}</h3>
                <p className="text-xs text-slate-500">{selectedUser.email}</p>

                {/* VIP level and customer type */}
                <div className="mt-3 flex gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      selectedUser.customer_level === "Platinum"
                        ? "bg-purple-100 text-purple-800"
                        : selectedUser.customer_level === "Gold"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    <Award className="h-3 w-3" />
                    Hạng {selectedUser.customer_level || "Silver"}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                    {toCustomerTypeLabel(selectedUser.customer_type)}
                  </span>
                </div>
              </div>

              {/* TABS INSIDE DRAWER */}
              <div className="flex border-b border-slate-100 text-xs font-bold">
                <button
                  onClick={() => setDrawerTab("info")}
                  className={`flex-1 pb-2 border-b-2 text-center transition-all ${
                    drawerTab === "info" ? "border-[#12372d] text-[#12372d]" : "border-transparent text-slate-400"
                  }`}
                >
                  Thông Tin
                </button>
                <button
                  onClick={() => setDrawerTab("orders")}
                  className={`flex-1 pb-2 border-b-2 text-center transition-all ${
                    drawerTab === "orders" ? "border-[#12372d] text-[#12372d]" : "border-transparent text-slate-400"
                  }`}
                >
                  Đơn Hàng
                </button>
                {(selectedUser.customer_type === "wholesale" || selectedUser.latest_application) && (
                  <button
                    onClick={() => setDrawerTab("wholesale")}
                    className={`flex-1 pb-2 border-b-2 text-center transition-all ${
                      drawerTab === "wholesale" ? "border-[#12372d] text-[#12372d]" : "border-transparent text-slate-400"
                    }`}
                  >
                    Duyệt Sỉ
                  </button>
                )}
              </div>

              {/* TAB CONTENT: BASIC INFO */}
              {drawerTab === "info" && (
                <div className="space-y-4 pt-2 text-sm text-slate-600">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-slate-400" />
                      <span>Giới tính: {selectedUser.gender || "Không xác định"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      <span>Địa chỉ: {selectedUser.address || "Chưa thiết lập"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      <span>Đăng ký: {formatDate(selectedUser.registered_at)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-slate-400" />
                      <span>Hoạt động cuối: {formatDate(selectedUser.last_login)}</span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Hành động nhanh</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateUserMutation.mutate({
                            id: selectedUser.id,
                            payload: { is_active: !selectedUser.is_active },
                          })
                        }
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                          selectedUser.is_active
                            ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {selectedUser.is_active ? "Khóa tài khoản" : "Mở khóa"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateUserMutation.mutate({
                            id: selectedUser.id,
                            payload: {
                              customer_type:
                                selectedUser.customer_type === "wholesale" ? "retail" : "wholesale",
                            },
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Đổi nhóm khách
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const confirmed = window.confirm(
                          `Bạn có chắc chắn muốn xóa vĩnh viễn người dùng "${selectedUser.full_name}" khỏi hệ thống? Hành động này sẽ xóa toàn bộ đơn hàng, giỏ hàng, thông tin cá nhân liên quan và không thể khôi phục.`
                        );
                        if (confirmed) {
                          deleteUserMutation.mutate(selectedUser.id);
                        }
                      }}
                      className="w-full rounded-lg border border-rose-200 bg-rose-50 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa tài khoản vĩnh viễn
                    </button>
                  </div>
                </div>
              )}

              {/* TAB CONTENT: ORDER STATISTICS */}
              {drawerTab === "orders" && (
                <div className="space-y-4 pt-2 text-sm text-slate-600">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/50">
                      <span className="text-xs text-slate-500 font-medium">Tổng Đơn Hàng</span>
                      <p className="mt-1 text-lg font-bold text-slate-900 flex items-center gap-1.5">
                        <ShoppingBag className="h-4 w-4 text-[#12372d]" />
                        {selectedUser.total_orders}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/50">
                      <span className="text-xs text-slate-500 font-medium">Tổng Chi Tiêu</span>
                      <p className="mt-1 text-sm font-extrabold text-[#12372d] flex items-center gap-0.5">
                        <DollarSign className="h-4 w-4 text-[#12372d]" />
                        {formatCurrency(selectedUser.total_spending)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Hành trình tích lũy</h4>
                    <div className="rounded-xl border border-slate-100 p-3.5 space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>Xếp hạng hiện tại</span>
                        <span className="text-[#12372d]">{selectedUser.customer_level}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-[#12372d]"
                          style={{
                            width: `${Math.min(
                              100,
                              (selectedUser.total_spending / 20000000) * 100
                            )}%`,
                          }}
                        ></div>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>Bạc (0đ)</span>
                        <span>Vàng (5M)</span>
                        <span>Bạch Kim (20M)</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB CONTENT: WHOLESALE APPLICATION REVIEW */}
              {drawerTab === "wholesale" && (
                <div className="pt-2">
                  {selectedUser.latest_application ? (
                    <WholesaleApplicationDetail
                      application={selectedUser.latest_application}
                      onSuccess={() => {
                        qc.invalidateQueries({ queryKey: ["admin-user-detail", selectedUser.id] });
                      }}
                    />
                  ) : (
                    <p className="text-xs text-slate-400 py-4 text-center">Tài khoản này chưa nộp hồ sơ đăng ký khách sỉ.</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Fallback info */}
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-8 text-center text-sm text-slate-400 shadow-sm space-y-2">
                <ShieldAlert className="h-8 w-8 text-slate-300 mx-auto" />
                <p>Chọn một khách hàng để xem chi tiết.</p>
              </div>

              {/* Pending Queue sidebar */}
              {pendingUsersQuery.data?.items && pendingUsersQuery.data.items.length > 0 && (
                <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>
                      Khách sỉ chờ duyệt ({pendingUsersQuery.data.items.length})
                    </span>
                  </div>
                  
                  <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                    {pendingUsersQuery.data.items.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => {
                          setDetailUserId(user.id);
                          if (user.latest_application && user.customer_type === "wholesale") {
                            setDrawerTab("wholesale");
                          } else {
                            setDrawerTab("info");
                          }
                        }}
                        className="group flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:border-emerald-500 hover:bg-slate-50/50 cursor-pointer transition-all duration-200"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-bold text-xs ${getAvatarBg(
                              user.id
                            )}`}
                          >
                            {getInitials(user.full_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">{user.full_name}</p>
                            <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                            {(user.latest_application?.company_name || user.latest_application?.store_name) && (
                              <p className="text-[10px] text-amber-600 font-semibold truncate mt-0.5">
                                🏢 {user.latest_application.store_name || user.latest_application.company_name}
                              </p>
                            )}
                          </div>
                        </div>
                        
                        <button
                          type="button"
                          className="shrink-0 rounded-lg bg-slate-50 text-slate-600 group-hover:bg-emerald-600 group-hover:text-white px-2 py-1 text-[10px] font-bold transition-all border border-slate-100"
                        >
                          Duyệt
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
