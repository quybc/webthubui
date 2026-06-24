"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listWholesaleApplications
} from "../api/admin.api";
import WholesaleApplicationDetail from "./wholesale-application-detail";
import type { WholesaleApplication } from "../types/admin.types";
import {
  Building,
  User,
  MapPin,
  Search,
  Check,
  X,
  ShieldAlert,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  ClipboardList
} from "lucide-react";

const LIMIT = 10;

const formatDate = (value?: string) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);
};

export default function WholesaleVerificationPanel() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"pending" | "info_requested" | "approved" | "rejected">("pending");
  const [page, setPage] = useState(1);
  const [selectedApp, setSelectedApp] = useState<WholesaleApplication | null>(null);

  const queryParams = useMemo(() => ({
    page,
    limit: LIMIT,
    search,
    status: activeTab,
  }), [page, search, activeTab]);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-wholesale-applications-list", queryParams],
    queryFn: () => listWholesaleApplications(queryParams),
  });



  const items = data?.items || [];
  const pagination = data?.pagination;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-[#1f6a52]" />
            Phê Duyệt Hồ Sơ Khách Sỉ B2B
          </h2>
          <p className="text-xs text-slate-500">
            Xem xét thông tin doanh nghiệp, xác thực Gmail và phê duyệt tài khoản khách sỉ.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        {/* Main Applications List */}
        <article className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm xl:col-span-3">
          {/* Tabs */}
          <div className="flex border-b border-slate-100 overflow-x-auto">
            {(["pending", "info_requested", "approved", "rejected"] as const).map((tab) => {
              const isActive = activeTab === tab;
              const labels = {
                pending: "Hồ sơ chờ duyệt",
                info_requested: "Cần bổ sung thông tin",
                approved: "Đã phê duyệt",
                rejected: "Bị từ chối",
              };
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab);
                    setPage(1);
                    setSelectedApp(null);
                  }}
                  className={`border-b-2 px-5 py-3 text-xs font-bold uppercase tracking-wider shrink-0 transition-all ${
                    isActive
                      ? "border-[#1f6a52] text-[#1f6a52]"
                      : "border-transparent text-slate-400 hover:text-slate-700"
                  }`}
                >
                  {labels[tab]}
                </button>
              );
            })}
          </div>

          {/* Search bar */}
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Tìm kiếm theo tên cửa hàng, người đại diện, email..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-xs font-medium placeholder-slate-400 outline-none transition-all focus:border-[#12372d] focus:ring-1 focus:ring-[#e9f4f0]"
            />
          </div>

          {/* Data Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full border-collapse text-left text-xs text-slate-500">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-700 uppercase tracking-wider border-b">
                <tr>
                  <th className="px-4 py-3">Mã hồ sơ</th>
                  <th className="px-4 py-3">Cửa hàng</th>
                  <th className="px-4 py-3">Người đại diện</th>
                  <th className="px-4 py-3">Địa điểm</th>
                  <th className="px-4 py-3">Thời gian nộp</th>
                  <th className="px-4 py-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs font-medium text-slate-400">
                      Đang tải danh sách hồ sơ...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs font-medium text-slate-400">
                      Không tìm thấy hồ sơ nào.
                    </td>
                  </tr>
                ) : (
                  items.map((app) => (
                    <tr
                      key={app.id}
                      onClick={() => setSelectedApp(app)}
                      className={`cursor-pointer hover:bg-slate-50 transition-all ${
                        selectedApp?.id === app.id ? "bg-[#f8faf9]" : ""
                      }`}
                    >
                      <td className="px-4 py-4 font-semibold text-slate-900">
                        #{app.id}
                      </td>
                      <td className="px-4 py-4">
                        <div>
                          <p className="font-bold text-slate-900">{app.store_name || app.company_name}</p>
                          {app.business_type && <p className="text-[10px] text-slate-400">{app.business_type}</p>}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div>
                          <p className="font-semibold text-slate-800">{app.rep_name}</p>
                          <p className="text-[10px] text-slate-400">{app.rep_phone}</p>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-medium text-slate-600">
                        {app.province || "Chưa chọn"}
                      </td>
                      <td className="px-4 py-4 font-medium text-slate-500">
                        {formatDate(app.created_at)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <button
                          type="button"
                          className="rounded-lg bg-[#eef4f2] text-[#1f6a52] hover:bg-[#1f6a52] hover:text-white px-2.5 py-1 text-[10px] font-bold transition-all border border-[#d2ece2]"
                        >
                          Xem hồ sơ
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-[11px] font-semibold text-slate-400">
              Trang {page} / {pagination?.totalPages || 1} (Tổng cộng {pagination?.total || 0} hồ sơ)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!pagination || page <= 1}
                onClick={() => setPage((v) => Math.max(1, v - 1))}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Trước
              </button>
              <button
                type="button"
                disabled={!pagination || page >= pagination.totalPages}
                onClick={() => setPage((v) => v + 1)}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:opacity-40"
              >
                Sau
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </article>

        {/* Detailed Application Sidebar Drawer */}
        <aside className="xl:col-span-1">
          {selectedApp ? (
            <div className="sticky top-4 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b pb-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Chi Tiết Hồ Sơ Duyệt Sỉ</span>
                <button
                  onClick={() => setSelectedApp(null)}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 max-h-[620px] overflow-y-auto pr-1">
                <WholesaleApplicationDetail
                  application={selectedApp}
                  onSuccess={() => setSelectedApp(null)}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-12 text-center text-xs text-slate-400 shadow-sm space-y-2">
              <ClipboardList className="h-8 w-8 text-slate-300 mx-auto" />
              <p>Chọn một hồ sơ đăng ký để xem thông tin chi tiết.</p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
