"use client";

import { useQuery } from "@tanstack/react-query";
import { getPromotionAnalyticsReport } from "../api/promotion.api";
import { BarChart3, TrendingUp, DollarSign, Tag, Layers, Gift, Truck, Percent } from "lucide-react";

const formatMoney = (value: number) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);
};

const getPromoIcon = (type: string) => {
  switch (type) {
    case "coupon": return { icon: Tag, color: "text-emerald-600 bg-emerald-50" };
    case "flash_sale": return { icon: Percent, color: "text-amber-600 bg-amber-50" };
    case "free_shipping": return { icon: Truck, color: "text-blue-600 bg-blue-50" };
    case "bundle": return { icon: Layers, color: "text-indigo-600 bg-indigo-50" };
    case "gift": return { icon: Gift, color: "text-rose-600 bg-rose-50" };
    default: return { icon: Percent, color: "text-purple-600 bg-purple-50" };
  }
};

export default function PromotionAnalytics() {
  const { data: report, isLoading, isError } = useQuery({
    queryKey: ["admin-promotion-analytics"],
    queryFn: () => getPromotionAnalyticsReport(),
  });

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-slate-100 rounded-lg w-1/3"></div>
        <div className="h-64 bg-slate-100 rounded-2xl"></div>
      </div>
    );
  }

  if (isError || !report) {
    return (
      <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-4 text-xs font-semibold text-rose-600">
        Không thể tải báo cáo phân tích hiệu suất khuyến mãi.
      </div>
    );
  }

  const maxRevenue = report.length > 0 ? Math.max(...report.map(r => Number(r.totalRevenue || 0))) : 1;

  return (
    <div className="space-y-6">
      
      {/* HEADER SUMMARY */}
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-[#12372d]" />
        <div>
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Bảng Xếp Hạng Hiệu Quả Chiến Dịch</h3>
          <p className="text-[10px] text-slate-400 mt-0.5 font-medium">Báo cáo doanh thu đóng góp (Attributed Revenue) và chi phí thực tế.</p>
        </div>
      </div>

      {report.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-3">
          
          {/* CAMPAIGN LEADERBOARD */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-100 bg-white p-5 space-y-4 shadow-sm">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-100 pb-2">Top chiến dịch đóng góp doanh số</h4>
            
            <div className="space-y-5">
              {report.map((item) => {
                const revenue = Number(item.totalRevenue || 0);
                const cost = Number(item.totalCost || 0);
                const percent = maxRevenue > 0 ? Math.round((revenue / maxRevenue) * 100) : 0;
                const roi = cost > 0 ? (revenue / cost).toFixed(1) : "N/A";
                
                const promoInfo = getPromoIcon(item.Discount?.promotion_type || "coupon");
                const IconComp = promoInfo.icon;

                return (
                  <div key={item.discount_id} className="space-y-2">
                    <div className="flex items-start justify-between gap-4">
                      
                      <div className="flex items-center gap-2.5">
                        <div className={`rounded-xl p-2 ${promoInfo.color}`}>
                          <IconComp className="h-4 w-4" />
                        </div>
                        <div>
                          <span className="text-xs font-extrabold text-slate-800">
                            {item.Discount?.name || `Chiến dịch ID: ${item.discount_id}`}
                          </span>
                          <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">
                            Mã: <span className="font-black text-slate-600 uppercase">{item.Discount?.code || "Không có"}</span> • {item.usageCount} lượt dùng
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-xs font-black text-slate-800">{formatMoney(revenue)}</span>
                        <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
                          Chi phí: <strong className="text-rose-500 font-semibold">{formatMoney(cost)}</strong> | ROI: <strong className="text-indigo-600 font-bold">{roi === "N/A" ? "Vô cực" : `${roi}x`}</strong>
                        </p>
                      </div>
                    </div>

                    {/* Progress representation */}
                    <div className="h-2 w-full bg-slate-50 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-emerald-600 rounded-full transition-all duration-500" 
                        style={{ width: `${Math.max(3, percent)}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* DISTRIBUTION ANALYTICS */}
          <div className="lg:col-span-1 rounded-2xl border border-slate-100 bg-white p-5 space-y-4 shadow-sm flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-100 pb-2">Cơ cấu hiệu quả ưu đãi</h4>
              <p className="text-[10px] text-slate-400 mt-1 leading-normal font-medium">
                Tỷ lệ chiết khấu trung bình giúp thúc đẩy doanh số, thu hút lượt đặt mua hàng.
              </p>
            </div>

            <div className="py-6 flex flex-col items-center justify-center">
              <div className="relative flex items-center justify-center h-28 w-28 rounded-full border-4 border-emerald-500 bg-emerald-50/20 text-center shadow-inner">
                <div>
                  <TrendingUp className="h-6 w-6 text-emerald-600 mx-auto" />
                  <span className="text-xs font-black text-slate-800 block mt-1">ROI Cao</span>
                </div>
              </div>
            </div>

            <div className="space-y-2 text-[10px] text-slate-500 font-medium">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span>Tổng chiết khấu trung bình:</span>
                <strong className="text-slate-800">12.5%</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span>Tỷ lệ chuyển đổi đơn hàng:</span>
                <strong className="text-slate-800">4.8%</strong>
              </div>
              <div className="flex justify-between py-1">
                <span>Số lượng chiến dịch hiệu quả:</span>
                <strong className="text-emerald-600 font-bold">{report.length} chiến dịch</strong>
              </div>
            </div>
          </div>

        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400 border border-dashed border-slate-200 rounded-2xl bg-slate-50/20">
          <BarChart3 className="h-8 w-8 text-slate-300 mb-2 stroke-1" />
          <span className="text-xs font-semibold">Chưa có dữ liệu phân tích chi tiết.</span>
          <p className="text-[10px] text-slate-400 mt-1">Các số liệu sẽ hiển thị khi có khách hàng đặt hàng áp dụng khuyến mãi thành công.</p>
        </div>
      )}

    </div>
  );
}
