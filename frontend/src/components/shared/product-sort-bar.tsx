"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";

export default function ProductSortBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const currentSort = searchParams.get("sort_by") || "popular";

  const updateSort = (sortBy: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort_by", sortBy);
    params.set("page", "1");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-[#fafafa] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-neutral-600">Sắp xếp theo:</span>
        <button
          type="button"
          onClick={() => updateSort("popular")}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
            currentSort === "popular"
              ? "bg-primary text-white"
              : "border border-border bg-white text-neutral-600 hover:bg-neutral-50"
          }`}
        >
          Phổ biến
        </button>
        <button
          type="button"
          onClick={() => updateSort("bestseller")}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
            currentSort === "bestseller"
              ? "bg-primary text-white"
              : "border border-border bg-white text-neutral-600 hover:bg-neutral-50"
          }`}
        >
          Bán chạy
        </button>
        <button
          type="button"
          onClick={() => updateSort("newest")}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
            currentSort === "newest"
              ? "bg-primary text-white"
              : "border border-border bg-white text-neutral-600 hover:bg-neutral-50"
          }`}
        >
          Mới nhất
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm text-neutral-500">Giá:</span>
        <select
          value={currentSort.startsWith("price_") ? currentSort : "default"}
          onChange={(e) => {
            const val = e.target.value;
            if (val === "default") {
              const params = new URLSearchParams(searchParams.toString());
              params.delete("sort_by");
              router.push(`${pathname}?${params.toString()}`);
            } else {
              updateSort(val);
            }
          }}
          className="rounded-md border border-border bg-white px-3 py-1.5 text-sm outline-hidden cursor-pointer"
        >
          <option value="default">Mặc định</option>
          <option value="price_asc">Giá tăng dần</option>
          <option value="price_desc">Giá giảm dần</option>
        </select>
      </div>
    </div>
  );
}
