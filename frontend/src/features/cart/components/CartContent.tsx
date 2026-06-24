"use client";

import { useState, useEffect } from "react";
import { ShoppingCart, ArrowLeft } from "lucide-react";
import Link from "next/link";
import Breadcrumb from "@/components/shared/breadcrumb";
import CartItemRow from "@/features/cart/components/CartItemRow";
import CartSummary from "@/features/cart/components/CartSummary";
import { useCart } from "@/features/cart/hooks/use-cart";
import { getAuthToken } from "@/lib/auth";

/**
 * Skeleton loader cho bảng hàng giỏ.
 */
function CartSkeleton() {
  return (
    <div className="animate-pulse space-y-4 rounded-2xl border border-border bg-white p-5">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <div className="h-20 w-20 rounded-lg bg-neutral-200 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-3/4 rounded bg-neutral-200" />
            <div className="h-3 w-1/2 rounded bg-neutral-200" />
          </div>
          <div className="h-4 w-20 rounded bg-neutral-200" />
        </div>
      ))}
    </div>
  );
}

/**
 * Trạng thái giỏ rỗng.
 */
function EmptyCart() {
  return (
    <div className="flex flex-col items-center justify-center gap-6 rounded-2xl border border-dashed border-border bg-white py-20 text-center">
      <ShoppingCart size={48} className="text-neutral-300" />
      <div>
        <p className="text-lg font-semibold text-foreground">Giỏ hàng của bạn đang trống</p>
        <p className="mt-1 text-sm text-neutral-500">Hãy thêm sản phẩm để bắt đầu mua sắm nhé!</p>
      </div>
      <Link
        href="/products"
        className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
      >
        <ArrowLeft size={16} />
        Tiếp tục mua sắm
      </Link>
    </div>
  );
}

export default function CartContent() {
  /**
   * Dùng state thay vì đọc trực tiếp để tránh hydration mismatch.
   * - Server render: isMounted = false → hiện skeleton
   * - Client mount: isMounted = true → đọc từ localStorage
   */
  const [isMounted, setIsMounted] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(Boolean(getAuthToken()));
    setIsMounted(true);
  }, []);

  const { data: cart, isLoading } = useCart();

  // Chưa mount hoặc đang kiểm tra auth → hiện skeleton
  if (!isMounted) {
    return (
      <main className="container-shop space-y-4 py-6">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Giỏ hàng" }]} />
        <h1 className="text-2xl font-bold text-foreground">Giỏ hàng</h1>
        <div className="grid gap-6 lg:grid-cols-[1fr_330px]">
          <CartSkeleton />
          <div className="h-52 animate-pulse rounded-2xl bg-neutral-100" />
        </div>
      </main>
    );
  }

  if (!isLoggedIn) {
    return (
      <main className="container-shop space-y-6 py-6">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Giỏ hàng" }]} />
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-white py-20 text-center">
          <ShoppingCart size={48} className="text-neutral-300" />
          <p className="text-lg font-semibold">Vui lòng đăng nhập để xem giỏ hàng</p>
          <Link
            href="/login"
            className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container-shop space-y-4 py-6">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Giỏ hàng" }]} />
      <h1 className="text-2xl font-bold text-foreground">
        Giỏ hàng {cart && cart.item_count > 0 ? `(${cart.item_count} sản phẩm)` : ""}
      </h1>

      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_330px]">
          <CartSkeleton />
          <div className="h-52 animate-pulse rounded-2xl bg-neutral-100" />
        </div>
      ) : !cart || cart.items.length === 0 ? (
        <EmptyCart />
      ) : (
        <section className="grid gap-6 lg:grid-cols-[1fr_330px]">
          {/* Bảng sản phẩm */}
          <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
            {/* Header bảng - chỉ hiện trên desktop */}
            <div className="hidden grid-cols-[80px_1fr_140px_130px_140px_44px] gap-4 border-b border-border bg-neutral-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 md:grid">
              <span>Sản phẩm</span>
              <span />
              <span>Đơn giá</span>
              <span>Số lượng</span>
              <span>Thành tiền</span>
              <span />
            </div>
            {cart.items.map((item) => (
              <CartItemRow key={item.id} item={item} />
            ))}
            <div className="px-4 py-3">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                <ArrowLeft size={14} />
                Tiếp tục mua sắm
              </Link>
            </div>
          </div>

          {/* Tóm tắt đơn hàng */}
          <CartSummary cart={cart} />
        </section>
      )}
    </main>
  );
}
