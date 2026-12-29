"use client";

import { useState } from "react";
import type { ProductItem } from "@/features/product/types/product.types";
import ProductCard from "@/components/shared/product-card";

type NewProductsSectionProps = {
  products: ProductItem[];
};

export default function NewProductsSection({ products }: NewProductsSectionProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 12;
  const totalPages = Math.ceil(products.length / ITEMS_PER_PAGE);

  const displayedProducts = products.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    // Cuộn nhẹ lên phần đầu của danh sách sản phẩm mới khi chuyển trang
    const element = document.getElementById("new-products-heading");
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (products.length === 0) {
    return <p className="text-sm text-neutral-500 text-center py-6">Hiện chưa có sản phẩm mới nào.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-4">
        {displayedProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-6 pt-4 border-t border-[#e2e8f0]">
          <button
            suppressHydrationWarning
            type="button"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-neutral-600 shadow-3xs transition hover:bg-neutral-50 active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            Trước
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
            const isActive = page === currentPage;
            return (
              <button
                suppressHydrationWarning
                key={page}
                type="button"
                onClick={() => handlePageChange(page)}
                className={`flex h-8.5 w-8.5 items-center justify-center rounded-lg text-xs font-bold transition shadow-3xs active:scale-95 cursor-pointer ${
                  isActive
                    ? "bg-primary text-white"
                    : "border border-border bg-white text-neutral-600 hover:bg-neutral-50"
                }`}
              >
                {page}
              </button>
            );
          })}

          <button
            suppressHydrationWarning
            type="button"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
            className="rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-neutral-600 shadow-3xs transition hover:bg-neutral-50 active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            Sau
          </button>
        </div>
      )}
    </div>
  );
}
