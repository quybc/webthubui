"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, RefreshCw, ShieldCheck, Ticket } from "lucide-react";
import type { CartData } from "@/features/cart/types/cart.types";
import { useClearCart } from "@/features/cart/hooks/use-cart";
import { usePromotionStore } from "@/features/promotion/store/use-promotion-store";
import { listPublicDiscounts, validateDiscount } from "@/features/promotion/api/promotion.api";
import { getPublicSystemSettings } from "@/features/admin/api/admin.api";
import type { Promotion } from "@/features/promotion/types/promotion.types";

type CartSummaryProps = {
  cart: CartData;
};

const formatVND = (value: number | undefined | null) =>
  (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("vi-VN") + "đ";
const SHIPPING_FEE = 35_000;
const FREE_SHIP_THRESHOLD = 399_000;

export default function CartSummary({ cart }: CartSummaryProps) {
  const clearMutation = useClearCart();
  const [promoCode, setPromoCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [applyingCode, setApplyingCode] = useState<string | null>(null);
  const [savedCodes, setSavedCodes] = useState<string[]>([]);
  const [allDiscounts, setAllDiscounts] = useState<Promotion[]>([]);
  const [showSavedList, setShowSavedList] = useState(true);

  const { appliedDiscount, discountAmount, setAppliedDiscount, clearDiscount } = usePromotionStore();
  const { data: publicSettings } = useQuery({
    queryKey: ["public-system-settings"],
    queryFn: getPublicSystemSettings,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem("saved_vouchers");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedCodes(parsed);
      }
    } catch {}
    listPublicDiscounts()
      .then((data) => setAllDiscounts(data))
      .catch(() => {});
  }, []);

  const configuredFlatFee = Number(publicSettings?.shipping_fee_flat);
  const baseShippingFee = Number.isFinite(configuredFlatFee) && configuredFlatFee >= 0 ? configuredFlatFee : SHIPPING_FEE;
  const freeShipEnabled = publicSettings?.shipping_free_enabled !== "false";
  const configuredThreshold = Number(publicSettings?.shipping_free_threshold);
  const freeShipThreshold =
    Number.isFinite(configuredThreshold) && configuredThreshold > 0 ? configuredThreshold : FREE_SHIP_THRESHOLD;

  const subtotal = cart.total_amount;
  const shippingFee = freeShipEnabled && subtotal >= freeShipThreshold ? 0 : baseShippingFee;
  const total = subtotal + shippingFee - discountAmount;

  const savedVouchers = useMemo(() => {
    if (!savedCodes.length) return [];
    const matched = allDiscounts.filter((d) => d.code && savedCodes.includes(d.code));
    // Đưa mã đủ điều kiện lên đầu cho dễ chọn
    return matched.sort((a, b) => {
      const aOk = subtotal >= Number(a.min_order_amount || 0) ? 1 : 0;
      const bOk = subtotal >= Number(b.min_order_amount || 0) ? 1 : 0;
      return bOk - aOk;
    });
  }, [allDiscounts, savedCodes, subtotal]);

  const applyCode = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setLoading(true);
    setApplyingCode(trimmed);
    setError("");
    try {
      const data = await validateDiscount(trimmed, subtotal);
      setAppliedDiscount(data.discount, data.discount_amount);
      setPromoCode("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Mã giảm giá không hợp lệ");
    } finally {
      setLoading(false);
      setApplyingCode(null);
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
        {freeShipEnabled && shippingFee > 0 && (
          <p className="text-xs text-neutral-400">
            Mua thêm {formatVND(freeShipThreshold - subtotal)} để được freeship!
          </p>
        )}
      </div>

      {/* -- Mã giảm giá -- */}
      <div className="space-y-3 border-t border-border pt-3">
        <label className="block text-xs font-semibold text-neutral-600">Mã giảm giá</label>
        {appliedDiscount ? (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <div>
              <span className="font-bold">{appliedDiscount.code}</span>
              <span className="ml-1 text-xs">(-{formatVND(discountAmount)})</span>
            </div>
            <button type="button" onClick={clearDiscount} className="text-xs font-semibold text-red-500 hover:underline">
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
              onKeyDown={(e) => e.key === "Enter" && applyCode(promoCode)}
              className="min-w-0 flex-1 rounded-xl border border-border px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <button
              type="button"
              onClick={() => applyCode(promoCode)}
              disabled={loading || !promoCode.trim()}
              className="shrink-0 whitespace-nowrap rounded-xl bg-neutral-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-neutral-800 disabled:opacity-40"
            >
              {loading && !applyingCode ? "..." : "Áp dụng"}
            </button>
          </div>
        )}
        {error && <p className="text-xs text-red-500">{error}</p>}

        {/* Danh sách mã đã lưu */}
        {savedVouchers.length > 0 && !appliedDiscount && (
          <div className="rounded-xl border border-dashed border-primary/30 bg-accent/40 p-2.5">
            <button
              type="button"
              onClick={() => setShowSavedList((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-bold text-primary"
            >
              <span className="inline-flex items-center gap-1.5">
                <Ticket size={14} />
                Mã đã lưu ({savedVouchers.length})
              </span>
              {showSavedList ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showSavedList && (
              <div className="mt-2.5 max-h-56 space-y-2 overflow-y-auto pr-0.5">
                {savedVouchers.map((v) => {
                  const minOrder = Number(v.min_order_amount || 0);
                  const eligible = subtotal >= minOrder;
                  const missing = Math.max(0, minOrder - subtotal);
                  const isFreeShip = v.promotion_type === "free_shipping";
                  const badgeText = isFreeShip
                    ? "SHIP"
                    : v.discount_type === "percentage"
                      ? `-${v.discount_value}%`
                      : `-${v.discount_value >= 1000 ? `${v.discount_value / 1000}K` : v.discount_value}`;

                  return (
                    <div
                      key={v.id}
                      className={`flex items-center gap-2.5 rounded-xl border bg-white p-2.5 transition ${
                        eligible ? "border-primary/25 shadow-xs" : "border-slate-200 opacity-65"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-14 shrink-0 flex-col items-center justify-center rounded-lg text-[10px] font-black ${
                          isFreeShip
                            ? "bg-blue-50 text-blue-700"
                            : eligible
                              ? "bg-emerald-50 text-primary"
                              : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {badgeText}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-foreground">{v.code}</p>
                        <p className="truncate text-[10px] text-neutral-500">
                          {minOrder > 0 ? `Đơn từ ${formatVND(minOrder)}` : "Mọi đơn hàng"}
                        </p>
                        {!eligible && (
                          <p className="text-[10px] font-medium text-amber-700">
                            Mua thêm {formatVND(missing)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!eligible || loading}
                        onClick={() => applyCode(v.code)}
                        className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition ${
                          eligible
                            ? "bg-primary text-white hover:bg-[#16513e] disabled:opacity-50"
                            : "bg-slate-100 text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        {applyingCode === v.code ? "..." : "Dùng"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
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
        type="button"
        onClick={() => clearMutation.mutate()}
        disabled={clearMutation.isPending}
        className="w-full text-center text-xs text-neutral-400 hover:text-red-500 disabled:opacity-40"
      >
        Xóa toàn bộ giỏ hàng
      </button>

      <div className="space-y-1.5 border-t border-border pt-3">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <ShieldCheck size={14} className="shrink-0 text-emerald-600" />
          <span>Cam kết hàng chính hãng 100%</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <RefreshCw size={14} className="shrink-0 text-emerald-600" />
          <span>Đổi trả trong 30 ngày</span>
        </div>
      </div>
    </aside>
  );
}
