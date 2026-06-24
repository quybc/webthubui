import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import FilterSidebar from "@/components/shared/filter-sidebar";
import ProductGrid from "@/components/shared/product-grid";
import Pagination from "@/components/shared/pagination";
import { listPublicProducts } from "@/features/product/api/product.api";

export const metadata = generateMetadata({
  title: "Tất cả sản phẩm | SHOP THU BÙI",
  description: "Khám phá mỹ phẩm và đồ gia dụng bán chạy tại SHOP THU BÙI.",
  canonicalPath: "/products",
});

type ProductsPageProps = {
  searchParams?: Promise<{
    page?: string;
    search?: string;
    brands?: string;
    min_price?: string;
    max_price?: string;
  }>;
};

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const resolvedSearch = searchParams ? await searchParams : {};
  const page = Math.max(1, Number(resolvedSearch.page || 1));
  const search = String(resolvedSearch.search || "").trim();
  const { items, pagination } = await listPublicProducts({
    page,
    limit: 12,
    search: search || undefined,
    brand_ids: resolvedSearch.brands ? resolvedSearch.brands.split(",").map(Number) : undefined,
    min_price: resolvedSearch.min_price ? Number(resolvedSearch.min_price) : undefined,
    max_price: resolvedSearch.max_price ? Number(resolvedSearch.max_price) : undefined,
  });

  return (
    <main className="container-shop space-y-4 py-6">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Sản phẩm" }]} />
      <section className="grid items-start gap-4 lg:grid-cols-[280px_1fr]">
        <FilterSidebar />
        <div className="space-y-3">
          <div className="rounded-lg border border-[#f2d7e2] bg-white p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-foreground md:text-2xl">Tất cả sản phẩm</h1>
                <p className="text-sm text-neutral-500">Dữ liệu sản phẩm được lấy trực tiếp từ hệ thống</p>
              </div>
              <p className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">
                Tìm thấy {pagination.total} sản phẩm
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-[#fafafa] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-neutral-600">Sắp xếp theo:</span>
                <button type="button" className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white">
                  Phổ biến
                </button>
                <button
                  type="button"
                  className="rounded-full border border-border bg-white px-3 py-1 text-xs font-semibold text-neutral-600"
                >
                  Bán chạy
                </button>
                <button
                  type="button"
                  className="rounded-full border border-border bg-white px-3 py-1 text-xs font-semibold text-neutral-600"
                >
                  Mới nhất
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-neutral-500">Giá:</span>
                <select className="rounded-md border border-border bg-white px-3 py-1.5 text-sm">
                  <option>Giá tăng dần</option>
                  <option>Giá giảm dần</option>
                  <option>Dưới 500.000đ</option>
                  <option>Trên 500.000đ</option>
                </select>
              </div>
            </div>
          </div>
          {items.length ? (
            <ProductGrid products={items} />
          ) : (
            <p className="rounded-lg border border-border bg-white p-4 text-sm text-neutral-500">
              Hiện chưa có sản phẩm khả dụng trong cơ sở dữ liệu.
            </p>
          )}
          <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} />
        </div>
      </section>
    </main>
  );
}
