"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Sparkles } from "lucide-react";

import type { BannerItem } from "@/features/admin/types/admin.types";
import {
  nextBannerIndex,
  prevBannerIndex,
  selectVisibleBanners,
  isVideoUrl,
} from "@/features/banner/banner.contract";
import { resolveApiImageUrl } from "@/lib/utils";

type HeroBannerSliderProps = {
  banners: BannerItem[];
  autoIntervalMs?: number;
};

const isDefaultSvgPlaceholder = (url?: string | null) => {
  const clean = String(url || "").trim();
  return !clean || clean === "/file.svg" || clean === "/globe.svg" || clean === "/window.svg";
};

export default function HeroBannerSlider({
  banners,
  autoIntervalMs = 5000,
}: HeroBannerSliderProps) {
  const visible = useMemo(() => selectVisibleBanners(banners), [banners]);
  const [current, setCurrent] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<number, boolean>>({});
  const total = visible.length;

  useEffect(() => {
    setCurrent(0);
  }, [total]);

  useEffect(() => {
    if (total <= 1) return;
    const timer = window.setInterval(() => {
      setCurrent((value) => nextBannerIndex(value, total));
    }, autoIntervalMs);
    return () => window.clearInterval(timer);
  }, [autoIntervalMs, total]);

  if (!total) return null;
  const active = visible[current];
  const rawUrl = String(active.image_url || "").trim();
  const resolvedSrc = rawUrl.startsWith("/uploads") ? resolveApiImageUrl(rawUrl) : rawUrl;
  const hasRealMedia = Boolean(resolvedSrc) && !isDefaultSvgPlaceholder(active.image_url) && !failedIds[active.id];

  const handleBannerClick = () => {
    const target = active.cta_link?.trim();
    if (!target || target === "#flash-sale") {
      document.getElementById("flash-sale")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (target.startsWith("http")) {
      window.open(target, "_blank", "noopener,noreferrer");
      return;
    }
    window.location.href = target;
  };

  return (
    <section className="relative w-full overflow-hidden rounded-2xl bg-[#134e3b] shadow-sm aspect-[2.5/1]">
      {hasRealMedia ? (
        isVideoUrl(active.image_url) ? (
          <video
            key={active.id}
            src={resolvedSrc}
            autoPlay
            loop
            muted
            playsInline
            onClick={handleBannerClick}
            onError={() => setFailedIds((prev) => ({ ...prev, [active.id]: true }))}
            className="absolute inset-0 h-full w-full cursor-pointer object-cover"
          />
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={handleBannerClick}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") handleBannerClick();
            }}
            aria-label={active.title || "Xem Flash Sale"}
            className="absolute inset-0 cursor-pointer"
          >
            <Image
              key={active.id}
              src={resolvedSrc}
              alt={active.title || "Banner khuyến mãi"}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 1200px"
              onError={() => setFailedIds((prev) => ({ ...prev, [active.id]: true }))}
              className="object-cover"
            />
          </div>
        )
      ) : (
        <div className="absolute inset-0 flex flex-col justify-center bg-gradient-to-r from-[#113d2e] via-[#1b5e47] to-[#2a7c60] px-6 py-5 text-white sm:px-12 md:px-16">
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl sm:h-64 sm:w-64" />
          <div className="relative z-10 max-w-xl space-y-1.5 sm:space-y-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-100 sm:text-xs">
              <Sparkles size={12} />
              Shop Thu Bùi
            </span>
            <h2 className="line-clamp-2 text-lg font-extrabold leading-snug sm:text-2xl md:text-3xl">
              {active.title || "Mỹ phẩm & Đồ gia dụng chính hãng"}
            </h2>
            {active.subtitle ? (
              <p className="line-clamp-2 text-xs text-emerald-100/90 sm:text-sm md:text-base">
                {active.subtitle}
              </p>
            ) : null}
            {active.cta_text ? (
              <div className="pt-1 sm:pt-2">
                <Link
                  href={active.cta_link || "/products"}
                  className="inline-flex items-center rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#134e3b] shadow-sm transition hover:bg-emerald-50 sm:px-5 sm:py-2 sm:text-sm"
                >
                  {active.cta_text}
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Nút prev / next */}
      {total > 1 ? (
        <>
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setCurrent((value) => prevBannerIndex(value, total))}
            className="absolute left-2 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-sm font-bold text-[#135642] shadow transition hover:bg-white sm:left-3 sm:h-9 sm:w-9 sm:text-base"
            aria-label="Banner trước"
          >
            ‹
          </button>
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setCurrent((value) => nextBannerIndex(value, total))}
            className="absolute right-2 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-sm font-bold text-[#135642] shadow transition hover:bg-white sm:right-3 sm:h-9 sm:w-9 sm:text-base"
            aria-label="Banner sau"
          >
            ›
          </button>

          {/* Dots indicator ở dưới */}
          <div className="absolute bottom-2.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-3.5 sm:gap-2">
            {visible.map((item, index) => (
              <button
                key={item.id}
                type="button"
                suppressHydrationWarning
                onClick={() => setCurrent(index)}
                className={`h-1.5 rounded-full transition-all sm:h-2 ${
                  index === current ? "w-5 bg-white sm:w-7" : "w-1.5 bg-white/55 sm:w-2"
                }`}
                aria-label={`Chuyển tới banner ${index + 1}`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
