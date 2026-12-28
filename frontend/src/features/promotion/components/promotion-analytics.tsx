"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Download,
  Gift,
  Info,
  Layers,
  Percent,
  RefreshCw,
  Search,
  Tag,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";
import { getPromotionAnalyticsReport } from "../api/promotion.api";
import type { PromotionAnalyticsCampaign } from "../types/promotion.types";

const formatMoney = (value: number) =>
  `${Math.round(Number.isFinite(value) ? value : 0).toLocaleString("vi-VN")}đ`;

const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "—";

const PERIOD_OPTIONS = [
  { key: "7", label: "7 ngày" },
  { key: "30", label: "30 ngày" },
  { key: "90", label: "90 ngày" },
  { key: "all", label: "Tất cả" },
] as const;

const PROMO_META: Record<
  string,
  { label: string; icon: typeof Tag; color: string }
> = {
  coupon: { label: "Mã giảm giá", icon: Tag, color: "text-emerald-700 bg-emerald-50" },
  flash_sale: { label: "Flash Sale", icon: Percent, color: "text-amber-700 bg-amber-50" },
  free_shipping: { label: "Freeship", icon: Truck, color: "text-blue-700 bg-blue-50" },
  bundle: { label: "Combo", icon: Layers, color: "text-indigo-700 bg-indigo-50" },
  gift: { label: "Quà tặng", icon: Gift, color: "text-rose-700 bg-rose-50" },
  auto_discount: { label: "Tự động", icon: Percent, color: "text-purple-700 bg-purple-50" },
};

const getCampaignStatusBadge = (c: PromotionAnalyticsCampaign) => {
  if (c.isCurrentlyActive && c.usage_limit > 0 && c.usage_count >= c.usage_limit) {
    return { label: "Hết lượt", className: "bg-rose-50 text-rose-700 border-rose-200" };
  }
  if (c.isCurrentlyActive) {
    return { label: "Đang hoạt động", className: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  if (c.status === "paused" || !c.is_active) {
    return { label: "Tạm dừng", className: "bg-slate-100 text-slate-600 border-slate-200" };
  }
  if (new Date(c.start_date) > new Date()) {
    return { label: "Sắp diễn ra", className: "bg-blue-50 text-blue-700 border-blue-200" };
  }
  return { label: "Đã hết hạn", className: "bg-amber-50 text-amber-700 border-amber-200" };
};

const formatDiscountValue = (c: PromotionAnalyticsCampaign) =>
  c.discount_type === "percentage"
    ? `-${c.discount_value}%`
    : `-${formatMoney(c.discount_value)}`;

export default function PromotionAnalytics() {
  const [period, setPeriod] = useState<(typeof PERIOD_OPTIONS)[number]["key"]>("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "all" | "other">("active");
  const [search, setSearch] = useState("");
  const [trendMetric, setTrendMetric] = useState<"orders" | "revenue" | "cost">("orders");

  const { data: report, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["admin-promotion-analytics", period],
    queryFn: () => getPromotionAnalyticsReport(period),
  });

  const activeCount = useMemo(
    () => (report?.campaigns || []).filter((c) => c.isCurrentlyActive).length,
    [report],
  );
  const otherCount = useMemo(
    () => (report?.campaigns || []).filter((c) => !c.isCurrentlyActive).length,
    [report],
  );

  // If no voucher is currently active, show "all" so the table isn't unexpectedly blank.
  const effectiveStatusFilter =
    statusFilter === "active" && activeCount === 0 && (report?.campaigns.length || 0) > 0
      ? "all"
      : statusFilter;

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (report?.campaigns || []).filter((c) => {
      if (effectiveStatusFilter === "active" && !c.isCurrentlyActive) return false;
      if (effectiveStatusFilter === "other" && c.isCurrentlyActive) return false;
      if (!q) return true;
      return (
        (c.code || "").toLowerCase().includes(q) ||
        (c.name || "").toLowerCase().includes(q)
      );
    });
  }, [report, effectiveStatusFilter, search]);

  const handleExportCsv = () => {
    if (!report) return;
    const headers = [
      "Mã voucher",
      "Tên chương trình",
      "Loại",
      "Trạng thái",
      "Lượt dùng hợp lệ",
      "Tổng lượt ghi nhận",
      "Giới hạn",
      "Tỷ lệ dùng (%)",
      "Đơn hủy",
      "Khách dùng",
      "Doanh thu (trừ ship)",
      "Chi phí giảm giá",
      "AOV",
      "ROI",
      "Hạn dùng",
    ];
    const escape = (v: string | number | null) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const rows = filteredCampaigns.map((c) =>
      [
        c.code || "",
        c.name || "",
        PROMO_META[c.promotion_type]?.label || c.promotion_type,
        getCampaignStatusBadge(c).label,
        c.usedOrders,
        c.usage_count,
        c.usage_limit === 0 ? "Không giới hạn" : c.usage_limit,
        c.usageRate ?? "",
        c.cancelledOrders,
        c.uniqueCustomers,
        c.totalRevenue,
        c.totalCost,
        c.avgOrderValue,
        c.roi,
        formatDate(c.end_date),
      ]
        .map(escape)
        .join(","),
    );
    const csv = "\uFEFF" + [headers.map(escape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao-cao-voucher-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-slate-100 rounded-lg w-1/3" />
        <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-24 bg-slate-100 rounded-2xl" />
          ))}
        </div>
        <div className="h-64 bg-slate-100 rounded-2xl" />
      </div>
    );
  }

  if (isError || !report) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-rose-700">
          Không thể tải báo cáo phân tích hiệu suất khuyến mãi. Vui lòng thử lại hoặc kiểm tra kết nối backend.
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Thử lại
        </button>
      </div>
    );
  }

  const { summary, dailyTrend, alerts } = report;
  const aovDiff =
    summary.avgOrderValueWithoutVoucher > 0 && summary.avgOrderValueWithVoucher > 0
      ? Number(
          (
            ((summary.avgOrderValueWithVoucher - summary.avgOrderValueWithoutVoucher) /
              summary.avgOrderValueWithoutVoucher) *
            100
          ).toFixed(1),
        )
      : null;

  const maxTrendValue = Math.max(
    1,
    ...dailyTrend.map((d) =>
      trendMetric === "orders" ? d.orders : trendMetric === "revenue" ? d.revenue : d.cost,
    ),
  );

  return (
    <div className="space-y-6">
      {/* HEADER + FILTERS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-[#12372d]/10 p-2 text-[#12372d]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
              Báo cáo hiệu năng voucher
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Số liệu tính trực tiếp từ đơn hàng thực tế • Doanh thu đã trừ phí vận chuyển và đơn hủy.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-xl gap-0.5">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriod(opt.key)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  period === opt.key
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Làm mới
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredCampaigns.length === 0}
            className="inline-flex items-center gap-1 rounded-xl bg-[#12372d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a4d3f] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất CSV
          </button>
        </div>
      </div>

      {/* KPI SUMMARY CARDS */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Voucher đang chạy</span>
            <Activity className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-xl font-black text-slate-800">
            {summary.activeVouchers}
            <span className="text-xs font-semibold text-slate-400"> / {summary.totalVouchers}</span>
          </p>
          <p className="text-[10px] text-slate-500 mt-1">Đang có hiệu lực & còn hạn</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Đơn dùng voucher</span>
            <Tag className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-xl font-black text-slate-800">
            {summary.ordersWithVoucher}
            <span className="text-xs font-semibold text-slate-400"> / {summary.totalOrdersAll} đơn</span>
          </p>
          <p className="text-[10px] text-blue-600 mt-1 font-semibold">
            {summary.voucherOrderRate}% tổng đơn hợp lệ
            {summary.cancelledUsageCount > 0 && (
              <span className="text-rose-500 font-medium"> • {summary.cancelledUsageCount} đơn hủy</span>
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Doanh thu (trừ ship)</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-xl font-black text-emerald-700">
            {formatMoney(summary.attributedRevenue)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            Gồm ship: {formatMoney(summary.attributedGrossRevenue)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Chi phí giảm giá</span>
            <Percent className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-xl font-black text-rose-600">{formatMoney(summary.totalCost)}</p>
          <p className="text-[10px] text-slate-500 mt-1">
            Giảm TB thực tế: <strong className="text-slate-700">{summary.avgDiscountRate}%</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">ROI & Khách dùng</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-xl font-black text-indigo-700">
            {summary.totalCost > 0 ? `${summary.roi}x` : "—"}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            <strong className="text-slate-700">{summary.uniqueCustomers}</strong> khách hàng duy nhất
          </p>
        </div>
      </div>

      {/* AOV COMPARISON + ALERTS */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              So sánh giá trị đơn trung bình (AOV)
            </h4>
            {aovDiff !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  aovDiff >= 0
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {aovDiff >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {aovDiff >= 0 ? `+${aovDiff}%` : `${aovDiff}%`}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white border border-slate-100 p-3">
              <p className="text-[11px] text-slate-500">Đơn có voucher</p>
              <p className="text-base font-black text-emerald-700 mt-0.5">
                {formatMoney(summary.avgOrderValueWithVoucher)}
              </p>
            </div>
            <div className="rounded-xl bg-white border border-slate-100 p-3">
              <p className="text-[11px] text-slate-500">Đơn không voucher</p>
              <p className="text-base font-black text-slate-700 mt-0.5">
                {formatMoney(summary.avgOrderValueWithoutVoucher)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Giúp đánh giá voucher có kéo khách mua giỏ lớn hơn không, hay chỉ làm giảm biên lợi nhuận đơn sẵn có.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-4 space-y-2.5">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Cảnh báo cần lưu ý ({alerts.length})
          </h4>
          {alerts.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              Tất cả voucher đang hoạt động đều ổn định, chưa có cảnh báo nào.
            </p>
          ) : (
            <div className="space-y-2 max-h-32 overflow-y-auto pr-1">
              {alerts.map((alert, idx) => {
                const isDanger = alert.severity === "danger";
                const isWarning = alert.severity === "warning";
                return (
                  <div
                    key={`${alert.discount_id}-${alert.type}-${idx}`}
                    className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                      isDanger
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : isWarning
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-blue-100 bg-blue-50/70 text-blue-700"
                    }`}
                  >
                    {isDanger || isWarning ? (
                      <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    ) : (
                      <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    )}
                    <span className="font-medium">{alert.message}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* DAILY TREND CHART */}
      <div className="rounded-2xl border border-slate-100 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Xu hướng sử dụng voucher theo ngày
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Chỉ tính đơn hàng hợp lệ (chưa hủy). Di chuột vào cột để xem chi tiết.
            </p>
          </div>
          <div className="flex bg-slate-100 p-0.5 rounded-lg gap-0.5 text-[11px] font-bold">
            {(
              [
                { key: "orders", label: "Lượt đơn" },
                { key: "revenue", label: "Doanh thu" },
                { key: "cost", label: "Chi phí" },
              ] as const
            ).map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setTrendMetric(m.key)}
                className={`px-2.5 py-1 rounded-md transition ${
                  trendMetric === m.key
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-end gap-1.5 h-32 pt-4">
          {dailyTrend.map((point) => {
            const val =
              trendMetric === "orders"
                ? point.orders
                : trendMetric === "revenue"
                  ? point.revenue
                  : point.cost;
            const heightPct = val > 0 ? Math.max(8, Math.round((val / maxTrendValue) * 100)) : 2;
            const barColor =
              val === 0
                ? "bg-slate-100"
                : trendMetric === "cost"
                  ? "bg-rose-400 hover:bg-rose-500"
                  : trendMetric === "revenue"
                    ? "bg-emerald-500 hover:bg-emerald-600"
                    : "bg-[#12372d] hover:bg-[#1c5243]";
            return (
              <div
                key={point.date}
                className="flex-1 min-w-0 flex flex-col items-center gap-1 h-full justify-end group"
                title={`${point.label}: ${point.orders} đơn • DT ${formatMoney(point.revenue)} • Giảm ${formatMoney(point.cost)}`}
              >
                <div
                  className={`w-full max-w-[32px] rounded-t-md transition-all ${barColor}`}
                  style={{ height: `${heightPct}%` }}
                />
                <span className="text-[9px] text-slate-400 truncate w-full text-center">
                  {point.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* VOUCHER USAGE TABLE */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl gap-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setStatusFilter("active")}
              className={`px-3 py-1.5 rounded-lg transition ${
                effectiveStatusFilter === "active"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Đang hoạt động ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`px-3 py-1.5 rounded-lg transition ${
                effectiveStatusFilter === "all"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Tất cả ({report.campaigns.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("other")}
              className={`px-3 py-1.5 rounded-lg transition ${
                effectiveStatusFilter === "other"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Khác ({otherCount})
            </button>
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã hoặc tên voucher..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#12372d] w-56"
            />
          </div>
        </div>

        {filteredCampaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/40 py-10 text-center text-xs text-slate-400">
            Không có voucher nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-100">
            <table className="w-full min-w-[860px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Voucher</th>
                  <th className="px-3 py-3 text-center">Trạng thái</th>
                  <th className="px-3 py-3">Lượt sử dụng</th>
                  <th className="px-3 py-3 text-center">Khách dùng</th>
                  <th className="px-3 py-3 text-right">Doanh thu (trừ ship)</th>
                  <th className="px-3 py-3 text-right">Chi phí giảm</th>
                  <th className="px-3 py-3 text-right">ROI</th>
                  <th className="px-4 py-3 text-right">Dùng gần nhất / Hạn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredCampaigns.map((c) => {
                  const meta = PROMO_META[c.promotion_type] || PROMO_META.coupon;
                  const IconComp = meta.icon;
                  const badge = getCampaignStatusBadge(c);
                  const barColor =
                    c.usageRate !== null && c.usageRate >= 90
                      ? "bg-rose-500"
                      : c.usageRate !== null && c.usageRate >= 70
                        ? "bg-amber-500"
                        : "bg-emerald-500";

                  return (
                    <tr key={c.discount_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className={`rounded-lg p-2 ${meta.color}`}>
                            <IconComp className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800">
                              {c.code ? (
                                <span className="uppercase">{c.code}</span>
                              ) : (
                                c.name || `#${c.discount_id}`
                              )}
                              <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                {formatDiscountValue(c)}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {c.name || meta.label}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-3 py-3.5 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-bold text-slate-800">
                            {c.usedOrders} đơn
                          </span>
                          <span className="text-slate-500">
                            {c.usage_limit > 0
                              ? `${c.usage_count}/${c.usage_limit} (${c.usageRate}%)`
                              : "Không giới hạn"}
                          </span>
                        </div>
                        {c.usage_limit > 0 && (
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${Math.max(c.usageRate ? 3 : 0, c.usageRate || 0)}%` }}
                            />
                          </div>
                        )}
                        {c.cancelledOrders > 0 && (
                          <p className="text-[10px] text-rose-500 mt-1">
                            +{c.cancelledOrders} đơn đã hủy
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-center font-semibold text-slate-700">
                        {c.uniqueCustomers}
                      </td>

                      <td className="px-3 py-3.5 text-right">
                        <p className="font-bold text-emerald-700">{formatMoney(c.totalRevenue)}</p>
                        {c.usedOrders > 0 && (
                          <p className="text-[10px] text-slate-400">
                            AOV: {formatMoney(c.avgOrderValue)}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-right font-semibold text-rose-600">
                        {formatMoney(c.totalCost)}
                      </td>

                      <td className="px-3 py-3.5 text-right font-bold text-indigo-700">
                        {c.totalCost > 0 ? `${c.roi}x` : "—"}
                      </td>

                      <td className="px-4 py-3.5 text-right text-[11px] text-slate-500">
                        <p>{c.lastUsedAt ? formatDate(c.lastUsedAt) : "Chưa dùng"}</p>
                        <p className="text-[10px] text-slate-400">
                          Hạn: {formatDate(c.end_date)}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
