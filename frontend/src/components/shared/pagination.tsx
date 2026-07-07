"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";

type PaginationProps = {
  currentPage?: number;
  totalPages?: number;
};

export default function Pagination({
  currentPage = 1,
  totalPages = 1,
}: PaginationProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  if (totalPages <= 1) return null; // Ẩn phân trang nếu chỉ có 1 trang

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(page));
    router.push(`${pathname}?${params.toString()}`);
  };

  // Tạo mảng các số trang cần hiển thị
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <div className="flex items-center justify-end gap-1.5 py-4">
      <button
        type="button"
        onClick={() => handlePageChange(currentPage - 1)}
        className="rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-neutral-600 shadow-3xs transition hover:bg-neutral-50 active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
        disabled={currentPage <= 1}
      >
        Trước
      </button>

      {pages.map((page) => {
        const isActive = page === currentPage;
        return (
          <button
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
        type="button"
        onClick={() => handlePageChange(currentPage + 1)}
        className="rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-neutral-600 shadow-3xs transition hover:bg-neutral-50 active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
        disabled={currentPage >= totalPages}
      >
        Sau
      </button>
    </div>
  );
}
