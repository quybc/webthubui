"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCartStore } from "@/features/cart/store/use-cart-store";
import { useCart } from "@/features/cart/hooks/use-cart";

import { useEffect } from "react";
import { getAuthToken } from "@/lib/auth";

/**
 * Biểu tượng giỏ hàng hiển thị số lượng từ Zustand store.
 * Tự động đồng bộ số lượng từ API khi user đăng nhập.
 */
export default function CartIcon() {
  // Sync giỏ hàng ngay khi mount (nếu đăng nhập)
  useCart();

  const itemCount = useCartStore((s) => s.itemCount);
  const isLoggedIn = typeof window !== "undefined" && Boolean(getAuthToken());

  useEffect(() => {
    if (!isLoggedIn) {
      const localCartStr = localStorage.getItem("guest_cart") || "[]";
      try {
        const items = JSON.parse(localCartStr);
        if (Array.isArray(items)) {
          const count = items.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0);
          useCartStore.setState({ itemCount: count });
        }
      } catch {}
    }
  }, [isLoggedIn]);

  return (
    <Link
      href="/cart"
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-foreground hover:border-primary hover:text-primary transition"
      aria-label="Giỏ hàng"
    >
      <ShoppingCart size={18} />
      {itemCount > 0 ? (
        <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-white">
          {itemCount > 99 ? "99+" : itemCount}
        </span>
      ) : null}
    </Link>
  );
}
