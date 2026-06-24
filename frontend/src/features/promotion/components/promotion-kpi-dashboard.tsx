"use client";

import { useQuery } from "@tanstack/react-query";
import { getPromotionKPIs } from "../api/promotion.api";
import { DollarSign, ShoppingBag, Percent, TrendingUp, Activity } from "lucide-react";

const formatMoney = (value: number) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);
};

export default function PromotionKpiDashboard() {
  const { data: stats, isLoading, isError } = useQuery({
    queryKey: ["admin-promotion-kpis"],
    queryFn: () => getPromotionKPIs(),
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="animate-pulse rounded-2xl border border-slate-100 bg-white p-4 h-24"></div>
        ))}
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-4 text-xs font-semibold text-rose-600">
        Không thể tải dữ liệu chỉ số hiệu năng (KPI).
      </div>
    );
  }

  return (
    <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
      {/* Attributed Revenue */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-[10px] font-bold uppercase tracking-wider">Doanh thu đóng góp</span>
          <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
            <DollarSign className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-lg font-black text-slate-800">{formatMoney(stats.attributedRevenue)}</p>
        <p className="text-[10px] text-emerald-600 mt-1 font-medium flex items-center gap-0.5">
          <TrendingUp className="h-3 w-3" /> Doanh thu từ đơn áp dụng
        </p>
        <div className="absolute bottom-0 left-0 h-1 w-full bg-emerald-500"></div>
      </div>

      {/* Attributed Orders */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-[10px] font-bold uppercase tracking-wider">Lượt đơn áp dụng</span>
          <div className="rounded-lg bg-blue-50 p-1.5 text-blue-600">
            <ShoppingBag className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-lg font-black text-slate-800">{stats.totalUsage.toLocaleString("vi-VN")} đơn</p>
        <p className="text-[10px] text-slate-400 mt-1 font-medium">Tổng lượt sử dụng mã</p>
        <div className="absolute bottom-0 left-0 h-1 w-full bg-blue-500"></div>
      </div>

      {/* Discount Cost */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-[10px] font-bold uppercase tracking-wider">Chi phí giảm giá</span>
          <div className="rounded-lg bg-rose-50 p-1.5 text-rose-600">
            <Percent className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-lg font-black text-slate-800">{formatMoney(stats.totalCost)}</p>
        <p className="text-[10px] text-slate-400 mt-1 font-medium">Tổng chi phí khuyến mãi</p>
        <div className="absolute bottom-0 left-0 h-1 w-full bg-rose-500"></div>
      </div>

      {/* ROI */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-[10px] font-bold uppercase tracking-wider">Hiệu suất ROI</span>
          <div className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600">
            <TrendingUp className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-lg font-black text-slate-800">{stats.roi}x</p>
        <p className="text-[10px] text-slate-400 mt-1 font-medium">Doanh thu / Chi phí chiết khấu</p>
        <div className="absolute bottom-0 left-0 h-1 w-full bg-indigo-500"></div>
      </div>

      {/* Active Campaigns */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-[10px] font-bold uppercase tracking-wider">Chiến dịch chạy</span>
          <div className="rounded-lg bg-amber-50 p-1.5 text-amber-600">
            <Activity className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-2 text-lg font-black text-slate-800">{stats.activeCampaigns} chiến dịch</p>
        <p className="text-[10px] text-slate-400 mt-1 font-medium">Đang có hiệu lực</p>
        <div className="absolute bottom-0 left-0 h-1 w-full bg-amber-500"></div>
      </div>
    </div>
  );
}
