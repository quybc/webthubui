"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, Check, Heart, ImageIcon } from "lucide-react";
import { useAuthInfo } from "@/features/auth/hooks/use-auth-info";
import { resolveProductPrice } from "@/lib/product-pricing";
import { useAddToCart } from "@/features/cart/hooks/use-cart";
import type { ProductItem } from "@/features/product/types/product.types";
import { useWishlistIds, useToggleWishlist } from "@/features/user/hooks/use-wishlist";
import { getAuthToken } from "@/lib/auth";
import { useRouter } from "next/navigation";
import VariantPickerModal from "@/features/product/components/VariantPickerModal";

type ProductCardProps = {
  product: ProductItem;
};

const formatPrice = (value: number) => {
  return value.toLocaleString("vi-VN") + "đ";
};

const isPlaceholderPath = (src?: string | null) => {
  const clean = String(src || "").trim();
  return !clean || clean === "/file.svg" || clean === "/globe.svg" || clean === "/window.svg";
};

export default function ProductCard({ product }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const hasRealImage = !isPlaceholderPath(product.image) && !imgError;
  const [added, setAdded] = useState(false);
  const [cartError, setCartError] = useState("");
  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const isOutOfStock = product.stock !== undefined && Number(product.stock) <= 0;
  const { role, wholesaleApproved, isMounted } = useAuthInfo();
  const addToCartMutation = useAddToCart();
  
  const { data: wishlistIds } = useWishlistIds();
  const toggleWishlistMutation = useToggleWishlist();
  const router = useRouter();

  const isWishlisted = wishlistIds?.includes(product.id) || false;

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!getAuthToken()) {
      alert("Vui lòng đăng nhập để lưu sản phẩm yêu thích!");
      router.push("/login");
      return;
    }
    toggleWishlistMutation.mutate(product.id);
  };

  const productDetailPath = `/products/${product.slug}`;
  const pricing = resolveProductPrice({
    product,
    role: isMounted ? role : "",
    wholesaleApproved: isMounted ? wholesaleApproved : false,
  });
  const discountPercent = pricing.flashSalePercent;

  const hasVariants =
    (Array.isArray(product.variants) && product.variants.length > 0) ||
    (Array.isArray(product.product_variants) && product.product_variants.some((v) => v.is_active));

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    if (hasVariants) {
      setVariantModalOpen(true);
      return;
    }
    setCartError("");
    addToCartMutation.mutate(
      { product_id: product.id, quantity: 1 },
      {
        onSuccess: () => {
          setAdded(true);
          setTimeout(() => setAdded(false), 2000);
        },
        onError: (err: unknown) => {
          const e = err as { response?: { data?: { message?: string } }; message?: string };
          const msg = e?.response?.data?.message || e?.message || "Không thể thêm vào giỏ";
          setCartError(msg);
          setTimeout(() => setCartError(""), 3500);
        },
      },
    );
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#dbe7e4] bg-white shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md">
      <Link href={productDetailPath} className="relative block aspect-square w-full overflow-hidden bg-[#f4f8f6]">
        {discountPercent && !isOutOfStock ? (
          <span className="absolute left-2 top-2 z-10 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs sm:text-[11px]">
            -{discountPercent}%
          </span>
        ) : null}

        {isOutOfStock ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/30">
            <span className="rounded-full border border-white/50 bg-neutral-900/80 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-md backdrop-blur-2xs sm:text-xs">
              Hết hàng
            </span>
          </div>
        ) : null}

        <button
          suppressHydrationWarning
          type="button"
          onClick={handleToggleWishlist}
          disabled={toggleWishlistMutation.isPending}
          className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-neutral-600 shadow-sm backdrop-blur-xs transition-all hover:scale-105 hover:text-red-500 active:scale-95 sm:h-8 sm:w-8"
          title="Thêm vào mục yêu thích"
        >
          <Heart
            size={14}
            className={isWishlisted ? "fill-red-500 text-red-500" : "text-neutral-500"}
          />
        </button>

        {hasRealImage ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#eef6f3] to-[#e3efe9] p-3 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/80 text-[#1f6a52] shadow-2xs sm:h-12 sm:w-12">
              <ImageIcon size={22} strokeWidth={1.75} />
            </div>
            <span className="text-[10px] font-semibold text-[#5f7d73] sm:text-[11px]">
              Chưa có ảnh SP
            </span>
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-2.5 sm:gap-2 sm:p-3">
        <Link
          href={productDetailPath}
          className="line-clamp-2 min-h-8 sm:min-h-10 md:min-h-12 text-xs sm:text-sm font-semibold text-foreground hover:text-primary transition-colors leading-tight sm:leading-normal"
        >
          {product.name}
        </Link>
        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span className="text-sm sm:text-base md:text-lg font-bold text-primary">
            {formatPrice(pricing.finalPrice)}
          </span>
          {pricing.isFlashSaleApplied ? (
            <span className="text-[10px] sm:text-xs text-neutral-400 line-through">
              {formatPrice(pricing.basePrice)}
            </span>
          ) : null}
        </div>
        <div className="mt-auto space-y-1.5 pt-1 sm:space-y-2">
          <div className="flex items-center justify-between text-[10px] sm:text-xs text-neutral-500">
            <p>
              ⭐ {(4.6 + ((Math.abs(Number(product.id) || 0) * 7 + 3) % 5) * 0.1).toFixed(1)}
            </p>
            <p>
              {product.stock !== undefined
                ? isOutOfStock
                  ? "Tạm hết"
                  : `Còn ${product.stock}`
                : `Đã bán ${product.sold}`}
            </p>
          </div>
          {cartError ? (
            <p className="text-[11px] font-semibold text-red-600 line-clamp-2">{cartError}</p>
          ) : null}
          <button
            suppressHydrationWarning
            type="button"
            onClick={handleAddToCart}
            disabled={addToCartMutation.isPending || added || isOutOfStock}
            className={`flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 sm:py-2 text-xs sm:text-sm font-semibold transition ${
              isOutOfStock
                ? "cursor-not-allowed bg-neutral-200 text-neutral-500"
                : added
                  ? "bg-emerald-600 text-white"
                  : "cursor-pointer bg-primary text-white hover:opacity-90 disabled:pointer-events-none"
            }`}
          >
            {isOutOfStock ? null : added ? <Check size={14} /> : <ShoppingCart size={14} />}
            <span>
              {isOutOfStock
                ? "Hết hàng"
                : added
                  ? "Đã thêm"
                  : addToCartMutation.isPending
                    ? "Đang thêm..."
                    : "Thêm vào giỏ"}
            </span>
          </button>
        </div>
      </div>
      <VariantPickerModal
        open={variantModalOpen}
        onClose={() => setVariantModalOpen(false)}
        product={product}
        baseFinalPrice={pricing.finalPrice}
        baseOriginalPrice={pricing.basePrice}
        isFlashSaleApplied={pricing.isFlashSaleApplied}
        isWholesaleApproved={isMounted ? role === "wholesale_customer" && wholesaleApproved : false}
        intent="cart"
        onAddedSuccess={() => {
          setAdded(true);
          setTimeout(() => setAdded(false), 2000);
        }}
      />
    </article>
  );
}
