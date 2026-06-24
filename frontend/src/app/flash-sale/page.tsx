import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import ProductGrid from "@/components/shared/product-grid";
import Pagination from "@/components/shared/pagination";
import { listPublicProducts } from "@/features/product/api/product.api";
import Image from "next/image";
import { Flame, Frown } from "lucide-react";

export const metadata = generateMetadata({
  title: "Flash Sale | SHOP THU BÙI",
  description: "Cơ hội mua sắm sản phẩm khuyến mãi cực sốc tại SHOP THU BÙI.",
  canonicalPath: "/flash-sale",
});

type FlashSalePageProps = {
  searchParams?: Promise<{
    page?: string;
  }>;
};

export default async function FlashSalePage({ searchParams }: FlashSalePageProps) {
  const resolvedSearch = searchParams ? await searchParams : {};
  const page = Math.max(1, Number(resolvedSearch.page || 1));
  const { items, pagination } = await listPublicProducts({
    page,
    limit: 12,
    is_flash_sale: true, // Lọc Động: Trực tiếp lấy các sản phẩm đang có Sale
  });

  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Flash Sale" }]} />
      
      {/* Banner Khuyến Mãi */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-red-600 to-orange-500 p-8 text-white shadow-lg">
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-sm font-semibold backdrop-blur-md">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow-400 opacity-75"></span>
              <span className="relative inline-flex h-3 w-3 rounded-full bg-yellow-500"></span>
            </span>
            ĐANG DIỄN RA
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl lg:text-6xl">
            SIÊU SALE <span className="text-yellow-300">CHỚP NHOÁNG</span>
          </h1>
          <p className="text-lg font-medium text-red-50">
            Săn deal khủng mỗi ngày, số lượng có hạn. Vui lòng đăng nhập để xem đặc quyền giá riêng dành cho Khách sỉ và Khách lẻ!
          </p>
        </div>
        {/* Abstract shapes for decoration */}
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl"></div>
        <div className="absolute -bottom-32 right-20 h-80 w-80 rounded-full bg-yellow-500/20 blur-3xl"></div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-100 bg-red-50/50 p-4">
          <div className="flex items-center gap-3">
             <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
               <Flame className="h-6 w-6" />
             </div>
             <div>
               <h2 className="text-xl font-bold text-red-900">Deal đang cháy</h2>
               <p className="text-sm font-medium text-red-600/80">Giá tự động hiển thị theo Hạng thành viên của bạn</p>
             </div>
          </div>
          <p className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-red-600 shadow-sm">
            Hiển thị {pagination.total} sản phẩm
          </p>
        </div>

        {items.length ? (
          <ProductGrid products={items} />
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-red-200 bg-red-50/30 py-20 text-center">
             <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-500">
                <Frown className="h-8 w-8" />
             </div>
             <h3 className="text-lg font-bold text-red-900">Hiện tại chưa có Deal nào!</h3>
             <p className="text-neutral-500 mt-1 max-w-sm">Hãy quay lại sau hoặc liên hệ bộ phận CSKH để biết thêm về các đợt Sale sắp tới.</p>
          </div>
        )}
        <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} />
      </section>
    </main>
  );
}
