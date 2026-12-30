"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAddToCart } from "@/features/cart/hooks/use-cart";
import { getAuthToken } from "@/lib/auth";
import { Check, Heart, ShoppingCart, Ban } from "lucide-react";
import { useWishlistIds, useToggleWishlist } from "@/features/user/hooks/use-wishlist";

type AddToCartActionsProps = {
  productId: number;
  productVariantId?: number | null;
  quantity?: number;
  stock?: number;
  variantRequiredMessage?: string | null;
  onBeforeInvalidVariant?: (intent: "cart" | "buy") => void;
  onSuccessAction?: () => void;
  mode?: "both" | "cart_only" | "buy_only";
  fullWidth?: boolean;
};

/**
 * Client Component xử lý ấn nút Thêm vào giỏ và Mua ngay (khóa hoàn toàn khi hết hàng)
 */
export default function AddToCartActions({
  productId,
  productVariantId = null,
  quantity = 1,
  stock,
  variantRequiredMessage = null,
  onBeforeInvalidVariant,
  onSuccessAction,
  mode = "both",
  fullWidth = false,
}: AddToCartActionsProps) {
  const router = useRouter();
  const { mutate: addToCart, isPending } = useAddToCart();
  const [added, setAdded] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const isOutOfStock = stock !== undefined && Number(stock) <= 0;

  const { data: wishlistIds } = useWishlistIds();
  const toggleWishlistMutation = useToggleWishlist();
  const isWishlisted = wishlistIds?.includes(productId) || false;

  const checkAuth = () => {
    const token = getAuthToken();
    if (!token) {
      router.push("/login");
      return false;
    }
    return true;
  };

  const handleToggleWishlist = () => {
    if (!checkAuth()) return;
    toggleWishlistMutation.mutate(productId);
  };

  const handleAddToCart = () => {
    if (variantRequiredMessage) {
      if (onBeforeInvalidVariant) {
        onBeforeInvalidVariant("cart");
        return;
      }
      setErrorMsg(variantRequiredMessage);
      return;
    }
    if (isOutOfStock) return;
    setErrorMsg("");
    addToCart(
      {
        product_id: productId,
        ...(productVariantId ? { product_variant_id: productVariantId } : {}),
        quantity,
      },
      {
        onSuccess: () => {
          setAdded(true);
          onSuccessAction?.();
          setTimeout(() => setAdded(false), 2000);
        },
        onError: (err: unknown) => {
          const e = err as { response?: { data?: { message?: string } }; message?: string };
          setErrorMsg(e?.response?.data?.message || e?.message || "Không thể thêm vào giỏ hàng");
        },
      },
    );
  };

  const handleBuyNow = () => {
    if (variantRequiredMessage) {
      if (onBeforeInvalidVariant) {
        onBeforeInvalidVariant("buy");
        return;
      }
      setErrorMsg(variantRequiredMessage);
      return;
    }
    if (isOutOfStock) return;
    if (!checkAuth()) return;
    setErrorMsg("");
    addToCart(
      {
        product_id: productId,
        ...(productVariantId ? { product_variant_id: productVariantId } : {}),
        quantity,
      },
      {
        onSuccess: () => {
          onSuccessAction?.();
          router.push("/checkout");
        },
        onError: (err: unknown) => {
          const e = err as { response?: { data?: { message?: string } }; message?: string };
          setErrorMsg(e?.response?.data?.message || e?.message || "Không thể mua sản phẩm lúc này");
        },
      },
    );
  };

  return (
    <div className="space-y-2">
      <div className={`flex flex-wrap items-center gap-3 ${fullWidth ? "w-full" : ""}`}>
        {isOutOfStock ? (
          <button
            type="button"
            disabled
            className={`inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-neutral-200 px-6 py-3 text-sm font-bold text-neutral-500 ${
              fullWidth ? "w-full" : ""
            }`}
          >
            <Ban size={16} />
            Sản phẩm đã hết hàng
          </button>
        ) : (
          <>
            {mode !== "buy_only" && (
              <button
                type="button"
                disabled={isPending || added}
                onClick={handleAddToCart}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-60 ${
                  added ? "bg-emerald-600" : mode === "cart_only" ? "bg-[#1f6a52] hover:bg-[#17513e]" : "bg-primary hover:bg-primary/90"
                } ${fullWidth ? "w-full" : ""}`}
              >
                {added ? <Check size={16} /> : <ShoppingCart size={16} />}
                {added ? "Đã thêm vào giỏ" : isPending ? "Đang xử lý..." : "Thêm vào giỏ hàng"}
              </button>
            )}
            {mode !== "cart_only" && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleBuyNow}
                className={`rounded-xl px-6 py-3 text-sm font-bold transition-colors disabled:opacity-50 ${
                  mode === "buy_only"
                    ? "w-full bg-[#1f6a52] text-white hover:bg-[#17513e]"
                    : "border-2 border-primary text-primary shadow-2xs hover:bg-emerald-50"
                }`}
              >
                {isPending ? "Đang xử lý..." : "Mua ngay"}
              </button>
            )}
          </>
        )}

        {mode === "both" && (
          <button
            type="button"
            disabled={toggleWishlistMutation.isPending}
            onClick={handleToggleWishlist}
            className={`flex items-center justify-center rounded-xl border p-3.5 shadow-2xs transition-all hover:bg-neutral-50 active:scale-95 disabled:opacity-50 ${
              isWishlisted ? "border-red-200 bg-red-50 text-red-500" : "border-neutral-300 text-neutral-500"
            }`}
            title={isWishlisted ? "Xóa khỏi mục yêu thích" : "Thêm vào mục yêu thích"}
          >
            <Heart size={18} className={isWishlisted ? "fill-red-500 text-red-500" : ""} />
          </button>
        )}
      </div>
      {errorMsg ? <p className="text-xs font-semibold text-red-600">{errorMsg}</p> : null}
    </div>
  );
}
