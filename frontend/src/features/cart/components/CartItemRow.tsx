"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { CartItem } from "@/features/cart/types/cart.types";
import { useUpdateCartItem, useRemoveCartItem } from "@/features/cart/hooks/use-cart";

type CartItemRowProps = {
  item: CartItem;
};

/** Định dạng số tiền VND an toàn - không crash khi value là undefined/null/NaN */
const formatVND = (value: number | undefined | null) =>
  (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("vi-VN") + "đ";

/**
 * Hiển thị một hàng sản phẩm trong bảng giỏ hàng.
 */
export default function CartItemRow({ item }: CartItemRowProps) {
  const updateMutation = useUpdateCartItem();
  const removeMutation = useRemoveCartItem();

  const handleQuantityChange = (delta: number) => {
    const newQty = item.quantity + delta;
    if (newQty < 1) return;
    if (newQty > item.stock) return;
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
  }, [imageUrl]);  const isPending = updateMutation.isPending || removeMutation.isPending;
  
  const itemName = item.name || (item as any).Product?.name || "Sản phẩm";
  const itemBrand = item.brand || (item as any).Product?.brand || "Thương hiệu";
  const itemPrice = item.item_price ?? (item as any).Product?.item_price ?? 0;
  const itemSubtotal = item.subtotal ?? (item as any).Product?.subtotal ?? 0;

  return (
    <div
      className={`grid grid-cols-1 gap-4 border-b border-border px-4 py-4 last:border-b-0 md:grid-cols-[80px_1fr_140px_130px_140px_44px] md:items-center transition-opacity ${isPending ? "opacity-60 pointer-events-none" : ""}`}
    >
      {/* Ảnh sản phẩm */}
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
        <Image
          src={imgSrc}
          alt={itemName}
          fill
          sizes="80px"
          className="object-contain p-2"
          onError={() => setImgSrc("/file.svg")}
        />
      </div>

      {/* Tên & thương hiệu */}
      <div className="min-w-0 space-y-1">
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">{itemName}</p>
        <p className="text-xs text-neutral-500">{itemBrand}</p>
        
        {item.is_wholesale_price && (
          <span className="inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
            Giá khách sỉ
          </span>
        )}
        {item.is_flash_sale &&
          ((item.is_wholesale_price && item.apply_for_wholesale) ||
            (!item.is_wholesale_price && item.apply_for_retail)) && (
            <span className="ml-1 inline-block rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-600">
              Flash -{item.flash_sale_percent}%
            </span>
          )}
      </div>

      {/* Đơn giá */}
      <div className="text-sm">
        <p className="font-semibold text-primary">{formatVND(itemPrice)}</p>
        {itemPrice < (item.is_wholesale_price ? item.price_wholesale : item.price_retail) && (
          <p className="text-xs text-neutral-400 line-through">
            {formatVND(item.is_wholesale_price ? item.price_wholesale : item.price_retail)}
          </p>
        )}
      </div>

      {/* Số lượng */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => handleQuantityChange(-1)}
          disabled={item.quantity <= 1 || isPending}
          className="flex h-8 w-8 items-center justify-center rounded border border-border text-neutral-600 hover:border-primary hover:text-primary disabled:opacity-40"
          aria-label="Giảm số lượng"
        >
          <Minus size={14} />
        </button>
        <span className="w-10 text-center text-sm font-medium">{item.quantity}</span>
        <button
          onClick={() => handleQuantityChange(1)}
          disabled={item.quantity >= item.stock || isPending}
          className="flex h-8 w-8 items-center justify-center rounded border border-border text-neutral-600 hover:border-primary hover:text-primary disabled:opacity-40"
          aria-label="Tăng số lượng"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Thành tiền */}
      <p className="text-sm font-bold text-foreground">{formatVND(item.subtotal)}</p>

      {/* Nút xóa */}
      <button
        onClick={() => removeMutation.mutate(item.id)}
        disabled={isPending}
        className="flex h-8 w-8 items-center justify-center rounded text-neutral-400 hover:text-red-500 disabled:opacity-40"
        aria-label="Xóa khỏi giỏ hàng"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
