"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { getCategoryTree } from "@/features/category/api/category.api";
import type { Category } from "@/features/category/types/category.types";

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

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

  // Đọc brands từ URL (?brands=1,2)
  const selectedBrands = searchParams.get("brands") ? searchParams.get("brands")!.split(",").map(Number) : [];
  const minPrice = searchParams.get("min_price") ? Number(searchParams.get("min_price")) : null;
  const maxPrice = searchParams.get("max_price") ? Number(searchParams.get("max_price")) : null;

  useEffect(() => {
    const loadFilters = async () => {
      try {
        const catTree = await getCategoryTree();
        setCategoriesList(catTree);

        const resBrands = await fetch(`${apiBaseUrl}/api/brands`);
        const payloadBrands = await resBrands.json();
        if (payloadBrands.success) {
          setBrandsList(payloadBrands.data || []);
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

  return (
    <aside className="rounded-lg border border-[#f2d7e2] bg-white">
      <div className="space-y-5 p-4">
        {categoriesList.length > 0 && (
          <section className="space-y-3 border-b border-border pb-4">
            <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">Danh mục</h3>
            <div className="space-y-2 text-sm text-neutral-700">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="category"
                  checked={pathname === "/products"}
                  onChange={() => router.push("/products")}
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
                      name="category"
                      checked={isSelected}
                      onChange={() => router.push(`/category/${item.slug}`)}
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
    </aside>
  );
}
