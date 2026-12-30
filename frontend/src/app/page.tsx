import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import FlashSaleCountdown from "@/components/shared/flash-sale-countdown";
import HeroBannerSlider from "@/components/shared/hero-banner-slider";
import ProductGrid from "@/components/shared/product-grid";
import type { ProductItem } from "@/lib/mock-data";
import type { BannerItem } from "@/features/admin/types/admin.types";
import { categories, products, reviews } from "@/lib/mock-data";
import { mapApiProductToProductItem } from "@/features/product/api/product.api";
import { generateMetadata } from "@/seo/generate-metadata";
import { listPublicBanners } from "@/features/admin/api/admin.api";
import { getCategoryTree } from "@/features/category/api/category.api";

const ProductSlider = dynamic(() => import("@/components/shared/product-slider"));
import NewProductsSection from "@/components/shared/new-products-section";
import FlashSaleSection from "@/components/shared/flash-sale-section";
import HomeVouchers from "@/components/shared/home-vouchers";
import HomeBrands from "@/components/shared/home-brands";
import HomeCombos from "@/components/shared/home-combos";
import HomeReviews from "@/components/shared/home-reviews";

export const metadata = generateMetadata({
  title: "SHOP THU BÙI | Mỹ phẩm và Đồ gia dụng",
  description:
    "Trang chủ SHOP THU BÙI với sản phẩm bán chạy, sản phẩm mới, flash sale và ưu đãi mỗi ngày.",
  canonicalPath: "/",
});

const heroBanners = [
  {
    title: "Sale lớn Tết - Mỹ phẩm & Gia dụng chính hãng",
    subtitle: "Giảm đến 50% - Săn deal ngay",
    image: "/banner-tet-thubui.png",
    cta: "Săn deal ngay",
  },
];
const quickSearch = [
  "Son dưỡng",
  "Kem chống nắng",
  "Nước tẩy trang",
  "Máy sấy tóc",
  "Nồi chiên",
  "Combo chăm sóc da",
];

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

const fetchHomepageProducts = async (): Promise<ProductItem[]> => {
  try {
    const res = await fetch(`${apiBaseUrl}/api/products?page=1&limit=40`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      success?: boolean;
      data?: { items?: Array<Record<string, unknown>> };
    };
    const items = payload?.data?.items || [];
    return items.map(mapApiProductToProductItem);
  } catch {
    return [];
  }
};

const fetchPublicSettings = async (): Promise<Record<string, string>> => {
  try {
    const res = await fetch(`${apiBaseUrl}/api/settings/public`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return {};
    const payload = await res.json();
    return payload.success ? payload.data : {};
  } catch {
    return {};
  }
};

const featureCards = [
  { title: "Hàng chính hãng 100%", subtitle: "Cam kết nguồn gốc rõ ràng", emoji: "✅" },
  { title: "Giao nhanh 2H nội thành", subtitle: "Theo dõi đơn hàng thời gian thực", emoji: "🚚" },
  { title: "Đổi trả 7 ngày", subtitle: "Hỗ trợ nhanh chóng, minh bạch", emoji: "🔁" },
];

const mapFallbackBanners = (): BannerItem[] =>
  heroBanners.map((item, index) => ({
    id: index + 1,
    title: item.title,
    subtitle: item.subtitle,
    cta_text: item.cta,
    cta_link: "/products",
    image_url: item.image,
    order_index: index,
    is_active: true,
    created_at: new Date().toISOString(),
  }));

export default async function Home() {
  const productsFromDb = await fetchHomepageProducts();
  const settings = await fetchPublicSettings();
  const bannersFromApi = await listPublicBanners().catch(() => []);
  const banners = bannersFromApi.length ? bannersFromApi : mapFallbackBanners();
  const sourceProducts = productsFromDb.length ? productsFromDb : products;

  const reviewEnabled = settings.REVIEW_ENABLED !== "false";
  const reviewCount = Number(settings.REVIEW_COUNT || 3);
  const freeshipEnabled = settings.FREESHIP_ENABLED !== "false";
  const freeshipTitle = settings.FREESHIP_TITLE || "Ưu đãi freeship toàn quốc";
  const freeshipSubtitle = settings.FREESHIP_SUBTITLE || "Đơn từ 399.000đ - Áp dụng cho tất cả ngành hàng.";
  let displayReviews = reviews;

  if (settings.AI_GENERATED_REVIEWS) {
    try {
      const parsed = JSON.parse(settings.AI_GENERATED_REVIEWS);
      if (Array.isArray(parsed) && parsed.length > 0) {
        displayReviews = parsed;
      }
    } catch (e) {
      console.error("Lỗi parse AI reviews:", e);
    }
  }
  displayReviews = displayReviews.slice(0, reviewCount);

  // Lấy danh mục thực tế
  const categoriesTree = await getCategoryTree();
  const childCategories = categoriesTree.flatMap((cat: any) => cat.children || []);
  const displayCategories = childCategories.length > 0 
    ? childCategories 
    : categories.map((name: any) => ({ name, slug: name.toLowerCase().replaceAll(" ", "-") }));
  const flashSaleProducts = sourceProducts.filter((item) => item.is_flash_sale);
  const bestSeller = sourceProducts.slice(0, 8);
  const newProducts = sourceProducts;

  return (
    <main className="bg-[#f2f7f4] pb-10">
      <section className="container-shop py-6">
        <HeroBannerSlider banners={banners} />
      </section>

      <HomeVouchers />

      <HomeCombos />

      <section className="container-shop py-1 hidden md:block">
        <div className="grid gap-3 md:grid-cols-3">
          {featureCards.map((item) => (
            <article key={item.title} className="rounded-xl border border-[#e8ecf3] bg-white p-4 shadow-sm">
              <p className="mb-1 text-lg">{item.emoji}</p>
              <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
              <p className="text-xs text-neutral-500">{item.subtitle}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="flash-sale" className="container-shop py-2 scroll-mt-24">
        <div className="space-y-4 rounded-2xl bg-primary p-5 text-white shadow-sm">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div>
              <p className="text-sm font-semibold uppercase">Flash sale</p>
              <FlashSaleCountdown />
            </div>
            <Link
              href="/products"
              className="rounded-lg bg-white px-5 py-2 text-sm font-semibold text-primary transition hover:opacity-90"
            >
              Xem deal ngay
            </Link>
          </div>
          <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 text-foreground">
            <h3 className="mb-3 text-lg font-bold">Sản phẩm đang flash sale</h3>
            <FlashSaleSection products={flashSaleProducts} />
          </div>
        </div>
      </section>

      <section className="container-shop py-2">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-lg font-bold text-foreground">Tìm kiếm nhanh</h2>
          <div className="flex flex-wrap gap-2">
            {quickSearch.map((item) => (
              <Link
                key={item}
                href="/products"
                className="rounded-full border border-border bg-accent px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary hover:text-primary"
              >
                {item}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container-shop py-6">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="section-title">Danh mục nổi bật</h2>
            <Link href="/products" className="text-sm font-semibold text-primary">
              Xem tất cả
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {displayCategories.slice(0, 6).map((category: any) => (
              <Link
                key={category.slug || category.id}
                href={`/category/${encodeURIComponent(category.slug)}`}
                className="rounded-xl border border-[#e2e8f0] bg-[#fafafa] p-4 text-center text-sm font-medium shadow-sm hover:border-primary hover:text-primary"
              >
                {category.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <HomeBrands />

      <section className="container-shop py-6">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="section-title">Sản phẩm bán chạy</h2>
            <Link href="/products" className="text-sm font-semibold text-primary">
              Xem tất cả
            </Link>
          </div>
          <ProductGrid products={bestSeller} layout="responsive" />
        </div>
      </section>

      <section className="container-shop py-6">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="new-products-heading" className="section-title">Sản phẩm mới</h2>
            <Link href="/products" className="text-sm font-semibold text-primary">
              Xem thêm
            </Link>
          </div>
          <NewProductsSection products={newProducts} />
        </div>
      </section>

      {freeshipEnabled && (
        <section className="container-shop py-6">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 text-center shadow-sm">
            <h2 className="text-2xl font-bold text-foreground">{freeshipTitle}</h2>
            <p className="mt-2 text-sm text-neutral-600">
              {freeshipSubtitle}
            </p>
          </div>
        </section>
      )}


      {reviewEnabled && displayReviews.length > 0 && (
        <HomeReviews reviews={displayReviews} />
      )}
    </main>
  );
}
