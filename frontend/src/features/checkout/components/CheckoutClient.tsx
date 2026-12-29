"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Check, CheckCircle2, ChevronDown, ChevronUp, Copy, Landmark, Loader2, MapPin, Plus, RefreshCw, Search, ShieldCheck, Ticket, X } from "lucide-react";
import { api } from "@/lib/axios";
import { getPublicSystemSettings } from "@/features/admin/api/admin.api";
import { useCartStore } from "@/features/cart/store/use-cart-store";
import { usePromotionStore } from "@/features/promotion/store/use-promotion-store";
import { listPublicDiscounts, validateDiscount } from "@/features/promotion/api/promotion.api";
import type { Promotion } from "@/features/promotion/types/promotion.types";
import { useProfile } from "@/features/user/hooks/use-profile";
import { useAddresses, useCreateAddress } from "@/features/user/hooks/use-addresses";
import { createOrderApi } from "@/features/checkout/api/checkout.api";
import { getAuthToken } from "@/lib/auth";
import type { OrderResponse } from "@/features/checkout/types/checkout.types";

const SHIPPING_FEE = 35_000;
const FREE_SHIP_THRESHOLD = 399_000;

const formatVND = (value: number | undefined | null) =>
  (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("vi-VN") + "đ";

export default function CheckoutClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { cart, clearCart } = useCartStore();
  const { appliedDiscount, discountAmount, setAppliedDiscount, clearDiscount } = usePromotionStore();
  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [applyingCode, setApplyingCode] = useState<string | null>(null);
  const [savedCodes, setSavedCodes] = useState<string[]>([]);
  const [allDiscounts, setAllDiscounts] = useState<Promotion[]>([]);
  const [showSavedList, setShowSavedList] = useState(true);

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
  const { data: profile } = useProfile();
  const { data: savedAddresses = [] } = useAddresses();
  const createAddressMutation = useCreateAddress();
  const [selectedAddressId, setSelectedAddressId] = useState<number | "new" | null>(null);
  const [saveAddressForNext, setSaveAddressForNext] = useState(true);

  useEffect(() => {
    if (selectedAddressId !== null) return;
    if (savedAddresses.length > 0) {
      const def = savedAddresses.find((a) => a.is_default) || savedAddresses[0];
      setSelectedAddressId(def.id);
    }
  }, [savedAddresses, selectedAddressId]);

  const activeSavedAddress =
    typeof selectedAddressId === "number"
      ? savedAddresses.find((a) => a.id === selectedAddressId) || null
      : null;
  const usingNewAddress = !activeSavedAddress;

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

  const [provinces, setProvinces] = useState<Array<{ code: number; name: string }>>([]);
  const [districts, setDistricts] = useState<Array<{ code: number; name: string }>>([]);
  const [wards, setWards] = useState<Array<{ code: number; name: string }>>([]);
  const [provinceCode, setProvinceCode] = useState("");
  const [districtCode, setDistrictCode] = useState("");
  const [wardCode, setWardCode] = useState("");
  const [locationError, setLocationError] = useState("");
  const [pickerType, setPickerType] = useState<"province" | "district" | "ward" | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");

  const selectedProvinceName = provinces.find((p) => String(p.code) === provinceCode)?.name || "";
  const selectedDistrictName = districts.find((d) => String(d.code) === districtCode)?.name || "";
  const selectedWardName = wards.find((w) => String(w.code) === wardCode)?.name || "";

  const pickerTitle =
    pickerType === "province"
      ? "Chọn Tỉnh / Thành phố"
      : pickerType === "district"
        ? "Chọn Quận / Huyện"
        : "Chọn Phường / Xã";

  const pickerItems = (
    pickerType === "province" ? provinces : pickerType === "district" ? districts : pickerType === "ward" ? wards : []
  ).filter((item) => item.name.toLowerCase().includes(pickerSearch.trim().toLowerCase()));

  const handleSelectPickerItem = (code: number) => {
    const val = String(code);
    if (pickerType === "province") setProvinceCode(val);
    if (pickerType === "district") setDistrictCode(val);
    if (pickerType === "ward") setWardCode(val);
    setPickerType(null);
    setPickerSearch("");
  };

  useEffect(() => {
    fetch("https://provinces.open-api.vn/api/p/")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProvinces(data);
      })
      .catch(() => setLocationError("Không tải được danh sách Tỉnh/Thành phố."));
  }, []);

  useEffect(() => {
    setDistricts([]);
    setWards([]);
    setDistrictCode("");
    setWardCode("");
    if (!provinceCode) return;
    fetch(`https://provinces.open-api.vn/api/p/${provinceCode}?depth=2`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.districts)) setDistricts(data.districts);
      })
      .catch(() => setLocationError("Không tải được danh sách Quận/Huyện."));
  }, [provinceCode]);

  useEffect(() => {
    setWards([]);
    setWardCode("");
    if (!districtCode) return;
    fetch(`https://provinces.open-api.vn/api/d/${districtCode}?depth=2`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.wards)) setWards(data.wards);
      })
      .catch(() => setLocationError("Không tải được danh sách Phường/Xã."));
  }, [districtCode]);
  const [successOrder, setSuccessOrder] = useState<OrderResponse | null>(null);
  const [paidConfirmed, setPaidConfirmed] = useState(false);
  const [qrSecondsLeft, setQrSecondsLeft] = useState(300);
  const [qrExpired, setQrExpired] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const { data: publicSettings } = useQuery({
    queryKey: ["public-system-settings"],
    queryFn: getPublicSystemSettings,
    staleTime: 5 * 60 * 1000,
  });

  const bankCode = publicSettings?.PAYMENT_BANK_CODE || "";
  const bankAccount = publicSettings?.PAYMENT_BANK_ACCOUNT || "";
  const bankAccountName = publicSettings?.PAYMENT_BANK_ACCOUNT_NAME || "";
  const isQrConfigured = Boolean(bankCode && bankAccount);
  const transferContent = successOrder ? `STB${successOrder.id}` : "";
  const orderAmount = successOrder ? Math.max(0, Math.round(Number(successOrder.total_amount || 0))) : 0;
  const qrUrl = isQrConfigured && successOrder
    ? `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(bankAccount)}-compact2.png?amount=${orderAmount}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(bankAccountName)}`
    : "";

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1500);
  };

  useEffect(() => {
    if (!successOrder || paymentMethod !== "BANK") {
      setQrSecondsLeft(300);
      setQrExpired(false);
      return;
    }
    const expiresMs = (successOrder as { payment_expires_at?: string | null }).payment_expires_at
      ? new Date((successOrder as { payment_expires_at?: string }).payment_expires_at!).getTime()
      : Date.now() + 5 * 60 * 1000;
    const syncRemaining = () => {
      const remain = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
      setQrSecondsLeft(remain);
      if (remain <= 0) setQrExpired(true);
    };
    syncRemaining();
    const secTimer = setInterval(syncRemaining, 1000);
    return () => clearInterval(secTimer);
  }, [successOrder, paymentMethod]);

  useEffect(() => {
    if (!successOrder || paymentMethod !== "BANK" || paidConfirmed || qrExpired) return;
    const poll = async () => {
      try {
        const res = await api.get(`/api/payments/order/${successOrder.id}/status`);
        if (res.data?.data?.paid) {
          setPaidConfirmed(true);
        } else if (res.data?.data?.expired || res.data?.data?.status === "cancelled") {
          setQrExpired(true);
          setQrSecondsLeft(0);
        }
      } catch {}
    };
    const timer = setInterval(poll, 4000);
    return () => clearInterval(timer);
  }, [successOrder, paymentMethod, paidConfirmed, qrExpired]);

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

  if (!successOrder && (!cart || cart.items.length === 0)) {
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

  const configuredFlatFee = Number(publicSettings?.shipping_fee_flat);
  const baseShippingFee = Number.isFinite(configuredFlatFee) && configuredFlatFee >= 0 ? configuredFlatFee : SHIPPING_FEE;
  const freeShipEnabled = publicSettings?.shipping_free_enabled !== "false";
  const configuredThreshold = Number(publicSettings?.shipping_free_threshold);
  const freeShipThreshold =
    Number.isFinite(configuredThreshold) && configuredThreshold > 0 ? configuredThreshold : FREE_SHIP_THRESHOLD;

  const subtotal = cart?.total_amount || 0;
  const shippingFee = freeShipEnabled && subtotal >= freeShipThreshold ? 0 : baseShippingFee;
  const total = subtotal + shippingFee - discountAmount;

  const savedVouchers = savedCodes.length
    ? allDiscounts
        .filter((d) => d.code && savedCodes.includes(d.code))
        .sort((a, b) => {
          const aOk = subtotal >= Number(a.min_order_amount || 0) ? 1 : 0;
          const bOk = subtotal >= Number(b.min_order_amount || 0) ? 1 : 0;
          return bOk - aOk;
        })
    : [];

  const handleApplyPromo = async (codeOverride?: string) => {
    const trimmed = (codeOverride ?? promoCode).trim();
    if (!trimmed) return;
    setPromoLoading(true);
    setApplyingCode(trimmed);
    setPromoError("");
    try {
      const data = await validateDiscount(trimmed, subtotal);
      setAppliedDiscount(data.discount, data.discount_amount);
      setPromoCode("");
    } catch (err: unknown) {
      setPromoError(err instanceof Error ? err.message : "Mã giảm giá không hợp lệ");
    } finally {
      setPromoLoading(false);
      setApplyingCode(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let finalName = customerName.trim();
    let finalPhone = phone.replace(/\s+/g, "");
    let fullAddr = "";
    let provinceName = "";
    let districtName = "";
    let wardName = "";

    if (activeSavedAddress) {
      finalName = activeSavedAddress.full_name;
      finalPhone = activeSavedAddress.phone.replace(/\s+/g, "");
      provinceName = activeSavedAddress.province;
      districtName = activeSavedAddress.district;
      wardName = activeSavedAddress.ward;
      fullAddr = `${activeSavedAddress.detailed_address}, ${wardName}, ${districtName}, ${provinceName}`;
    } else {
      if (!finalName || !finalPhone || !address.trim()) {
        setError("Vui lòng điền đầy đủ Tên, Số điện thoại và Địa chỉ nhận hàng.");
        return;
      }
      if (!/^(0|\+84)[0-9]{8,10}$/.test(finalPhone)) {
        setError("Số điện thoại không hợp lệ.");
        return;
      }
      provinceName = provinces.find((p) => String(p.code) === provinceCode)?.name || "";
      districtName = districts.find((d) => String(d.code) === districtCode)?.name || "";
      wardName = wards.find((w) => String(w.code) === wardCode)?.name || "";
      if (!provinceName || !districtName || !wardName) {
        setError("Vui lòng chọn đầy đủ Tỉnh/Thành phố, Quận/Huyện và Phường/Xã.");
        return;
      }
      if (address.trim().length < 5) {
        setError("Vui lòng nhập cụ thể số nhà, tên đường (tối thiểu 5 ký tự).");
        return;
      }
      fullAddr = `${address.trim()}, ${wardName}, ${districtName}, ${provinceName}`;
    }

    setLoading(true);
    setError("");

    try {
      if (usingNewAddress && saveAddressForNext) {
        await createAddressMutation
          .mutateAsync({
            full_name: finalName,
            phone: finalPhone,
            province: provinceName,
            district: districtName,
            ward: wardName,
            detailed_address: address.trim(),
            is_default: savedAddresses.length === 0,
          })
          .catch(() => {});
      }

      const shipping_address_full = `${finalName} - ${finalPhone} - ${fullAddr}${notes.trim() ? ` (Ghi chú: ${notes.trim()})` : ""}`;
      
      const res = await createOrderApi({
        shipping_address: shipping_address_full.trim(),
        use_cart: true,
        discount_code: appliedDiscount?.code,
        payment_method: paymentMethod,
      });

      // Clear local states & refresh cached orders/cart immediately
      clearCart();
      clearDiscount();
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      await queryClient.invalidateQueries({ queryKey: ["cart"] });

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
          
          {/* --- DANH SÁCH ĐỊA CHỈ ĐÃ LƯU (GIỐNG SHOPEE) --- */}
          {savedAddresses.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
                <MapPin size={14} className="text-primary" />
                Địa chỉ đã lưu
              </p>
              <div className="space-y-2">
                {savedAddresses.map((addr) => {
                  const selected = selectedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setSelectedAddressId(addr.id);
                        setError("");
                      }}
                      className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition ${
                        selected ? "border-primary bg-emerald-50/70" : "border-border bg-white hover:border-primary/40"
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">
                        {selected ? (
                          <CheckCircle2 size={18} className="text-primary" />
                        ) : (
                          <span className="block h-4.5 w-4.5 rounded-full border-2 border-neutral-300" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-foreground">
                          <span>{addr.full_name}</span>
                          <span className="text-xs font-medium text-neutral-500">• {addr.phone}</span>
                          {addr.is_default && (
                            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                              Mặc định
                            </span>
                          )}
                        </span>
                        <span className="block text-xs leading-relaxed text-neutral-600">
                          {addr.detailed_address}, {addr.ward}, {addr.district}, {addr.province}
                        </span>
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAddressId("new");
                    setError("");
                  }}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-xs font-bold transition ${
                    usingNewAddress
                      ? "border-primary bg-emerald-50/60 text-primary"
                      : "border-border text-neutral-600 hover:border-primary hover:text-primary"
                  }`}
                >
                  <Plus size={14} />
                  Dùng địa chỉ nhận hàng khác
                </button>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

          {usingNewAddress && (
            <>
              {profile && (
                <div className="flex items-center gap-2 p-3 bg-neutral-50 rounded-xl border border-border">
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

          {locationError && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{locationError}</p>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Tỉnh / Thành phố <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setPickerSearch("");
                  setPickerType("province");
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-3 text-left text-sm transition hover:border-primary/50"
              >
                <span className={`truncate ${selectedProvinceName ? "font-medium text-foreground" : "text-neutral-400"}`}>
                  {selectedProvinceName || "Chọn Tỉnh/TP"}
                </span>
                <ChevronDown size={16} className="shrink-0 text-neutral-400" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Quận / Huyện <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                disabled={!provinceCode || districts.length === 0}
                onClick={() => {
                  setPickerSearch("");
                  setPickerType("district");
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-3 text-left text-sm transition hover:border-primary/50 disabled:bg-neutral-100 disabled:text-neutral-400"
              >
                <span className={`truncate ${selectedDistrictName ? "font-medium text-foreground" : "text-neutral-400"}`}>
                  {selectedDistrictName || "Chọn Quận/Huyện"}
                </span>
                <ChevronDown size={16} className="shrink-0 text-neutral-400" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Phường / Xã <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                disabled={!districtCode || wards.length === 0}
                onClick={() => {
                  setPickerSearch("");
                  setPickerType("ward");
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-3 text-left text-sm transition hover:border-primary/50 disabled:bg-neutral-100 disabled:text-neutral-400"
              >
                <span className={`truncate ${selectedWardName ? "font-medium text-foreground" : "text-neutral-400"}`}>
                  {selectedWardName || "Chọn Phường/Xã"}
                </span>
                <ChevronDown size={16} className="shrink-0 text-neutral-400" />
              </button>
            </div>
          </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">Số nhà, tên đường <span className="text-red-500">*</span></label>
                <textarea
                  required
                  minLength={5}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="VD: Số 123, Đường Lâm Đình Trúc"
                  className="min-h-20 w-full rounded-xl border border-border px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-emerald-50/40 px-3.5 py-2.5 text-sm font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={saveAddressForNext}
                  onChange={(e) => setSaveAddressForNext(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-primary accent-primary"
                />
                <span>Lưu địa chỉ này cho lần mua sau</span>
              </label>
            </>
          )}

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
              <span>Tạm tính ({cart?.item_count || 0} sản phẩm)</span>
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
            <div className="space-y-1.5 border-t border-border/70 pt-2.5">
              <label className="block text-xs font-semibold text-neutral-600">Mã giảm giá</label>
              {appliedDiscount ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <div>
                    <span className="font-bold">{appliedDiscount.code}</span>
                    <span className="ml-1">(-{formatVND(discountAmount)})</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearDiscount}
                    className="font-semibold text-red-500 hover:underline"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Nhập mã giảm giá..."
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleApplyPromo();
                      }
                    }}
                    className="min-w-0 flex-1 rounded-xl border border-border bg-white px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyPromo()}
                    disabled={promoLoading || !promoCode.trim()}
                    className="shrink-0 whitespace-nowrap rounded-xl bg-neutral-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-40"
                  >
                    {promoLoading && !applyingCode ? "..." : "Áp dụng"}
                  </button>
                </div>
              )}
              {promoError && <p className="text-[11px] text-red-500">{promoError}</p>}

              {savedVouchers.length > 0 && !appliedDiscount && (
                <div className="mt-2 rounded-xl border border-dashed border-primary/30 bg-accent/40 p-2.5">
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
                    <div className="mt-2 max-h-52 space-y-2 overflow-y-auto pr-0.5">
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
                            className={`flex items-center gap-2 rounded-xl border bg-white p-2 transition ${
                              eligible ? "border-primary/25 shadow-xs" : "border-slate-200 opacity-65"
                            }`}
                          >
                            <div
                              className={`flex h-9 w-12 shrink-0 flex-col items-center justify-center rounded-lg text-[10px] font-black ${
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
                              disabled={!eligible || promoLoading}
                              onClick={() => handleApplyPromo(v.code)}
                              className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition ${
                                eligible
                                  ? "bg-primary text-white hover:bg-[#16513e] disabled:opacity-50"
                                  : "cursor-not-allowed bg-slate-100 text-slate-400"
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
          </div>

          <div className="pt-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Tổng cộng</span>
              <span className="text-xl font-bold text-primary">{formatVND(Math.max(0, total))}</span>
            </div>
            <p className="mt-1 text-xs text-neutral-400">Đã bao gồm VAT (nếu có)</p>
          </div>

          {/* --- PHƯƠNG THỨC THANH TOÁN --- */}
          <div className="space-y-2 border-t border-border pt-3">
            <label className="block text-sm font-semibold text-foreground">Phương thức thanh toán</label>
            <div className="space-y-2">
              {[
                {
                  value: "COD",
                  title: "Thanh toán khi nhận hàng (COD)",
                  desc: "Kiểm tra hàng rồi trả tiền mặt cho shipper.",
                  Icon: Banknote,
                },
                {
                  value: "BANK",
                  title: "Chuyển khoản ngân hàng",
                  desc: "Shop sẽ liên hệ gửi thông tin chuyển khoản.",
                  Icon: Landmark,
                },
              ].map((opt) => {
                const selected = paymentMethod === opt.value;
                const Icon = opt.Icon;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPaymentMethod(opt.value)}
                    className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition ${
                      selected
                        ? "border-primary bg-emerald-50/70"
                        : "border-border bg-white hover:border-primary/40"
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        selected ? "bg-primary text-white" : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      <Icon size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground">{opt.title}</span>
                      <span className="block text-xs text-neutral-500">{opt.desc}</span>
                    </span>
                    {selected ? (
                      <CheckCircle2 size={20} className="shrink-0 text-primary" />
                    ) : (
                      <span className="h-5 w-5 shrink-0 rounded-full border-2 border-neutral-300" />
                    )}
                  </button>
                );
              })}
            </div>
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

      {/* --- BOTTOM SHEET CHỌN TỈNH / QUẬN / PHƯỜNG --- */}
      {pickerType && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={pickerTitle}>
          <button
            type="button"
            aria-label="Đóng"
            onClick={() => setPickerType(null)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="relative flex max-h-[72vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h3 className="text-base font-bold text-foreground">{pickerTitle}</h3>
              <button
                type="button"
                onClick={() => setPickerType(null)}
                aria-label="Đóng"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-neutral-600 hover:bg-neutral-50"
              >
                <X size={18} />
              </button>
            </div>
            <div className="border-b border-border p-3">
              <div className="flex items-center gap-2 rounded-xl border border-border bg-neutral-50 px-3 py-2 focus-within:border-primary">
                <Search size={16} className="shrink-0 text-neutral-400" />
                <input
                  type="text"
                  autoFocus
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Tìm kiếm nhanh..."
                  className="w-full bg-transparent text-sm text-foreground outline-none"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-border/60 px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
              {pickerItems.map((item) => {
                const currentCode =
                  pickerType === "province" ? provinceCode : pickerType === "district" ? districtCode : wardCode;
                const selected = String(item.code) === currentCode;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelectPickerItem(item.code)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-3.5 text-left text-sm transition ${
                      selected ? "bg-emerald-50 font-bold text-primary" : "text-foreground hover:bg-neutral-50"
                    }`}
                  >
                    <span>{item.name}</span>
                    {selected && <Check size={18} className="shrink-0 text-primary" />}
                  </button>
                );
              })}
              {pickerItems.length === 0 && (
                <p className="py-8 text-center text-sm text-neutral-400">Không tìm thấy kết quả phù hợp.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL ĐẶT HÀNG THÀNH CÔNG / THANH TOÁN QR --- */}
      {successOrder && paymentMethod === "BANK" && !paidConfirmed ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="text-center">
              <h3 className="text-lg font-extrabold text-foreground">Quét mã QR để thanh toán</h3>
              <p className="mt-0.5 text-xs text-neutral-500">
                Mã đơn: <strong className="text-foreground">#{successOrder.id}</strong>
              </p>
            </div>

            {qrExpired ? (
              <div className="my-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-center space-y-1.5">
                <p className="text-sm font-bold text-rose-700">Đã hết thời gian thanh toán (5 phút)</p>
                <p className="text-xs text-rose-600">
                  Đơn hàng #{successOrder.id} đã được tự động hủy vì chưa nhận được chuyển khoản. Vui lòng đặt lại đơn mới nếu bạn vẫn muốn mua.
                </p>
              </div>
            ) : isQrConfigured ? (
              <>
                <div className="mt-3 flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-800">
                    Thời gian thanh toán còn lại:{" "}
                    {String(Math.floor(qrSecondsLeft / 60)).padStart(2, "0")}:
                    {String(qrSecondsLeft % 60).padStart(2, "0")}
                  </span>
                </div>
                <div className="my-4 flex justify-center rounded-2xl border border-border bg-neutral-50 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt={`VietQR thanh toán đơn ${successOrder.id}`}
                    className="h-auto w-60 rounded-xl object-contain"
                  />
                </div>

                <div className="space-y-2 rounded-xl border border-border bg-neutral-50/70 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500">Ngân hàng</span>
                    <span className="font-bold text-foreground">{bankCode}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500">Số TK</span>
                    <button
                      type="button"
                      onClick={() => copyText("acc", bankAccount)}
                      className="inline-flex items-center gap-1 font-bold text-foreground"
                    >
                      {bankAccount}
                      {copiedField === "acc" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} className="text-neutral-400" />}
                    </button>
                  </div>
                  {bankAccountName && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-neutral-500">Chủ TK</span>
                      <span className="font-bold text-foreground">{bankAccountName}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500">Số tiền</span>
                    <button
                      type="button"
                      onClick={() => copyText("amt", String(orderAmount))}
                      className="inline-flex items-center gap-1 font-extrabold text-primary"
                    >
                      {formatVND(orderAmount)}
                      {copiedField === "amt" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} className="text-neutral-400" />}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                    <span className="text-neutral-500">Nội dung CK</span>
                    <button
                      type="button"
                      onClick={() => copyText("code", transferContent)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-0.5 font-extrabold text-primary"
                    >
                      {transferContent}
                      {copiedField === "code" ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang chờ hệ thống tự động xác nhận chuyển khoản...</span>
                </div>
              </>
            ) : (
              <p className="my-4 rounded-xl bg-amber-50 p-3 text-center text-xs text-amber-900">
                Shop chưa cấu hình số tài khoản ngân hàng QR. Vui lòng xem đơn hàng hoặc liên hệ Zalo để được hỗ trợ thanh toán.
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => router.push("/account?tab=orders")}
                className="rounded-xl border border-border bg-white py-2.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
              >
                Xem đơn hàng
              </button>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="rounded-xl bg-primary py-2.5 text-xs font-bold text-white hover:opacity-90"
              >
                Về trang chủ
              </button>
            </div>
          </div>
        </div>
      ) : successOrder ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-4">
              <CheckCircle2 size={32} />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-1">
              {paidConfirmed ? "Thanh toán thành công!" : "Đặt hàng thành công!"}
            </h3>
            <p className="text-sm text-neutral-500 mb-4">
              Mã đơn hàng: <span className="font-semibold text-foreground">#{successOrder.id}</span>
            </p>
            <p className="text-sm text-neutral-600 mb-6 px-2">
              {paidConfirmed
                ? "Hệ thống đã nhận được chuyển khoản và tự động xác nhận đơn hàng của bạn."
                : "Cảm ơn bạn đã mua sắm. Chúng tôi sẽ sớm liên hệ xác nhận đơn hàng của bạn."}
            </p>
            <div className="space-y-2">
              <button
                onClick={() => router.push("/")}
                className="w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Về trang chủ
              </button>
              <button
                onClick={() => router.push("/account?tab=orders")}
                className="w-full rounded-full bg-neutral-100 py-2.5 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-200"
              >
                Xem lịch sử đơn hàng
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
