"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Flame, ShieldCheck, Zap } from "lucide-react";
import FlashSaleCountdown from "@/components/shared/flash-sale-countdown";
import { getAuthToken } from "@/lib/auth";

export default function FlashSaleHero({
  totalDeals,
  hasDeals,
}: {
  totalDeals: number;
  hasDeals: boolean;
}) {
  const [isLoggedIn, setIsLoggedIn] = useState(true);

  useEffect(() => {
    setIsLoggedIn(Boolean(getAuthToken()));
  }, []);

  return (
    <section
      aria-labelledby="flash-sale-heading"
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f3d2e] via-[#185943] to-[#1f6a52] p-4 text-white shadow-md sm:p-6 md:p-7"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-rose-500/25 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-10 left-1/3 h-32 w-32 rounded-full bg-amber-400/15 blur-2xl" />

      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-xs">
              <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
              {hasDeals ? "Flash Sale đang diễn ra" : "Ưu đãi định kỳ"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-amber-200">
              <Flame className="h-3.5 w-3.5 text-amber-300" />
              {totalDeals} deal giá sốc
            </span>
          </div>

          <h1
            id="flash-sale-heading"
            className="text-2xl font-extrabold tracking-tight sm:text-3xl"
          >
            Săn Deal Giá Sốc Hôm Nay
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/90 sm:text-sm">
            {isLoggedIn ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                Đã áp dụng giá ưu đãi thành viên
              </span>
            ) : (
              <span>Số lượng có hạn — đặt ngay kẻo hết!</span>
            )}
            <span className="inline-flex items-center gap-1 text-white/80">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              Chính hãng 100%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-black/20 px-4 py-3 backdrop-blur-xs md:flex-col md:items-end md:justify-center">
          <div className="space-y-0.5 md:text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
              Ưu đãi kết thúc sau
            </p>
            <FlashSaleCountdown />
          </div>

          {!isLoggedIn && (
            <Link
              href="/login"
              className="rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[#0f3d2e] shadow-xs transition hover:bg-emerald-50"
            >
              Đăng nhập xem giá sỉ
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
