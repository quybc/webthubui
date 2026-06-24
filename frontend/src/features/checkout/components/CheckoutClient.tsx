"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, RefreshCw, CheckCircle2 } from "lucide-react";
import { useCartStore } from "@/features/cart/store/use-cart-store";
import { usePromotionStore } from "@/features/promotion/store/use-promotion-store";
import { useProfile } from "@/features/user/hooks/use-profile";
import { createOrderApi } from "@/features/checkout/api/checkout.api";
import { getAuthToken } from "@/lib/auth";
import type { OrderResponse } from "@/features/checkout/types/checkout.types";

const SHIPPING_FEE = 35_000;
const FREE_SHIP_THRESHOLD = 399_000;

const formatVND = (value: number | undefined | null) =>
  (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("vi-VN") + "đ";

export default function CheckoutClient() {
  const router = useRouter();
  const { cart, clearCart } = useCartStore();
  const { appliedDiscount, discountAmount, clearDiscount } = usePromotionStore();
  const { data: profile } = useProfile();

  const [isMounted, setIsMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [useAccountInfo, setUseAccountInfo] = useState(false);

  // Form states
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [notes, setNotes] = useState("");
  const [successOrder, setSuccessOrder] = useState<OrderResponse | null>(null);

  useEffect(() => {
    if (useAccountInfo && profile) {
      setCustomerName(profile.full_name || "");
      setPhone(profile.phone || "");
      setAddress(profile.address || "");
    }
  }, [useAccountInfo, profile]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-40 rounded-2xl bg-neutral-100" />
      </div>
    );
  }

  const isLoggedIn = Boolean(getAuthToken());

  if (!isLoggedIn) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border bg-white py-20 text-center">
        <p className="text-lg font-semibold">Vui lòng đăng nhập để thanh toán</p>
        <button
          onClick={() => router.push("/login")}
          className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
        >
          Đăng nhập ngay
        </button>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border bg-white py-20 text-center">
        <p className="text-lg font-semibold">Giỏ hàng của bạn đang trống</p>
        <button
          onClick={() => router.push("/products")}
          className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
        >
          Mua sắm ngay
        </button>
      </div>
    );
  }

  const subtotal = cart.total_amount;
  const shippingFee = subtotal >= FREE_SHIP_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = subtotal + shippingFee - discountAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || !address.trim()) {
      setError("Vui lòng điền đầy đủ Tên, Số điện thoại và Địa chỉ nhận hàng.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const shipping_address_full = `${customerName} - ${phone} - ${address} ${notes ? `(Ghi chú: ${notes})` : ""}`;
      
      const res = await createOrderApi({
        shipping_address: shipping_address_full.trim(),
        use_cart: true,
        discount_code: appliedDiscount?.code,
        payment_method: paymentMethod,
      });

      // Clear local states
      clearCart();
      clearDiscount();

      // Show Success Modal
      setSuccessOrder(res);
    } catch (err: any) {
      setError(err.message || "Có lỗi xảy ra khi tạo đơn hàng. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* --- FORM ĐIỀN THÔNG TIN --- */}
        <div className="space-y-4 rounded-2xl border border-border bg-white p-5 shadow-sm h-fit">
          <h2 className="text-lg font-bold text-foreground mb-2">Thông tin nhận hàng</h2>
          
          {profile && (
            <div className="flex items-center gap-2 mb-4 p-3 bg-neutral-50 rounded-xl border border-border">
              <input
                type="checkbox"
                id="useAccountInfo"
                checked={useAccountInfo}
                onChange={(e) => setUseAccountInfo(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
              />
              <label htmlFor="useAccountInfo" className="text-sm font-medium text-neutral-700 cursor-pointer select-none">
                Sử dụng thông tin tài khoản (Điền nhanh)
              </label>
            </div>
          )}

          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">Tên khách hàng <span className="text-red-500">*</span></label>
            <input
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="VD: Nguyễn Văn A"
              className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          
          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">Số điện thoại <span className="text-red-500">*</span></label>
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="VD: 0912345678"
              className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">Địa chỉ nhận hàng <span className="text-red-500">*</span></label>
            <textarea
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="VD: Số 123, Đường ABC, Quận XYZ, TP..."
              className="min-h-20 w-full rounded-xl border border-border px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">Ghi chú (nếu có)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Giao giờ hành chính, gọi trước khi giao..."
              className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* --- TÓM TẮT ĐƠN HÀNG --- */}
        <aside className="h-fit space-y-4 rounded-2xl border border-border bg-neutral-50 p-5 shadow-sm">
          <h2 className="text-base font-bold text-foreground">Tóm tắt đơn hàng</h2>

          <div className="space-y-2.5 text-sm text-neutral-600 border-b border-border pb-3">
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
            {appliedDiscount && (
              <div className="flex items-center justify-between text-emerald-600">
                <span>Mã giảm giá ({appliedDiscount.code})</span>
                <span className="font-medium">-{formatVND(discountAmount)}</span>
              </div>
            )}
          </div>

          <div className="pt-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Tổng cộng</span>
              <span className="text-xl font-bold text-primary">{formatVND(Math.max(0, total))}</span>
            </div>
            <p className="mt-1 text-xs text-neutral-400">Đã bao gồm VAT (nếu có)</p>
          </div>

          {/* --- PHƯƠNG THỨC THANH TOÁN --- */}
          <div className="border-t border-border pt-3">
            <label className="mb-1 block text-sm font-medium text-foreground">Phương thức thanh toán</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary bg-white"
            >
              <option value="COD">Thanh toán khi nhận hàng (COD)</option>
              <option value="BANK">Chuyển khoản ngân hàng (Sẽ liên hệ hỗ trợ)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-primary py-3.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50 mt-2"
          >
            {loading ? "ĐANG XỬ LÝ..." : "ĐẶT HÀNG NGAY"}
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
      </form>

      {/* --- MODAL ĐẶT HÀNG THÀNH CÔNG --- */}
      {successOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-4">
              <CheckCircle2 size={32} />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-1">Đặt hàng thành công!</h3>
            <p className="text-sm text-neutral-500 mb-4">
              Mã đơn hàng: <span className="font-semibold text-foreground">#{successOrder.id}</span>
            </p>
            <p className="text-sm text-neutral-600 mb-6 px-2">
              Cảm ơn bạn đã mua sắm. Chúng tôi sẽ sớm liên hệ xác nhận đơn hàng của bạn.
            </p>
            <div className="space-y-2">
              <button
                onClick={() => router.push("/")}
                className="w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Về trang chủ
              </button>
              <button
                onClick={() => router.push("/account")}
                className="w-full rounded-full bg-neutral-100 py-2.5 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-200"
              >
                Xem lịch sử đơn hàng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
