"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAddToCart } from "@/features/cart/hooks/use-cart";
import { getAuthToken } from "@/lib/auth";
import { Heart } from "lucide-react";
import { useWishlistIds, useToggleWishlist } from "@/features/user/hooks/use-wishlist";

type AddToCartActionsProps = {
  productId: number;
};

/**
 * Client Component xử lý ấn nút Thêm vào giỏ và Mua ngay
 */
export default function AddToCartActions({ productId }: AddToCartActionsProps) {
  const router = useRouter();
  const { mutate: addToCart, isPending } = useAddToCart();
  const [quantity] = useState(1);

  const { data: wishlistIds } = useWishlistIds();
  const toggleWishlistMutation = useToggleWishlist();
  const isWishlisted = wishlistIds?.includes(productId) || false;

  const handleToggleWishlist = () => {
    if (!checkAuth()) return;
    toggleWishlistMutation.mutate(productId);
  };

  const checkAuth = () => {
    const token = getAuthToken();
    if (!token) {
      alert("Vui lòng đăng nhập để thực hiện tác vụ này!");
      router.push("/login");
      return false;
    }
    return true;
  };

  const handleAddToCart = () => {
    if (!checkAuth()) return;

    addToCart(
      { product_id: productId, quantity },
      {
        onSuccess: () => {
          alert("✅ Đã thêm sản phẩm vào giỏ hàng thành công!");
        },
        onError: (err: any) => {
          alert(err.message || "❌ Lỗi khi thêm vào giỏ hàng");
        },
      }
    );
  };

  const handleBuyNow = () => {
    if (!checkAuth()) return;

    addToCart(
      { product_id: productId, quantity },
      {
        onSuccess: () => {
          router.push("/cart");
        },
        onError: (err: any) => {
          alert(err.message || "❌ Không thể xử lý thao tác lúc này");
        },
      }
    );
  };

  return (
    <div className="flex flex-wrap gap-3 items-center">
      <button
        type="button"
        disabled={isPending}
        onClick={handleAddToCart}
        className="rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-50"
      >
        {isPending ? "Đang xử lý..." : "Thêm giỏ hàng"}
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={handleBuyNow}
        className="rounded-lg border border-primary px-6 py-3 text-sm font-semibold text-primary shadow-sm transition-colors hover:bg-neutral-50 disabled:opacity-50"
      >
        Mua ngay
      </button>
      <button
        type="button"
        disabled={toggleWishlistMutation.isPending}
        onClick={handleToggleWishlist}
        className={`flex items-center justify-center rounded-lg border p-3.5 shadow-sm transition-all hover:bg-neutral-50 active:scale-95 disabled:opacity-50 ${
          isWishlisted ? "border-red-200 bg-red-50 text-red-500" : "border-neutral-300 text-neutral-500"
        }`}
        title={isWishlisted ? "Xóa khỏi mục yêu thích" : "Thêm vào mục yêu thích"}
      >
        <Heart size={18} className={isWishlisted ? "fill-red-500 text-red-500" : ""} />
      </button>
    </div>
  );
}
