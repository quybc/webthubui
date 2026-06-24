"use client";

import { useEffect, useState, useRef } from "react";
import { Search, Loader2, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { listPublicProducts } from "@/features/product/api/product.api";
import type { ProductItem } from "@/features/product/types/product.types";

type SearchBarProps = {
  placeholder?: string;
};

export default function SearchBar({
  placeholder = "Tìm mỹ phẩm, đồ gia dụng...",
}: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [results, setResults] = useState<ProductItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Debounce query
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => clearTimeout(handler);
  }, [query]);

  // Fetch results when debounced query changes
  useEffect(() => {
    const fetchResults = async () => {
      const trimmed = debouncedQuery.trim();
      if (trimmed.length < 2) {
        setResults([]);
        setIsOpen(false);
        return;
      }

      setIsLoading(true);
      setIsOpen(true);
      try {
        const payload = await listPublicProducts({ search: trimmed, limit: 5 });
        setResults(payload.items || []);
      } catch (error) {
        console.error("Search error:", error);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchResults();
  }, [debouncedQuery]);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <div className="flex h-11 w-full items-center gap-2 rounded-full border border-border bg-white px-4 transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10">
        {isLoading ? (
          <Loader2 size={18} className="animate-spin text-primary" />
        ) : (
          <Search size={18} className="text-neutral-500" />
        )}
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.trim().length >= 2 && setIsOpen(true)}
          className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-neutral-400"
          placeholder={placeholder}
          aria-label="Tìm kiếm sản phẩm"
          suppressHydrationWarning={true}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
              setIsOpen(false);
            }}
            className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-foreground"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Hiển thị kết quả gợi ý */}
      {isOpen && (
        <div className="absolute top-full left-0 z-50 mt-2 w-full overflow-hidden rounded-xl border border-border bg-white p-2 shadow-lg backdrop-blur-sm">
          {isLoading && results.length === 0 ? (
            <div className="p-4 text-center text-sm text-neutral-500">Đang tìm kiếm...</div>
          ) : results.length > 0 ? (
            <div className="space-y-1">
              {results.map((product) => (
                <Link
                  key={product.id}
                  href={`/products/${product.id}-${product.slug}`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3 rounded-lg p-2 transition hover:bg-neutral-50"
                >
                  <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-md border border-neutral-100 bg-neutral-50">
                    <Image
                      src={product.image || "/file.svg"}
                      alt={product.name}
                      fill
                      sizes="48px"
                      className="object-contain p-1"
                    />
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <h4 className="truncate text-sm font-medium text-foreground">{product.name}</h4>
                    <p className="text-xs text-neutral-500">{product.brand}</p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="text-sm font-bold text-primary">
                        {(product.salePrice || product.price_retail || 0).toLocaleString("vi-VN")}đ
                      </span>
                      {product.salePrice && product.salePrice < product.price_retail && (
                        <span className="text-xs text-neutral-400 line-through">
                          {product.price_retail.toLocaleString("vi-VN")}đ
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-4 text-center text-sm text-neutral-500">
              Không tìm thấy sản phẩm nào cho "{debouncedQuery}"
            </div>
          )}
        </div>
      )}
    </div>
  );
}
