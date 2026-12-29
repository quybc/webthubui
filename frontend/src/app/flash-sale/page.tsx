import Link from "next/link";
import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import ProductGrid from "@/components/shared/product-grid";
import { listPublicProducts } from "@/features/product/api/product.api";
import FlashSaleHero from "@/features/product/components/flash-sale-hero";
import { ArrowRight, Flame, Tag } from "lucide-react";

export const metadata = generateMetadata({
  title: "Flash Sale | SHOP THU BÙI",
  description: "Cơ hội mua sắm sản phẩm khuyến mãi cực sốc tại SHOP THU BÙI.",
  canonicalPath: "/flash-sale",
});

export default async function FlashSalePage() {
  const { items, pagination } = await listPublicProducts({
    page: 1,
    limit: 100,
    is_flash_sale: true,
  });

  const hasDeals = items.length > 0;

  return (
    <main className="container-shop space-y-4 pt-3 pb-24 md:space-y-6 md:py-6 lg:pb-14">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Flash Sale" }]} />

      <FlashSaleHero totalDeals={pagination.total} hasDeals={hasDeals} />

      {/* Deal Product List */}
      <section id="deal-list" aria-labelledby="deal-list-heading" className="scroll-mt-6 space-y-3 md:space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-rose-100 bg-gradient-to-r from-rose-50/80 via-amber-50/60 to-white px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white shadow-xs">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="deal-list-heading" className="text-sm font-extrabold text-foreground sm:text-base">
                Deal đang mở bán
              </h2>
              <p className="text-[11px] text-neutral-600 sm:text-xs">
                Giảm giá trực tiếp — bấm Thêm vào giỏ để chốt đơn ngay
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center rounded-full bg-rose-600 px-3 py-1 text-xs font-bold tabular-nums text-white">
            {pagination.total} sản phẩm
          </span>
        </div>

        {hasDeals ? (
          <ProductGrid products={items} />
        ) : (
          <div
            role="status"
            className="flex flex-col items-center justify-center rounded-xl border border-border bg-white px-5 py-12 text-center sm:px-8 sm:py-16"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-primary">
              <Tag className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-foreground sm:text-lg">
              Hiện chưa có sản phẩm Flash Sale
            </h3>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-neutral-600">
              Đợt ưu đãi hiện tại đã kết thúc hoặc đang được chuẩn bị. Bạn có thể xem toàn bộ
              sản phẩm có sẵn hoặc quay lại sau.
            </p>
            <div className="mt-6 flex w-full max-w-sm flex-col gap-2.5 sm:max-w-none sm:flex-row sm:justify-center">
              <Link
                href="/products"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                <span>Xem tất cả sản phẩm</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-white px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent/60"
              >
                Về trang chủ
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
