"use client";

import { useState } from "react";
import Image from "next/image";

type ImageGalleryProps = {
  images: string[];
  name: string;
};

export default function ImageGallery({ images, name }: ImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const displayImages = images && images.length > 0 ? images : ["/file.svg"];

  return (
    <div className="space-y-4">
      {/* Hình ảnh chính */}
      <div className="relative h-96 rounded-lg border border-border bg-muted p-6">
        <Image
          src={displayImages[activeIndex] || "/file.svg"}
          alt={name}
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-contain p-8 transition-all duration-300"
          priority
        />
      </div>

      {/* Danh sách ảnh thu nhỏ (thumbnails) */}
      {displayImages.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {displayImages.map((img, index) => (
            <button
              key={`${img}-${index}`}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={`relative h-20 w-20 flex-shrink-0 cursor-pointer overflow-hidden rounded-lg border bg-muted transition-all ${
                index === activeIndex
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-border hover:border-neutral-400"
              }`}
            >
              <Image
                src={img || "/file.svg"}
                alt={`${name} thumbnail ${index + 1}`}
                fill
                sizes="80px"
                className="object-contain p-2"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
