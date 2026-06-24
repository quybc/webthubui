"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, Check } from "lucide-react";
import { useAuthInfo } from "@/features/auth/hooks/use-auth-info";
import { resolveProductPrice } from "@/lib/product-pricing";
import { useAddToCart } from "@/features/cart/hooks/use-cart";
import type { ProductItem } from "@/features/product/types/product.types";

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

  const productDetailPath = `/products/${product.id}-${product.slug}`;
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
    <article className="group overflow-hidden rounded-lg border border-[#dbe7e4] bg-white transition hover:-translate-y-0.5 hover:shadow-sm">
      <Link href={productDetailPath} className="relative block bg-white p-3">
        <div className="relative h-48 w-full">
          {discountPercent ? (
            <span className="absolute left-2 top-2 z-10 rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-semibold text-white">
              -{discountPercent}%
            </span>
          ) : null}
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
      <div className="space-y-2 p-3">
        <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">{product.brand}</p>
        <Link
          href={productDetailPath}
          className="line-clamp-2 min-h-12 text-sm font-semibold text-foreground hover:text-primary"
        >
          {product.name}
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-primary">
            {formatPrice(pricing.finalPrice)}
          </span>
          {pricing.isFlashSaleApplied ? (
            <span className="text-sm text-neutral-400 line-through">
              {formatPrice(pricing.basePrice)}
            </span>
          ) : null}
        </div>
        {pricing.useWholesalePrice ? <p className="text-[11px] text-[#1f6a52]">Giá khách sỉ</p> : null}
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <p>⭐ {product.rating}</p>
          <p>Đã bán {product.sold}</p>
        </div>
        <button
          suppressHydrationWarning
          type="button"
          onClick={handleAddToCart}
          disabled={addToCartMutation.isPending || added}
          className={`flex w-full items-center justify-center gap-2 rounded-md py-2 text-sm font-semibold text-white transition disabled:pointer-events-none ${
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
    </article>
  );
}
