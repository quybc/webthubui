"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, Check, Heart } from "lucide-react";
import { useAuthInfo } from "@/features/auth/hooks/use-auth-info";
import { resolveProductPrice } from "@/lib/product-pricing";
import { useAddToCart } from "@/features/cart/hooks/use-cart";
import type { ProductItem } from "@/features/product/types/product.types";
import { useWishlistIds, useToggleWishlist } from "@/features/user/hooks/use-wishlist";
import { getAuthToken } from "@/lib/auth";
import { useRouter } from "next/navigation";

type ProductCardProps = {
  product: ProductItem;
};

const formatPrice = (value: number) => {
  return value.toLocaleString("vi-VN") + "đ";
};

export default function ProductCard({ product }: ProductCardProps) {
  const [imageSrc, setImageSrc] = useState(product.image || "/file.svg");
  const [added, setAdded] = useState(false);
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

  const handleAddToCart = () => {
    addToCartMutation.mutate(
      { product_id: product.id, quantity: 1 },
      {
        onSuccess: () => {
          setAdded(true);
          setTimeout(() => setAdded(false), 2000);
        },
      },
    );
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-[#dbe7e4] bg-white transition hover:-translate-y-0.5 hover:shadow-sm">
      <Link href={productDetailPath} className="relative block bg-white p-2 sm:p-3">
        <div className="relative h-32 xs:h-36 sm:h-40 md:h-48 w-full">
          {discountPercent ? (
            <span className="absolute left-2 top-2 z-10 rounded-full bg-red-500 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-white">
              -{discountPercent}%
            </span>
          ) : null}
          
          <button
            suppressHydrationWarning
            type="button"
            onClick={handleToggleWishlist}
            disabled={toggleWishlistMutation.isPending}
            className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-md text-neutral-500 hover:text-red-500 transition-all hover:scale-105 active:scale-95"
            title="Thêm vào mục yêu thích"
          >
            <Heart
              size={15}
              className={`${isWishlisted ? "fill-red-500 text-red-500" : "text-neutral-500"}`}
            />
          </button>

          <Image
            src={imageSrc}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
            className="object-contain transition-transform duration-300 group-hover:scale-105"
            onError={() => setImageSrc("/file.svg")}
          />
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-2 sm:p-3 sm:gap-2">
        <p className="text-[10px] sm:text-xs font-medium uppercase tracking-wide text-neutral-500">{product.brand}</p>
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
            <p>⭐ {product.rating}</p>
            <p>Đã bán {product.sold}</p>
          </div>
          <button
            suppressHydrationWarning
            type="button"
            onClick={handleAddToCart}
            disabled={addToCartMutation.isPending || added}
            className={`flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white transition disabled:pointer-events-none hover:cursor-pointer ${
              added ? "bg-emerald-600" : "bg-primary hover:opacity-90"
            }`}
          >
            {added ? <Check size={14} /> : <ShoppingCart size={14} />}
            <span>
              {added
                ? "Đã thêm"
                : addToCartMutation.isPending
                ? "Đang thêm..."
                : "Thêm vào giỏ"}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
