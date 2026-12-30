import { generateMetadata } from "@/seo/generate-metadata";
import { cookies } from "next/headers";
import Breadcrumb from "@/components/shared/breadcrumb";
import ProductSlider from "@/components/shared/product-slider";
import {
  getPublicProductBySlugOrId,
  listPublicProducts,
} from "@/features/product/api/product.api";
import { resolveProductPrice } from "@/lib/product-pricing";
import ProductDetailInteractive from "@/features/product/components/ProductDetailInteractive";

export const metadata = generateMetadata({
  title: "Chi tiết sản phẩm | SHOP THU BÙI",
  description: "Xem thông tin sản phẩm, thông số, review và đặt mua nhanh.",
});

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cookieStore = await cookies();
  const role = cookieStore.get("auth_role")?.value || "";
  const wholesaleApproved = cookieStore.get("auth_wholesale_approved")?.value === "1";

  const { product, message } = await getPublicProductBySlugOrId(slug);
  if (!product) {
    return (
      <main className="container-shop space-y-6 py-6">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Sản phẩm", href: "/products" }, { label: "Không tìm thấy" }]} />
        <section className="rounded-lg border border-border bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-foreground">Sản phẩm không tồn tại</h1>
          <p className="mt-2 text-sm text-neutral-600">{message || "Không tìm thấy sản phẩm trong cơ sở dữ liệu."}</p>
        </section>
      </main>
    );
  }

  const related = await listPublicProducts({ page: 1, limit: 8 });
  const relatedProducts = related.items.filter((item) => item.id !== product.id).slice(0, 6);
  const pricing = resolveProductPrice({
    product,
    role,
    wholesaleApproved,
  });

  return (
    <main className="container-shop space-y-6 py-6 pb-24 lg:pb-6">
      <Breadcrumb
        items={[
          { label: "Trang chủ", href: "/" },
          { label: "Sản phẩm", href: "/products" },
          { label: product.name },
        ]}
      />
      <ProductDetailInteractive
        product={product}
        baseFinalPrice={pricing.finalPrice}
        baseOriginalPrice={pricing.basePrice}
        isFlashSaleApplied={pricing.isFlashSaleApplied}
        isWholesaleApproved={role === "wholesale_customer" && wholesaleApproved}
      />
      <section className="space-y-4 rounded-lg bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-border pb-3">
          <h2 className="section-title">Mô tả sản phẩm</h2>
          <span className="text-sm text-neutral-500">Thông tin chi tiết & cách sử dụng</span>
        </div>
        <p className="whitespace-pre-line text-sm leading-7 text-neutral-700">
          {product.content || "Thông tin mô tả chi tiết của sản phẩm đang được cập nhật."}
        </p>
      </section>
      <section className="space-y-4 rounded-lg bg-white p-6 shadow-sm">
        <h2 className="section-title">Sản phẩm liên quan</h2>
        {relatedProducts.length ? (
          <ProductSlider products={relatedProducts} />
        ) : (
          <p className="text-sm text-neutral-500">Chưa có sản phẩm liên quan để hiển thị.</p>
        )}
      </section>
    </main>
  );
}
