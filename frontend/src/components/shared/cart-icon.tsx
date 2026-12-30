"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Minus, Plus, ShoppingBag, ShoppingCart, Trash2, X } from "lucide-react";
import { useCartStore } from "@/features/cart/store/use-cart-store";
import { useCart, useRemoveCartItem, useUpdateCartItem } from "@/features/cart/hooks/use-cart";
import { getAuthToken } from "@/lib/auth";

const formatVND = (v: number) => `${(Number.isFinite(v) ? v : 0).toLocaleString("vi-VN")}đ`;

const resolveImage = (image: string | null | undefined) => {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  if (image && /^https?:\/\//i.test(image)) return image;
  if (image) return `${apiUrl}${image.startsWith("/") ? "" : "/"}${image}`;
  return "/file.svg";
};

/**
 * Biểu tượng giỏ hàng:
 * - Desktop (lg+): điều hướng thẳng tới /cart.
 * - Mobile (< lg): mở ngăn giỏ hàng bên phải, chữ to rõ dễ thao tác cho người lớn tuổi.
 */
export default function CartIcon() {
  useCart();

  const pathname = usePathname();
  const cart = useCartStore((s) => s.cart);
  const itemCount = useCartStore((s) => s.itemCount);
  const updateMutation = useUpdateCartItem();
  const removeMutation = useRemoveCartItem();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    if (!mounted) return;
    const isLoggedIn = Boolean(getAuthToken());
    if (!isLoggedIn) {
      const localCartStr = localStorage.getItem("guest_cart") || "[]";
      try {
        const items = JSON.parse(localCartStr);
        if (Array.isArray(items)) {
          const count = items.reduce((sum: number, item: { quantity?: number }) => sum + (item.quantity || 0), 0);
          useCartStore.setState({ itemCount: count });
        }
      } catch {}
    }
  }, [mounted, drawerOpen]);

  const badge = itemCount > 0 ? (
    <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-white">
      {itemCount > 99 ? "99+" : itemCount}
    </span>
  ) : null;

  const items = cart?.items || [];
  const subtotal = Number(cart?.total_amount || 0);
  const isBusy = updateMutation.isPending || removeMutation.isPending;

  return (
    <>
      {/* Desktop: link trực tiếp */}
      <Link
        href="/cart"
        className="relative hidden h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-foreground transition hover:border-primary hover:text-primary lg:inline-flex"
        aria-label="Giỏ hàng"
      >
        <ShoppingCart size={18} />
        {badge}
      </Link>

      {/* Mobile: nút mở drawer */}
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-foreground transition hover:border-primary hover:text-primary lg:hidden"
        aria-label="Mở giỏ hàng"
        aria-expanded={drawerOpen}
      >
        <ShoppingCart size={18} />
        {badge}
      </button>

      {/* Mobile Drawer — portal ra body, z-50 để không bị nút chat đè lên nút Thanh toán */}
      {mounted && drawerOpen && createPortal(
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Giỏ hàng của bạn"
        >
          <button
            type="button"
            aria-label="Đóng giỏ hàng"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-x-0 top-8 bottom-0 bg-black/20"
          />

          <aside className="absolute right-0 top-8 bottom-0 flex w-[88vw] max-w-[360px] flex-col overflow-hidden rounded-tl-2xl border-l border-t border-border bg-white shadow-[-10px_0_30px_rgba(0,0,0,0.12)]">
            {/* Header rõ ràng, nút đóng to dễ bấm */}
            <div className="flex items-center justify-between border-b border-border bg-accent/60 px-4 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag size={22} className="text-primary" />
                <h2 className="text-lg font-extrabold text-foreground">
                  Giỏ hàng ({itemCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng giỏ hàng"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-neutral-700 shadow-xs active:scale-95"
              >
                <X size={20} />
              </button>
            </div>

            {/* Danh sách sản phẩm: chữ to, ảnh rõ, nút tăng giảm rộng rãi */}
            <div className="flex-1 overflow-y-auto p-4">
              {items.length > 0 ? (
                <ul className="space-y-3">
                  {items.map((item) => {
                    const price = Number(item.item_price ?? item.price_retail ?? 0);
                    return (
                      <li
                        key={item.id}
                        className={`rounded-2xl border border-border bg-white p-3 shadow-xs transition-opacity ${
                          isBusy ? "opacity-60" : ""
                        }`}
                      >
                        <div className="flex gap-3">
                          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                            <Image
                              src={resolveImage(item.image)}
                              alt={item.name || "Sản phẩm"}
                              fill
                              sizes="64px"
                              className="object-contain p-1.5"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-bold leading-snug text-foreground">
                              {item.name || "Sản phẩm"}
                            </p>
                            {Array.isArray(item.variant_options) && item.variant_options.length > 0 ? (
                              <span className="mt-1 inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#1f6a52]">
                                Phân loại: {item.variant_options.join(", ")}
                              </span>
                            ) : null}
                            <p className="mt-1 text-base font-extrabold text-primary">
                              {formatVND(price)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5">
                          <div className="flex items-center gap-1.5 rounded-xl border border-border bg-neutral-50 p-1">
                            <button
                              type="button"
                              disabled={item.quantity <= 1 || isBusy}
                              onClick={() =>
                                updateMutation.mutate({
                                  itemId: item.id,
                                  payload: { quantity: item.quantity - 1 },
                                })
                              }
                              aria-label="Giảm số lượng"
                              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-neutral-700 shadow-xs active:scale-95 disabled:opacity-40"
                            >
                              <Minus size={16} />
                            </button>
                            <span className="w-9 text-center text-base font-bold text-foreground">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={item.quantity >= item.stock || isBusy}
                              onClick={() =>
                                updateMutation.mutate({
                                  itemId: item.id,
                                  payload: { quantity: item.quantity + 1 },
                                })
                              }
                              aria-label="Tăng số lượng"
                              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-neutral-700 shadow-xs active:scale-95 disabled:opacity-40"
                            >
                              <Plus size={16} />
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => removeMutation.mutate(item.id)}
                            className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-40"
                          >
                            <Trash2 size={15} />
                            Xóa
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : itemCount > 0 ? (
                <div className="rounded-2xl border border-border bg-accent/50 p-5 text-center">
                  <p className="text-base font-semibold text-foreground">
                    Bạn có <strong>{itemCount}</strong> sản phẩm trong giỏ.
                  </p>
                  <p className="mt-1.5 text-sm text-neutral-600">
                    Bấm <strong>Xem chi tiết giỏ hàng</strong> bên dưới để kiểm tra và chọn mã giảm giá.
                  </p>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                  <ShoppingCart size={44} className="text-neutral-300" />
                  <p className="mt-3 text-base font-bold text-neutral-700">Giỏ hàng đang trống</p>
                  <Link
                    href="/products"
                    onClick={() => setDrawerOpen(false)}
                    className="mt-4 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white"
                  >
                    Xem sản phẩm
                  </Link>
                </div>
              )}
            </div>

            {/* Footer: Tổng tiền rõ ràng + 2 nút lớn xếp dọc dễ bấm */}
            <div className="space-y-2.5 border-t border-border bg-neutral-50 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {subtotal > 0 && (
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-base font-semibold text-neutral-700">Tổng tạm tính</span>
                  <span className="text-xl font-extrabold text-primary">{formatVND(subtotal)}</span>
                </div>
              )}
              <Link
                href="/checkout"
                onClick={() => setDrawerOpen(false)}
                className="flex w-full items-center justify-center rounded-xl bg-primary py-3.5 text-base font-bold text-white shadow-sm active:scale-[0.99]"
              >
                Thanh toán ngay
              </Link>
              <Link
                href="/cart"
                onClick={() => setDrawerOpen(false)}
                className="flex w-full items-center justify-center rounded-xl border-2 border-primary bg-white py-3 text-sm font-bold text-primary hover:bg-emerald-50"
              >
                Xem chi tiết giỏ hàng
              </Link>
            </div>
          </aside>
        </div>,
        document.body,
      )}
    </>
  );
}
