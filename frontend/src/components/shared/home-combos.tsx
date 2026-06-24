"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Layers, Plus, ShoppingBag, Check, ChevronRight } from "lucide-react";
import type { Promotion } from "@/features/promotion/types/promotion.types";
import { listPublicDiscounts } from "@/features/promotion/api/promotion.api";
import { useAddBatchToCart } from "@/features/cart/hooks/use-cart";

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

const resolveProductImageUrl = (value: unknown) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  const normalized = raw.replace(/\\/g, "/");
  if (normalized.startsWith("/")) return `${apiBaseUrl}${normalized}`;
  return `${apiBaseUrl}/${normalized}`;
};

interface ComboProductCardProps {
  p: any;
  productComboPrice: number;
  productDetailPath: string;
  formatVND: (v: number) => string;
  isMobile?: boolean;
}

function ComboProductCard({ p, productComboPrice, productDetailPath, formatVND, isMobile = false }: ComboProductCardProps) {
  const [imageError, setImageError] = useState(false);
  const imageUrl = resolveProductImageUrl(p.cover_image || (p.images ? p.images[0] : ""));

  return (
    <div className={`rounded-2xl border border-slate-100 bg-white p-2.5 shadow-sm transition hover:scale-[1.02] hover:shadow-md ${
      isMobile ? "w-[124px] min-w-[124px] shrink-0 snap-start" : "w-36"
    }`}>
      <Link href={productDetailPath} className="relative block h-20 w-full bg-slate-50 rounded-xl overflow-hidden flex items-center justify-center">
        {imageError || !imageUrl ? (
          <div className="flex flex-col items-center justify-center text-slate-300">
            <ShoppingBag size={20} />
            <span className="text-[8px] font-bold mt-1 text-slate-400">Không có ảnh</span>
          </div>
        ) : (
          <Image
            src={imageUrl}
            alt={p.name}
            fill
            sizes="100px"
            className="object-contain p-1"
            onError={() => setImageError(true)}
          />
        )}
      </Link>
      <div className="mt-2 space-y-0.5">
        <Link
          href={productDetailPath}
          className="line-clamp-1 block text-[10px] font-black text-slate-800 hover:text-primary leading-tight"
        >
          {p.name}
        </Link>
        <div className="flex flex-col">
          <span className="text-[11px] font-black text-primary leading-tight">
            {formatVND(productComboPrice)}
          </span>
          <span className="text-[9px] text-neutral-400 line-through leading-none">
            {formatVND(p.price_retail)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function HomeCombos() {
  const [combos, setCombos] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [successId, setSuccessId] = useState<number | null>(null);
  const addBatchMutation = useAddBatchToCart();

  useEffect(() => {
    const load = async () => {
      try {
        const data = await listPublicDiscounts();
        const activeCombos = (data || []).filter(
          (p) => p.promotion_type === "bundle" && p.is_active && p.status === "active"
        );
        setCombos(activeCombos);
      } catch (err) {
        console.error("Lỗi tải chương trình combo:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const formatVND = (v: number) => {
    return Math.round(v).toLocaleString("vi-VN") + "đ";
  };

  const handleBuyCombo = (combo: Promotion) => {
    if (!combo.targets || combo.targets.length === 0) return;

    setAddingId(combo.id);
    const itemsPayload = combo.targets
      .filter((t) => t.target_type === "bundle_item")
      .map((t) => ({
        product_id: t.target_id,
        quantity: 1,
      }));

    addBatchMutation.mutate(
      { items: itemsPayload },
      {
        onSuccess: () => {
          setAddingId(null);
          setSuccessId(combo.id);
          setTimeout(() => setSuccessId(null), 3000);
        },
        onError: (err) => {
          setAddingId(null);
          alert("Lỗi thêm combo vào giỏ hàng: " + (err as any).message);
        },
      }
    );
  };

  if (loading) {
    return (
      <section className="container-shop py-6 space-y-4">
        <div className="h-6 w-48 bg-zinc-200 rounded animate-pulse" />
        <div className="h-64 bg-zinc-100 rounded-2xl animate-pulse" />
      </section>
    );
  }

  if (combos.length === 0) return null;

  return (
    <section className="container-shop py-6 overflow-hidden">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2 border-l-4 border-primary pl-3">
          <h2 className="text-xl font-extrabold uppercase tracking-wider text-primary flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary animate-pulse" />
            Combo Siêu Ưu Đãi
          </h2>
        </div>
        <span className="rounded-full bg-red-100 px-3 py-1 text-[11px] font-black uppercase text-red-600 tracking-wider animate-bounce">
          Deal Hời Mỗi Ngày
        </span>
      </div>

      <div className="space-y-6">
        {combos.map((combo) => {
          const bundleTargets = (combo.targets || []).filter(
            (t) => t.target_type === "bundle_item" && t.product
          );

          if (bundleTargets.length === 0) return null;

          // Tính tổng giá trị gốc
          const totalOriginalPrice = bundleTargets.reduce((sum, t) => {
            const p = t.product as any;
            return sum + Number(p?.price_retail || 0);
          }, 0);

          // Tính tổng giá combo đặc biệt
          let totalComboPrice = 0;
          let hasCustomExtraPrices = false;

          bundleTargets.forEach((t) => {
            if (t.extra_value !== null && Number(t.extra_value) > 0) {
              totalComboPrice += Number(t.extra_value);
              hasCustomExtraPrices = true;
            }
          });

          if (!hasCustomExtraPrices) {
            if (combo.discount_type === "percentage") {
              totalComboPrice = totalOriginalPrice * (1 - Number(combo.discount_value) / 100);
            } else {
              totalComboPrice = Math.max(0, totalOriginalPrice - Number(combo.discount_value));
            }
          }

          const savings = totalOriginalPrice - totalComboPrice;

          return (
            <article
              key={combo.id}
              className="relative overflow-hidden rounded-3xl border border-[#d2e2de] bg-gradient-to-br from-white to-[#fafcfa] p-5 shadow-md transition-all duration-300 hover:shadow-xl hover:border-primary/40 md:p-6"
            >
              {/* Decorative top-right curve */}
              <div className="absolute right-0 top-0 -mr-6 -mt-6 h-20 w-20 rounded-full bg-primary/5 blur-lg" />

              <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                {/* 1. Combo Info Description */}
                <div className="space-y-3 lg:col-span-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                    </span>
                    COMBO {combo.code ? combo.code : "TIẾT KIỆM"}
                  </div>
                  <h3 className="text-lg font-black text-[#113d2b] leading-tight">
                    {combo.name}
                  </h3>
                  <p className="text-xs text-neutral-400 font-semibold line-clamp-2 lg:line-clamp-3">
                    {combo.description || "Mua trọn bộ các sản phẩm chính hãng để nhận ưu đãi đặc quyền."}
                  </p>

                  {/* Desktop Price Block */}
                  <div className="pt-2 hidden lg:block">
                    <p className="text-xs text-neutral-400">Tổng giá trị gốc:</p>
                    <p className="text-sm text-neutral-500 line-through font-semibold">
                      {formatVND(totalOriginalPrice)}
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">Giá trọn bộ combo:</p>
                    <p className="text-2xl font-black text-primary">
                      {formatVND(totalComboPrice)}
                    </p>
                    {savings > 0 && (
                      <span className="mt-1 inline-block rounded-lg bg-red-500 px-2.5 py-0.5 text-xs font-black text-white">
                        Tiết kiệm {formatVND(savings)}
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. Products List (Desktop horizontal sequence, Mobile scroll) */}
                <div className="lg:col-span-6">
                  {/* Desktop Layout (flex items connected with +) */}
                  <div className="hidden sm:flex sm:items-center sm:justify-start sm:gap-3">
                    {bundleTargets.map((target, index) => {
                      const p = target.product as any;
                      const productDetailPath = `/products/${p.id}-${p.slug || "san-pham"}`;
                      const hasExtraPrice = target.extra_value !== null && Number(target.extra_value) > 0;
                      const productComboPrice = hasExtraPrice 
                        ? Number(target.extra_value) 
                        : (combo.discount_type === "percentage" 
                            ? Number(p.price_retail) * (1 - Number(combo.discount_value) / 100) 
                            : Number(p.price_retail) - (Number(combo.discount_value) / bundleTargets.length));

                      return (
                        <div key={p.id} className="flex items-center gap-3">
                          {index > 0 && (
                            <div className="flex items-center justify-center rounded-full bg-slate-100 p-1.5 shadow-sm">
                              <Plus className="h-4 w-4 text-slate-500" />
                            </div>
                          )}
                          <ComboProductCard
                            p={p}
                            productComboPrice={productComboPrice}
                            productDetailPath={productDetailPath}
                            formatVND={formatVND}
                            isMobile={false}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Mobile Layout (overflow scrollable row) */}
                  <div className="relative block sm:hidden">
                    <div className="flex gap-3 overflow-x-auto pb-3 pt-1 snap-x scrollbar-none">
                      {bundleTargets.map((target) => {
                        const p = target.product as any;
                        const productDetailPath = `/products/${p.id}-${p.slug || "san-pham"}`;
                        const hasExtraPrice = target.extra_value !== null && Number(target.extra_value) > 0;
                        const productComboPrice = hasExtraPrice 
                          ? Number(target.extra_value) 
                          : (combo.discount_type === "percentage" 
                              ? Number(p.price_retail) * (1 - Number(combo.discount_value) / 100) 
                              : Number(p.price_retail) - (Number(combo.discount_value) / bundleTargets.length));

                        return (
                          <ComboProductCard
                            key={p.id}
                            p={p}
                            productComboPrice={productComboPrice}
                            productDetailPath={productDetailPath}
                            formatVND={formatVND}
                            isMobile={true}
                          />
                        );
                      })}
                    </div>
                    {/* Swipe indicator */}
                    <div className="mt-1 flex items-center justify-end text-[9px] font-bold text-neutral-400 gap-0.5">
                      <span>Vuốt sang xem thêm</span>
                      <ChevronRight className="h-3 w-3 animate-pulse" />
                    </div>
                  </div>
                </div>

                {/* 3. Action buy button & Price details for mobile */}
                <div className="flex flex-col gap-3 lg:col-span-3 border-t border-dashed border-neutral-100 pt-4 lg:border-t-0 lg:pt-0">
                  {/* Price info for mobile */}
                  <div className="flex items-center justify-between lg:hidden gap-3">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-lg font-black text-primary">
                          {formatVND(totalComboPrice)}
                        </span>
                        <span className="text-xs text-neutral-400 line-through font-semibold">
                          {formatVND(totalOriginalPrice)}
                        </span>
                      </div>
                      {savings > 0 && (
                        <span className="text-[10px] font-black text-red-500 block">
                          Tiết kiệm {formatVND(savings)}
                        </span>
                      )}
                    </div>
                    
                    <button
                      onClick={() => handleBuyCombo(combo)}
                      disabled={addingId === combo.id || successId === combo.id}
                      className={`flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-black text-white shadow-sm transition-all duration-300 shrink-0 active:scale-95 ${
                        successId === combo.id
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-primary hover:opacity-95"
                      }`}
                    >
                      {successId === combo.id ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Đã Thêm</span>
                        </>
                      ) : addingId === combo.id ? (
                        <>
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>Thêm...</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4 w-4" />
                          <span>MUA COMBO</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Desktop Layout: Price details are shown in column 1, and action button is here */}
                  <div className="hidden lg:block space-y-3">
                    <button
                      onClick={() => handleBuyCombo(combo)}
                      disabled={addingId === combo.id || successId === combo.id}
                      className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold text-white shadow-md transition-all duration-300 active:scale-95 ${
                        successId === combo.id
                          ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200"
                          : "bg-primary hover:opacity-95 shadow-primary/20 hover:shadow-lg"
                      }`}
                    >
                      {successId === combo.id ? (
                        <>
                          <Check className="h-5 w-5" />
                          <span>Đã Thêm Combo</span>
                        </>
                      ) : addingId === combo.id ? (
                        <>
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>Đang Thêm...</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-5 w-5" />
                          <span>MUA TRỌN BỘ COMBO</span>
                        </>
                      )}
                    </button>
                    <div className="text-center text-[10px] text-neutral-500">
                      * Sản phẩm sẽ được thêm đồng thời vào giỏ hàng của bạn.
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
