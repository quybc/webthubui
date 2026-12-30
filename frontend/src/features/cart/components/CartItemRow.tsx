"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { CartItem } from "@/features/cart/types/cart.types";
import { useRemoveCartItem, useUpdateCartItem } from "@/features/cart/hooks/use-cart";

type CartItemRowProps = {
  item: CartItem;
};

const formatVND = (value: number | undefined | null) =>
  (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("vi-VN") + "đ";

export default function CartItemRow({ item }: CartItemRowProps) {
  const updateMutation = useUpdateCartItem();
  const removeMutation = useRemoveCartItem();

  const handleQuantityChange = (delta: number) => {
    const newQty = item.quantity + delta;
    if (newQty < 1 || newQty > item.stock) return;
    updateMutation.mutate({ itemId: item.id, payload: { quantity: newQty } });
  };

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  const imageUrl =
    item.image && /^https?:\/\//i.test(item.image)
      ? item.image
      : item.image
        ? `${apiUrl}${item.image.startsWith("/") ? "" : "/"}${item.image}`
        : "/file.svg";

  const [imgSrc, setImgSrc] = useState(imageUrl);
  useEffect(() => {
    setImgSrc(imageUrl);
  }, [imageUrl]);

  const isPending = updateMutation.isPending || removeMutation.isPending;
  const itemName = item.name || (item as { Product?: { name?: string } }).Product?.name || "Sản phẩm";
  const itemBrand = item.brand || (item as { Product?: { brand?: string } }).Product?.brand || "";
  const itemPrice = Number(item.item_price ?? (item as { Product?: { item_price?: number } }).Product?.item_price ?? 0);
  const originalPrice = Number(item.price_retail || 0);
  const itemSubtotal = Number(item.subtotal ?? itemPrice * item.quantity);

  return (
    <div
      className={`flex gap-3 border-b border-border p-3.5 last:border-b-0 md:grid md:grid-cols-[80px_1fr_120px_120px_120px_40px] md:items-center md:gap-4 md:px-4 md:py-4 transition-opacity ${
        isPending ? "pointer-events-none opacity-60" : ""
      }`}
    >
      {/* Ảnh sản phẩm */}
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
        <Image
          src={imgSrc}
          alt={itemName}
          fill
          sizes="80px"
          className="object-contain p-2"
          onError={() => setImgSrc("/file.svg")}
        />
      </div>

      {/* Mobile: toàn bộ thông tin gọn trong 1 cột phải; Desktop: trải ngang */}
      <div className="flex min-w-0 flex-1 flex-col justify-between md:contents">
        {/* Tên + Brand + (Mobile: nút xóa) */}
        <div className="flex items-start justify-between gap-2 md:block md:min-w-0">
          <div className="min-w-0 space-y-0.5">
            <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">{itemName}</p>
            {Array.isArray(item.variant_options) && item.variant_options.length > 0 ? (
              <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                Phân loại: {item.variant_options.join(", ")}
              </span>
            ) : null}
            {itemBrand ? <p className="text-xs text-neutral-400">{itemBrand}</p> : null}
            {item.is_flash_sale && item.flash_sale_percent ? (
              <span className="inline-block rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-600">
                Flash -{item.flash_sale_percent}%
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => removeMutation.mutate(item.id)}
            disabled={isPending}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-500 disabled:opacity-40 md:hidden"
            aria-label="Xóa khỏi giỏ hàng"
          >
            <Trash2 size={15} />
          </button>
        </div>

        {/* Mobile bottom row: Giá + Stepper; Desktop: tách thành cột riêng */}
        <div className="mt-2 flex items-center justify-between gap-2 md:contents">
          {/* Đơn giá */}
          <div className="text-sm">
            <p className="font-bold text-primary">{formatVND(itemPrice)}</p>
            {itemPrice < originalPrice && (
              <p className="text-[11px] text-neutral-400 line-through">{formatVND(originalPrice)}</p>
            )}
          </div>

          {/* Số lượng */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-white p-0.5">
            <button
              type="button"
              onClick={() => handleQuantityChange(-1)}
              disabled={item.quantity <= 1 || isPending}
              className="flex h-7 w-7 items-center justify-center rounded text-neutral-600 hover:bg-neutral-100 hover:text-primary disabled:opacity-40"
              aria-label="Giảm số lượng"
            >
              <Minus size={13} />
            </button>
            <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
            <button
              type="button"
              onClick={() => handleQuantityChange(1)}
              disabled={item.quantity >= item.stock || isPending}
              className="flex h-7 w-7 items-center justify-center rounded text-neutral-600 hover:bg-neutral-100 hover:text-primary disabled:opacity-40"
              aria-label="Tăng số lượng"
            >
              <Plus size={13} />
            </button>
          </div>
        </div>

        {/* Desktop only: Thành tiền & Xóa */}
        <p className="hidden text-sm font-bold text-foreground md:block">{formatVND(itemSubtotal)}</p>
        <button
          type="button"
          onClick={() => removeMutation.mutate(item.id)}
          disabled={isPending}
          className="hidden h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-500 disabled:opacity-40 md:inline-flex"
          aria-label="Xóa khỏi giỏ hàng"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}
