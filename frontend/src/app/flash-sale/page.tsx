import Link from "next/link";
import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import ProductGrid from "@/components/shared/product-grid";
import Pagination from "@/components/shared/pagination";
import { listPublicProducts } from "@/features/product/api/product.api";
import { ArrowRight, Flame, ShieldCheck, Tag, Zap } from "lucide-react";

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

  const hasDeals = items.length > 0;

  return (
    <main className="container-shop space-y-5 pt-4 pb-24 md:space-y-7 md:py-8 lg:pb-14">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Flash Sale" }]} />

      {/* Editorial Hero — anchored to brand forest palette with one restrained amber-terracotta deal accent */}
      <section
        aria-labelledby="flash-sale-heading"
        className="overflow-hidden rounded-xl border border-foreground/15 bg-foreground text-white"
      >
        <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] lg:grid-cols-[1.55fr_1fr]">
          {/* Left: Core message & primary actions */}
          <div className="flex flex-col justify-between gap-5 p-5 sm:p-6 md:p-8 lg:p-10">
            <div className="space-y-3 md:space-y-4">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-amber-300">
                <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{hasDeals ? "ĐANG DIỄN RA" : "ƯU ĐÃI ĐỊNH KỲ"}</span>
              </div>

              <h1
                id="flash-sale-heading"
                className="text-balance text-[26px] font-bold leading-[1.15] tracking-tight sm:text-3xl md:text-4xl lg:text-[42px]"
              >
                Flash Sale hôm nay
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-white/80 sm:text-[15px]">
                Ưu đãi số lượng có hạn cho mỹ phẩm và đồ gia dụng chọn lọc. Đăng nhập để
                hiển thị đúng mức giá dành riêng cho Khách sỉ và Khách lẻ.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
              <Link
                href={hasDeals ? "#deal-list" : "/products"}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>{hasDeals ? "Xem deal đang mở" : "Khám phá sản phẩm"}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/25 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Đăng nhập xem giá sỉ
              </Link>
            </div>
          </div>

          {/* Right: Structured summary rail (replaces decorative blobs) */}
          <div className="grid grid-cols-2 divide-x divide-white/10 border-t border-white/10 bg-black/15 md:grid-cols-1 md:divide-x-0 md:divide-y md:border-l md:border-t-0">
            <div className="flex flex-col justify-center gap-1 p-4 sm:p-5 md:p-7">
              <span className="text-xs font-medium uppercase tracking-wider text-white/65">
                Sản phẩm ưu đãi
              </span>
              <p className="text-2xl font-bold tabular-nums tracking-tight text-white md:text-3xl">
                {pagination.total}
              </p>
              <span className="text-xs text-white/70">
                {hasDeals ? "Đang áp dụng giá giảm trực tiếp" : "Sẽ cập nhật ngay khi mở đợt mới"}
              </span>
            </div>

            <div className="flex flex-col justify-center gap-2.5 p-4 sm:p-5 md:p-7">
              <div className="flex items-start gap-2.5 text-xs leading-snug text-white/85 sm:text-sm">
                <Tag className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>Tự động áp dụng theo hạng thành viên</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs leading-snug text-white/85 sm:text-sm">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>Hàng chính hãng, số lượng giới hạn</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deal Toolbar & Product List */}
      <section id="deal-list" aria-labelledby="deal-list-heading" className="scroll-mt-6 space-y-4 md:space-y-5">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-200/80">
              <Flame className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="deal-list-heading"
                className="text-base font-bold text-foreground sm:text-lg"
              >
                Deal đang mở bán
              </h2>
              <p className="text-xs text-neutral-600 sm:text-sm">
                Giá hiển thị tự động theo Hạng thành viên của bạn
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center rounded-md border border-border bg-accent/60 px-3 py-1.5 text-xs font-semibold tabular-nums text-foreground sm:text-sm">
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

        <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} />
      </section>
    </main>
  );
}
