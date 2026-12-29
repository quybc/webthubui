"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { AdminBrand } from "@/features/admin/types/admin.types";
import { listPublicBrands } from "@/features/admin/api/admin.api";

export default function HomeBrands() {
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await listPublicBrands();
        setBrands(data.filter((b) => b.is_active !== false));
      } catch (err) {
        console.error("Lỗi tải thương hiệu:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const resolveImage = (src: string) => {
    if (!src) return "/file.svg";
    if (src.startsWith("http")) return src;
    const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
    return `${apiBaseUrl}${src.startsWith("/") ? "" : "/"}${src}`;
  };

  if (loading) return <div className="hidden md:block animate-pulse h-24 bg-zinc-100 rounded-xl" />;
  if (brands.length === 0) return null;

  return (
    <section className="hidden md:block container-shop py-6">
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
        <h2 className="section-title mb-4 text-lg font-bold text-foreground">Thương hiệu nổi bật</h2>
        
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {brands.map((brand) => (
            <Link
              key={brand.id}
              href={`/products?brand=${brand.id}`}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border bg-white p-4 transition hover:border-primary hover:text-primary"
            >
              <div className="relative h-12 w-12 overflow-hidden rounded-full border border-zinc-100 bg-[#fafafa]">
                <Image
                  src={resolveImage(brand.logo || "")}
                  alt={brand.name}
                  fill
                  sizes="48px"
                  className="object-contain p-1"
                  onError={(e) => {
                    const img = e.target as HTMLImageElement;
                    img.src = "/file.svg";
                  }}
                />
              </div>
              <span className="text-center text-sm font-semibold text-foreground line-clamp-1">{brand.name}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
