import { generateMetadata } from "@/seo/generate-metadata";
import { cookies } from "next/headers";
import Image from "next/image";
import Breadcrumb from "@/components/shared/breadcrumb";
import ProductSlider from "@/components/shared/product-slider";
import {
  getPublicProductBySlugOrId,
  listPublicProducts,
} from "@/features/product/api/product.api";
import { resolveProductPrice } from "@/lib/product-pricing";
import ImageGallery from "@/features/product/components/ImageGallery";
import AddToCartActions from "@/features/cart/components/AddToCartActions";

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
  const displayPrice = pricing.finalPrice.toLocaleString("vi-VN") + "đ";
  const originalPrice = pricing.basePrice.toLocaleString("vi-VN") + "đ";
  const isOutOfStock = product.stock !== undefined && Number(product.stock) <= 0;

  return (
    <main className="container-shop space-y-6 py-6">
      <Breadcrumb
        items={[
          { label: "Trang chủ", href: "/" },
          { label: "Sản phẩm", href: "/products" },
          { label: product.name },
        ]}
      />
      <section className="grid gap-6 rounded-2xl bg-white p-5 sm:p-6 shadow-sm lg:grid-cols-[1.05fr_1fr]">
        <ImageGallery images={product.images || []} name={product.name} isOutOfStock={isOutOfStock} />
        <div className="space-y-5">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-[30px] font-bold leading-tight text-foreground">{product.name}</h1>
            <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-500">
              <span>Thương hiệu: {product.brand}</span>
              <span className="h-1 w-1 rounded-full bg-neutral-300" />
              <span>⭐ {product.rating}/5</span>
              <span className="h-1 w-1 rounded-full bg-neutral-300" />
              {isOutOfStock ? (
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                  Hết hàng
                </span>
              ) : product.stock !== undefined ? (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#1f6a52]">
                  Còn {product.stock} sản phẩm
                </span>
              ) : (
                <span>Đã bán {product.sold}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-3xl font-bold text-primary">{displayPrice}</span>
            {pricing.isFlashSaleApplied ? (
              <span className="text-lg text-neutral-400 line-through">{originalPrice}</span>
            ) : null}
          </div>
          <p className="text-sm leading-6 text-neutral-600">
            {product.description || "Sản phẩm chính hãng, phù hợp nhu cầu chăm sóc cá nhân và tiện ích gia đình."}
          </p>
          <AddToCartActions productId={product.id} stock={product.stock} />
          <div className="rounded-lg border border-border bg-neutral-50 p-4 text-sm text-neutral-600">
            <p className="font-semibold text-foreground">Thông số</p>
            <p>Thương hiệu: {product.brand}</p>
            <p>Danh mục: {product.category}</p>
            <p>Cam kết chính hãng và đổi trả theo chính sách shop.</p>
          </div>
        </div>
      </section>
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
