import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import FilterSidebar from "@/components/shared/filter-sidebar";
import ProductGrid from "@/components/shared/product-grid";
import Pagination from "@/components/shared/pagination";
import type { Category } from "@/features/category/types/category.types";
import { getCategoryBySlug } from "@/features/category/api/category.api";
import { listPublicProducts } from "@/features/product/api/product.api";

export const metadata = generateMetadata({
  title: "Danh mục sản phẩm | SHOP THU BÙI",
  description: "Lọc sản phẩm theo giá, thương hiệu, đánh giá và loại sản phẩm.",
});

/**
 * Thu thập toàn bộ ID của category và các con cháu của nó (đệ quy).
 * Dùng để lấy sản phẩm của cả danh mục cha + danh mục con khi người dùng
 * bấm vào danh mục cha.
 */
const collectAllCategoryIds = (category: Category): number[] => {
  const ids: number[] = [category.id];
  if (category.children?.length) {
    for (const child of category.children) {
      ids.push(...collectAllCategoryIds(child));
    }
  }
  return ids;
};

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ page?: string; brands?: string; min_price?: string; max_price?: string }>;
}) {
  const { slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const page = Number(resolvedSearch?.page || 1);

  // Tra cứu category theo slug từ API
  const category = await getCategoryBySlug(slug);

  // Thu thập tất cả category id: cha + các con cháu
  const categoryIds = category ? collectAllCategoryIds(category) : undefined;

  // Lấy sản phẩm lọc theo tất cả category ids liên quan
  const { items: products, pagination } = await listPublicProducts({
    page,
    limit: 12,
    category_ids: categoryIds,
    brand_ids: resolvedSearch?.brands ? resolvedSearch.brands.split(",").map(Number) : undefined,
    min_price: resolvedSearch?.min_price ? Number(resolvedSearch.min_price) : undefined,
    max_price: resolvedSearch?.max_price ? Number(resolvedSearch.max_price) : undefined,
  });

  // Tên hiển thị: dùng tên category thật hoặc fallback sang slug
  const displayName = category?.name ?? slug.replace(/-/g, " ");

  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb
        items={[
          { label: "Trang chủ", href: "/" },
          { label: "Danh mục", href: "/products" },
          { label: displayName },
        ]}
      />
      <h1 className="text-2xl font-bold capitalize text-foreground">{displayName}</h1>

      {!category && (
        <p className="text-sm text-neutral-500">
          Không tìm thấy danh mục &ldquo;{slug}&rdquo;. Hiển thị tất cả sản phẩm.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <FilterSidebar />
        <div className="space-y-6">
          {products.length > 0 ? (
            <>
              <p className="text-sm text-neutral-500">
                Tìm thấy <span className="font-semibold text-foreground">{pagination.total}</span> sản phẩm
              </p>
              <ProductGrid products={products} />
              <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} />
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-white py-16 text-center">
              <p className="text-lg font-semibold text-foreground">Chưa có sản phẩm</p>
              <p className="mt-1 text-sm text-neutral-500">
                Danh mục này chưa có sản phẩm nào. Hãy quay lại sau nhé!
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
