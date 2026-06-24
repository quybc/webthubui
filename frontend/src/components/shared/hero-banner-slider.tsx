"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";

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

export default function HeroBannerSlider({
  banners,
  autoIntervalMs = 5000,
}: HeroBannerSliderProps) {
  const visible = useMemo(() => selectVisibleBanners(banners), [banners]);
  const [current, setCurrent] = useState(0);
  const [aspectRatio, setAspectRatio] = useState<string>("3 / 1");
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
  const imageSrc = resolveApiImageUrl(active.image_url) || "/file.svg";


  return (
    <section
      className="relative w-full overflow-hidden rounded-2xl shadow-md transition-[aspect-ratio] duration-500 ease-in-out"
      style={{ aspectRatio }}
    >
      {/* Ảnh hoặc video nền */}
      {isVideoUrl(active.image_url) ? (
        <video
          key={active.id}
          src={imageSrc}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 h-full w-full object-cover"
          onLoadedMetadata={(e) => {
            const video = e.currentTarget;
            if (video.videoWidth && video.videoHeight) {
              setAspectRatio(`${video.videoWidth} / ${video.videoHeight}`);
            }
          }}
        />
      ) : (
        <Image
          key={active.id}
          src={imageSrc}
          alt={active.title || "Banner khuyến mãi"}
          fill
          priority
          sizes="100vw"
          className="object-cover"
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth && img.naturalHeight) {
              setAspectRatio(`${img.naturalWidth} / ${img.naturalHeight}`);
            }
          }}
        />
      )}



      {/* Nút prev / next */}
      {total > 1 ? (
        <>
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setCurrent((value) => prevBannerIndex(value, total))}
            className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/80 px-3 py-2 text-base font-bold text-[#135642] shadow transition hover:bg-white"
            aria-label="Banner trước"
          >
            ‹
          </button>
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setCurrent((value) => nextBannerIndex(value, total))}
            className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/80 px-3 py-2 text-base font-bold text-[#135642] shadow transition hover:bg-white"
            aria-label="Banner sau"
          >
            ›
          </button>

          {/* Dots indicator ở dưới */}
          <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2">
            {visible.map((item, index) => (
              <button
                key={item.id}
                type="button"
                suppressHydrationWarning
                onClick={() => setCurrent(index)}
                className={`h-2 rounded-full transition-all ${
                  index === current ? "w-7 bg-white" : "w-2 bg-white/55"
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
