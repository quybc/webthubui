"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { getCategoryTree } from "@/features/category/api/category.api";
import type { Category } from "@/features/category/types/category.types";
import { api } from "@/lib/axios";

const priceRanges = [
  { label: "Dưới 100.000đ", min: 0, max: 100000 },
  { label: "100.000đ - 500.000đ", min: 100000, max: 500000 },
  { label: "Trên 500.000đ", min: 500000, max: 999999999 },
];

export default function FilterSidebar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [brandsList, setBrandsList] = useState<{ id: number; name: string }[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Đọc brands từ URL (?brands=1,2)
  const selectedBrands = searchParams.get("brands") ? searchParams.get("brands")!.split(",").map(Number) : [];
  const minPrice = searchParams.get("min_price") ? Number(searchParams.get("min_price")) : null;
  const maxPrice = searchParams.get("max_price") ? Number(searchParams.get("max_price")) : null;

  const activeFilterCount =
    selectedBrands.length +
    (minPrice !== null || maxPrice !== null ? 1 : 0) +
    (pathname.startsWith("/category/") ? 1 : 0);

  useEffect(() => {
    const loadFilters = async () => {
      try {
        const catTree = await getCategoryTree();
        setCategoriesList(catTree);

        const res = await api.get("/api/brands");
        if (res.data?.success) {
          setBrandsList(res.data.data || []);
        }
      } catch (error) {
        console.error("Filter sidebar load error:", error);
      }
    };
    loadFilters();
  }, []);

  const updateUrl = (newParams: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(newParams).forEach(([key, value]) => {
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });
    params.set("page", "1"); // Reset về trang 1 khi lọc
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleBrandChange = (brandId: number, checked: boolean) => {
    const next = checked ? [...selectedBrands, brandId] : selectedBrands.filter((id) => id !== brandId);
    updateUrl({ brands: next.length ? next.join(",") : null });
  };

  const handlePriceChange = (min: number, max: number, checked: boolean) => {
    if (checked) {
      updateUrl({ min_price: String(min), max_price: String(max) });
    } else {
      updateUrl({ min_price: null, max_price: null });
    }
  };

  const clearAllFilters = () => {
    router.push("/products");
    setMobileOpen(false);
  };

  const renderFilterSections = (closeOnCategoryClick = false) => (
    <div className="space-y-5 p-4">
      {categoriesList.length > 0 && (
        <section className="space-y-3 border-b border-border pb-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">Danh mục</h3>
          <div className="space-y-2 text-sm text-neutral-700">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name={closeOnCategoryClick ? "category-mobile" : "category"}
                checked={pathname === "/products"}
                onChange={() => {
                  router.push("/products");
                  if (closeOnCategoryClick) setMobileOpen(false);
                }}
                className="h-4 w-4 accent-primary"
              />
              Tất cả sản phẩm
            </label>
            {categoriesList.map((item) => {
              const isSelected = pathname.includes(`/category/${item.slug}`);
              return (
                <label key={item.id} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name={closeOnCategoryClick ? "category-mobile" : "category"}
                    checked={isSelected}
                    onChange={() => {
                      router.push(`/category/${item.slug}`);
                      if (closeOnCategoryClick) setMobileOpen(false);
                    }}
                    className="h-4 w-4 accent-primary"
                  />
                  {item.name}
                </label>
              );
            })}
          </div>
        </section>
      )}

      {brandsList.length > 0 && (
        <section className="space-y-3 border-b border-border pb-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">Thương hiệu</h3>
          <div className="max-h-56 space-y-2 overflow-y-auto text-sm text-neutral-700">
            {brandsList.map((brand) => (
              <label key={brand.id} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={selectedBrands.includes(brand.id)}
                  onChange={(e) => handleBrandChange(brand.id, e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                {brand.name}
              </label>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3 pb-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">Khoảng giá</h3>
        <div className="flex flex-wrap gap-2 text-sm text-neutral-700">
          {priceRanges.map((price) => {
            const checked = minPrice === price.min && maxPrice === price.max;
            return (
              <label
                key={price.label}
                className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 transition ${
                  checked ? "border-primary bg-primary/5 font-semibold text-primary" : "border-border bg-white"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => handlePriceChange(price.min, price.max, e.target.checked)}
                  className="hidden"
                />
                {price.label}
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );

  return (
    <>
      {/* Mobile compact filter bar + quick category pills */}
      <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold shadow-xs transition ${
            activeFilterCount > 0
              ? "border-primary bg-primary text-white"
              : "border-border bg-white text-foreground"
          }`}
        >
          <SlidersHorizontal size={14} />
          <span>Bộ lọc</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold text-primary">
              {activeFilterCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => router.push("/products")}
          className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
            pathname === "/products"
              ? "border-primary bg-emerald-50 text-primary"
              : "border-border bg-white text-neutral-700"
          }`}
        >
          Tất cả
        </button>

        {categoriesList.map((item) => {
          const isSelected = pathname.includes(`/category/${item.slug}`);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => router.push(`/category/${item.slug}`)}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                isSelected
                  ? "border-primary bg-emerald-50 text-primary"
                  : "border-border bg-white text-neutral-700"
              }`}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      {/* Mobile slide-up filter drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="flex max-h-[82vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={16} className="text-primary" />
                <h2 className="text-sm font-bold text-foreground">Bộ lọc sản phẩm</h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100"
                aria-label="Đóng bộ lọc"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">{renderFilterSections(true)}</div>

            <div className="flex items-center gap-2 border-t border-border bg-neutral-50 p-3">
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-white py-2.5 text-xs font-semibold text-neutral-700"
              >
                <RotateCcw size={14} />
                Đặt lại
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-bold text-white"
              >
                Xem kết quả
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden rounded-lg border border-[#f2d7e2] bg-white lg:block">
        {renderFilterSections(false)}
      </aside>
    </>
  );
}
