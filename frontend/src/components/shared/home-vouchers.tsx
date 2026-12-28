"use client";

import { useEffect, useState } from "react";
import { Ticket } from "lucide-react";
import type { Promotion } from "@/features/promotion/types/promotion.types";
import { listPublicDiscounts } from "@/features/promotion/api/promotion.api";

export default function HomeVouchers() {
  const [vouchers, setVouchers] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedCodes, setSavedCodes] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("saved_vouchers");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedCodes(parsed);
      }
    } catch {}
  }, []);

  const handleSaveVoucher = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setSavedCodes((prev) => {
      if (prev.includes(code)) return prev;
      const next = [...prev, code];
      try {
        localStorage.setItem("saved_vouchers", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const load = async () => {
      try {
        const data = await listPublicDiscounts();
        setVouchers(data);
      } catch (err) {
        console.error("Lỗi tải vouchers:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const formatVND = (v: number) => v.toLocaleString("vi-VN") + "đ";

  const vouchersOnly = vouchers.filter(
    (v) =>
      v.promotion_type === "coupon" ||
      v.promotion_type === "free_shipping" ||
      v.promotion_type === "auto_discount"
  );

  if (loading) return <div className="animate-pulse h-24 bg-zinc-100 rounded-xl" />;
  if (vouchersOnly.length === 0) return null;

  return (
    <section className="container-shop py-4 overflow-hidden">
      <div className="flex items-center gap-2 border-l-4 border-primary pl-3 mb-4">
        <h2 className="text-lg font-extrabold uppercase tracking-wide text-primary">
          Voucher khuyến mãi
        </h2>
      </div>
      
      <div className="flex gap-4 overflow-x-auto pb-4 pt-1 snap-x snap-mandatory no-scrollbar md:grid md:grid-cols-2 md:overflow-x-visible md:pb-0">
        {vouchersOnly.map((v) => {
          const isFreeShip = v.promotion_type === "free_shipping";
          const isAuto = v.auto_apply;
          const tagLabel = isFreeShip ? "Freeship" : isAuto ? "Tự Động" : "Voucher";
          const tagBg = isFreeShip 
            ? "bg-blue-50 text-blue-700 border-blue-100" 
            : isAuto 
              ? "bg-amber-50 text-amber-700 border-amber-100" 
              : "bg-emerald-50 text-[#1f6a52] border-emerald-100";
          const tagIcon = isFreeShip ? "🚚" : isAuto ? "⚡" : "🎫";

          return (
            <article 
              key={v.id} 
              className="relative flex w-[300px] min-w-[300px] shrink-0 snap-start justify-between rounded-2xl border border-primary/20 bg-white p-4 shadow-sm transition hover:shadow-md md:w-auto md:min-w-0 md:shrink"
            >
              {/* Notches for ticket effect */}
              <div className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-background border-r border-primary/20"></div>
              <div className="absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-background border-l border-primary/20"></div>

              <div className="flex flex-1 items-center gap-3 pl-1.5 min-w-0">
                {/* Left ticket icon */}
                <div className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border text-center font-bold ${tagBg}`}>
                  <span className="text-xl leading-none">{tagIcon}</span>
                  <span className="text-[7.5px] uppercase mt-0.5 tracking-wider font-extrabold">{tagLabel}</span>
                </div>

                {/* Middle details */}
                <div className="flex-1 min-w-0 space-y-0.5">
                  <h3 className="text-xs font-black text-[#113d2b] truncate" title={v.name || ""}>
                    {v.name || "Khuyến mãi"}
                  </h3>
                  
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-base font-black text-primary">
                      {v.discount_type === "percentage" 
                        ? `${v.discount_value}%` 
                        : `${v.discount_value >= 1000 ? v.discount_value / 1000 + "K" : formatVND(v.discount_value)}`}
                    </span>
                    <span className="text-[10px] font-bold text-neutral-400">
                      {v.min_order_amount > 0 
                        ? `Đơn từ ${v.min_order_amount / 1000}k` 
                        : "Đơn từ 0đ"}
                    </span>
                  </div>
                  
                  <p className="text-[10px] text-neutral-400 font-semibold truncate" title={v.description || ""}>
                    {v.description || "Ưu đãi đặc biệt từ cửa hàng"}
                  </p>
                </div>
              </div>

              {/* Right side copy button */}
              <div className="flex items-center pl-3 border-l border-dashed border-neutral-200">
                {(() => {
                  const isSaved = savedCodes.includes(v.code);
                  return (
                    <button
                      type="button"
                      onClick={() => handleSaveVoucher(v.code)}
                      className={`rounded-xl px-3.5 py-2 text-[10px] font-black transition whitespace-nowrap ${
                        isSaved
                          ? "border border-primary/40 bg-emerald-50 text-primary"
                          : "bg-primary text-white hover:bg-[#12372d]"
                      }`}
                    >
                      {isSaved ? "ĐÃ LƯU" : "LƯU MÃ"}
                    </button>
                  );
                })()}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
