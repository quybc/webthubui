"use client";

import { useState } from "react";
import type { ProductItem } from "@/features/product/types/product.types";
import ProductCard from "@/components/shared/product-card";

type FlashSaleSectionProps = {
  products: ProductItem[];
};

export default function FlashSaleSection({ products }: FlashSaleSectionProps) {
  const [showAll, setShowAll] = useState(false);

  if (products.length === 0) {
    return <p className="text-sm text-neutral-500">Hiện chưa có sản phẩm flash sale.</p>;
  }

  // Trên desktop: Luôn hiển thị tất cả
  // Trên mobile: Mặc định hiển thị 6 sản phẩm, khi click "Xem thêm" hiển thị đầy đủ
  const mobileVisibleCount = 6;
  const displayedProductsMobile = showAll ? products : products.slice(0, mobileVisibleCount);

  return (
    <div className="space-y-4">
      {/* Giao diện Desktop: Lưới 4 cột cân đối */}
      <div className="hidden md:grid md:grid-cols-3 lg:grid-cols-4 md:gap-4">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {/* Giao diện Mobile: Lưới 2 cột xổ xuống dọc */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:hidden">
        {displayedProductsMobile.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {/* Nút Xem thêm trên Mobile */}
      {products.length > mobileVisibleCount && (
        <div className="flex justify-center md:hidden mt-2 pt-2">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="inline-flex items-center gap-2 rounded-full border border-primary px-5 py-2 text-[10px] font-black uppercase tracking-wider text-primary bg-white hover:bg-emerald-50 active:scale-95 transition-all shadow-3xs cursor-pointer"
          >
            {showAll ? "Thu gọn" : `Xem thêm sản phẩm flash sale`}
          </button>
        </div>
      )}
    </div>
  );
}
