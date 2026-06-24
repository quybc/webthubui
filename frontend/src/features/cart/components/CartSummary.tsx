"use client";

import Link from "next/link";
import { ShieldCheck, RefreshCw } from "lucide-react";
import type { CartData } from "@/features/cart/types/cart.types";
import { useClearCart } from "@/features/cart/hooks/use-cart";
import { useState } from "react";
import { usePromotionStore } from "@/features/promotion/store/use-promotion-store";
import { validateDiscount } from "@/features/promotion/api/promotion.api";

type CartSummaryProps = {
  cart: CartData;
};

/** Định dạng số tiền VND an toàn - không crash khi value là undefined/null/NaN */
const formatVND = (value: number | undefined | null) =>
  (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("vi-VN") + "đ";
const SHIPPING_FEE = 35_000;
const FREE_SHIP_THRESHOLD = 399_000;

/**
 * Hiển thị tóm tắt đơn hàng (cột bên phải trang giỏ hàng).
 */
export default function CartSummary({ cart }: CartSummaryProps) {
  const clearMutation = useClearCart();
  const [promoCode, setPromoCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { appliedDiscount, discountAmount, setAppliedDiscount, clearDiscount } = usePromotionStore();

  const subtotal = cart.total_amount;
  const shippingFee = subtotal >= FREE_SHIP_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = subtotal + shippingFee - discountAmount;

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    setLoading(true);
    setError("");
    try {
      const data = await validateDiscount(promoCode, subtotal);
      setAppliedDiscount(data.discount, data.discount_amount);
      setPromoCode("");
    } catch (err: any) {
      setError(err.message || "Mã giảm giá không hợp lệ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="h-fit space-y-4 rounded-2xl border border-border bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-foreground">Tóm tắt đơn hàng</h2>

      <div className="space-y-2.5 text-sm text-neutral-600">
        <div className="flex items-center justify-between">
          <span>Tạm tính ({cart.item_count} sản phẩm)</span>
          <span className="font-medium text-foreground">{formatVND(subtotal)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Phí vận chuyển</span>
          {shippingFee === 0 ? (
            <span className="font-medium text-emerald-600">Miễn phí</span>
          ) : (
            <span className="font-medium text-foreground">{formatVND(shippingFee)}</span>
          )}
        </div>
        {shippingFee > 0 && (
          <p className="text-xs text-neutral-400">
            Mua thêm {formatVND(FREE_SHIP_THRESHOLD - subtotal)} để được freeship!
          </p>
        )}
      </div>

      {/* -- Mã giảm giá -- */}
      <div className="border-t border-border pt-3">
        <label className="mb-1 block text-xs font-semibold text-neutral-600">Mã giảm giá</label>
        {appliedDiscount ? (
          <div className="flex items-center justify-between rounded-xl border border- emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <div>
              <span className="font-bold">{appliedDiscount.code}</span>
              <span className="ml-1 text-xs">(-{formatVND(discountAmount)})</span>
            </div>
            <button onClick={clearDiscount} className="text-xs font-medium text-red-500 hover:underline">
              Hủy
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Nhập mã..."
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              className="flex-1 rounded-xl border border-border px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <button
              onClick={handleApplyPromo}
              disabled={loading || !promoCode.trim()}
              className="rounded-xl bg-neutral-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-neutral-800 disabled:opacity-40"
            >
              {loading ? "Đang áp dụng..." : "Áp dụng"}
            </button>
          </div>
        )}
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
      </div>

      <div className="border-t border-border pt-3">
        {discountAmount > 0 && (
          <div className="mb-2 flex items-center justify-between text-sm text-neutral-600">
            <span>Giảm giá</span>
            <span className="font-medium text-red-500">-{formatVND(discountAmount)}</span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="font-semibold text-foreground">Tổng cộng</span>
          <span className="text-xl font-bold text-primary">{formatVND(Math.max(0, total))}</span>
        </div>
        <p className="mt-1 text-xs text-neutral-400">Đã bao gồm VAT (nếu có)</p>
      </div>

      <Link
        href="/checkout"
        className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-white transition hover:opacity-90"
      >
        TIẾN HÀNH THANH TOÁN
      </Link>

      <button
        onClick={() => clearMutation.mutate()}
        disabled={clearMutation.isPending}
        className="w-full text-center text-xs text-neutral-400 hover:text-red-500 disabled:opacity-40"
      >
        Xóa toàn bộ giỏ hàng
      </button>

      <div className="space-y-1.5 border-t border-border pt-3">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
          <span>Cam kết hàng chính hãng 100%</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <RefreshCw size={14} className="text-emerald-600 shrink-0" />
          <span>Đổi trả trong 30 ngày</span>
        </div>
      </div>
    </aside>
  );
}
