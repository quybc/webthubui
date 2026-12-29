"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";

type ImageGalleryProps = {
  images: string[];
  name: string;
  isOutOfStock?: boolean;
};

const isPlaceholderPath = (src?: string | null) => {
  const clean = String(src || "").trim();
  return !clean || clean === "/file.svg" || clean === "/globe.svg" || clean === "/window.svg";
};

export default function ImageGallery({ images, name, isOutOfStock = false }: ImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedMap, setFailedMap] = useState<Record<number, boolean>>({});
  const realImages = (images || []).filter((img) => !isPlaceholderPath(img));
  const currentImg = realImages[activeIndex];
  const showReal = Boolean(currentImg) && !failedMap[activeIndex];

  return (
    <div className="space-y-3">
      {/* Hình ảnh chính 1:1 */}
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#dbe7e4] bg-[#f4f8f6]">
        {showReal ? (
          <Image
            src={currentImg}
            alt={name}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover transition-all duration-300"
            onError={() => setFailedMap((prev) => ({ ...prev, [activeIndex]: true }))}
            priority
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#eef6f3] to-[#e3efe9] p-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/85 text-[#1f6a52] shadow-xs">
              <ImageIcon size={30} strokeWidth={1.75} />
            </div>
            <span className="text-xs font-semibold text-[#5f7d73]">Chưa có hình ảnh sản phẩm</span>
          </div>
        )}

        {isOutOfStock ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/35">
            <span className="rounded-full border-2 border-white/60 bg-neutral-900/85 px-6 py-2.5 text-sm font-extrabold uppercase tracking-widest text-white shadow-lg backdrop-blur-2xs">
              Hết hàng
            </span>
          </div>
        ) : null}
      </div>

      {/* Danh sách ảnh thu nhỏ (thumbnails) */}
      {realImages.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {realImages.map((img, index) => (
            <button
              key={`${img}-${index}`}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={`relative h-18 w-18 flex-shrink-0 cursor-pointer overflow-hidden rounded-xl border bg-[#f4f8f6] transition-all ${
                index === activeIndex
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-border hover:border-neutral-400"
              }`}
            >
              <Image
                src={img}
                alt={`${name} thumbnail ${index + 1}`}
                fill
                sizes="72px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
