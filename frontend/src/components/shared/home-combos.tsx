"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Layers, Plus, ShoppingBag, Check, ChevronRight, Sparkles } from "lucide-react";
import type { Promotion } from "@/features/promotion/types/promotion.types";
import { listPublicDiscounts } from "@/features/promotion/api/promotion.api";
import { useAddBatchToCart } from "@/features/cart/hooks/use-cart";

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

const toSlug = (text: string) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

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
  const imageUrl = resolveProductImageUrl(p.image || p.cover_image || (p.images ? p.images[0] : ""));

  if (isMobile) {
    return (
      <div className="w-[82px] xs:w-[90px] shrink-0 rounded-xl border border-slate-100 bg-white p-1.5 shadow-3xs transition hover:border-emerald-500/20">
        <Link href={productDetailPath} className="relative block h-16 w-full bg-slate-50/50 rounded-lg overflow-hidden flex items-center justify-center border border-slate-50">
          {imageError || !imageUrl ? (
            <div className="flex flex-col items-center justify-center text-primary/30 w-full h-full">
              <ShoppingBag size={14} className="text-[#1f6a52]/60" />
            </div>
          ) : (
            <Image
              src={imageUrl}
              alt={p.name}
              fill
              sizes="80px"
              className="object-contain p-1"
              onError={() => setImageError(true)}
            />
          )}
        </Link>
        <div className="mt-1.5 space-y-0.5">
          <Link
            href={productDetailPath}
            className="line-clamp-1 block text-[9px] font-bold text-slate-800 leading-tight"
            title={p.name}
          >
            {p.name}
          </Link>
          <div className="flex flex-col">
            <span className="text-[10px] font-black text-primary leading-tight">
              {formatVND(productComboPrice)}
            </span>
            <span className="text-[8px] text-neutral-400 line-through leading-none">
              {formatVND(p.price_retail)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group/card rounded-2xl border border-slate-100 bg-white p-3 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-emerald-500/20 hover:shadow-md w-36">
      <Link href={productDetailPath} className="relative block h-24 w-full bg-slate-50/50 rounded-xl overflow-hidden flex items-center justify-center border border-slate-50 group-hover/card:border-emerald-50/50 transition">
        {imageError || !imageUrl ? (
          <div className="flex flex-col items-center justify-center text-primary/30 bg-gradient-to-br from-emerald-50/40 to-teal-50/40 w-full h-full p-2">
            <ShoppingBag size={24} className="stroke-[1.5] mb-1.5 animate-pulse text-[#1f6a52]/60" />
            <span className="text-[8px] font-black tracking-wider text-[#1f6a52]/70 uppercase">Cập nhật ảnh</span>
          </div>
        ) : (
          <Image
            src={imageUrl}
            alt={p.name}
            fill
            sizes="120px"
            className="object-contain p-1.5 transition-transform duration-300 group-hover/card:scale-105"
            onError={() => setImageError(true)}
          />
        )}
      </Link>
      <div className="mt-3 space-y-1">
        <Link
          href={productDetailPath}
          className="line-clamp-1 block text-[11px] font-bold text-slate-800 hover:text-primary transition leading-snug"
          title={p.name}
        >
          {p.name}
        </Link>
        <div className="flex flex-col">
          <span className="text-xs font-black text-primary leading-tight">
            {formatVND(productComboPrice)}
          </span>
          <span className="text-[10px] text-neutral-400 line-through leading-none mt-0.5">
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
  const [showAll, setShowAll] = useState(false);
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

  const formatBadge = (code: string) => {
    if (!code) return "TIẾT KIỆM";
    return code.replace(/^combo_/i, "").replace(/_/g, " ").toUpperCase();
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
      <section className="container-shop py-8 space-y-4">
        <div className="h-7 w-56 bg-zinc-100 rounded-lg animate-pulse" />
        <div className="h-64 bg-zinc-50 rounded-3xl border border-slate-100 animate-pulse" />
      </section>
    );
  }

  if (combos.length === 0) return null;

  return (
    <section className="container-shop py-8 overflow-hidden">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5 border-l-4 border-primary pl-3.5">
          <h2 className="text-xl font-black uppercase tracking-wider text-primary flex items-center gap-2.5">
            <Layers className="h-5.5 w-5.5 text-primary animate-pulse" />
            Combo Siêu Ưu Đãi
          </h2>
        </div>
        <span className="rounded-full bg-red-50 text-red-600 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider flex items-center gap-1 shadow-xs border border-red-100 animate-bounce">
          <Sparkles className="h-3 w-3 fill-current" />
          Deal Hời Mỗi Ngày
        </span>
      </div>

      <div className="space-y-6">
        {combos.slice(0, showAll ? combos.length : 2).map((combo) => {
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
          const badgeText = formatBadge(combo.code || "");

          return (
            <article
              key={combo.id}
              className="relative overflow-hidden rounded-3xl border border-emerald-100/50 bg-gradient-to-br from-white via-white to-emerald-50/15 p-5 shadow-[0_4px_20px_rgba(0,0,0,0.015)] transition-all duration-500 hover:shadow-[0_12px_30px_rgba(31,106,82,0.06)] hover:border-primary/25 md:p-6"
            >
              {/* Blur gradient decoration */}
              <div className="absolute right-0 top-0 -mr-8 -mt-8 h-24 w-24 rounded-full bg-primary/4 blur-2xl" />

              <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                {/* 1. Combo Info Description */}
                <div className="space-y-3.5 lg:col-span-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/10 px-3 py-1 text-[11px] font-black text-primary tracking-wide">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1f6a52] opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1f6a52]"></span>
                    </span>
                    {badgeText}
                  </div>
                  <h3 className="text-lg font-black text-[#113d2b] leading-tight">
                    {combo.name}
                  </h3>
                  <p className="text-xs text-neutral-500 font-medium leading-relaxed line-clamp-3">
                    {combo.description || "Mua trọn bộ các sản phẩm chính hãng để nhận ưu đãi đặc quyền."}
                  </p>

                  {/* Desktop Price Block */}
                  <div className="pt-2 hidden lg:block border-t border-dashed border-slate-100">
                    <p className="text-[11px] text-neutral-400 font-semibold uppercase tracking-wider">Tổng giá gốc:</p>
                    <p className="text-sm text-neutral-400 line-through font-bold mt-0.5">
                      {formatVND(totalOriginalPrice)}
                    </p>
                    <p className="text-[11px] text-[#1f6a52] font-black uppercase tracking-wider mt-2.5">Giá mua Combo:</p>
                    <p className="text-2xl font-black text-primary mt-0.5 tracking-tight">
                      {formatVND(totalComboPrice)}
                    </p>
                    {savings > 0 && (
                      <span className="mt-2.5 inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-red-500 to-rose-500 px-3 py-1 text-[11px] font-black text-white shadow-xs">
                        Tiết kiệm {formatVND(savings)}
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. Products List */}
                <div className="lg:col-span-6">
                  {/* Desktop Layout (flex items connected with +) */}
                  <div className="hidden sm:flex sm:items-center sm:justify-start sm:gap-4">
                    {bundleTargets.map((target, index) => {
                      const p = target.product as any;
                      const productDetailPath = `/products/${p.slug || toSlug(p.name)}`;
                      const hasExtraPrice = target.extra_value !== null && Number(target.extra_value) > 0;
                      const productComboPrice = hasExtraPrice 
                        ? Number(target.extra_value) 
                        : (combo.discount_type === "percentage" 
                            ? Number(p.price_retail) * (1 - Number(combo.discount_value) / 100) 
                            : Number(p.price_retail) - (Number(combo.discount_value) / bundleTargets.length));

                      return (
                        <div key={p.id} className="flex items-center gap-4">
                          {index > 0 && (
                            <div className="flex items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white p-2 shadow-md shadow-emerald-100 ring-4 ring-white shrink-0">
                              <Plus className="h-4.5 w-4.5 stroke-[3]" />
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

                  {/* Mobile Layout (scrollable row if > 3 items, otherwise side-by-side row) */}
                  <div className="block sm:hidden">
                    {bundleTargets.length > 3 ? (
                      <div className="relative">
                        <div className="flex gap-3 overflow-x-auto pb-4 pt-1 snap-x snap-mandatory no-scrollbar">
                          {bundleTargets.map((target, index) => {
                            const p = target.product as any;
                            const productDetailPath = `/products/${p.slug || toSlug(p.name)}`;
                            const hasExtraPrice = target.extra_value !== null && Number(target.extra_value) > 0;
                            const productComboPrice = hasExtraPrice 
                              ? Number(target.extra_value) 
                              : (combo.discount_type === "percentage" 
                                  ? Number(p.price_retail) * (1 - Number(combo.discount_value) / 100) 
                                  : Number(p.price_retail) - (Number(combo.discount_value) / bundleTargets.length));

                            return (
                              <div key={p.id} className="flex items-center gap-1.5 snap-start shrink-0">
                                {index > 0 && (
                                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                                    <Plus size={10} className="stroke-[3]" />
                                  </div>
                                )}
                                <ComboProductCard
                                  p={p}
                                  productComboPrice={productComboPrice}
                                  productDetailPath={productDetailPath}
                                  formatVND={formatVND}
                                  isMobile={true}
                                />
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-1 flex items-center justify-end text-[10px] font-bold text-neutral-400 gap-0.5">
                          <span>Vuốt ngang xem trọn bộ</span>
                          <ChevronRight className="h-3.5 w-3.5 animate-pulse" />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-1.5 py-1">
                        {bundleTargets.map((target, index) => {
                          const p = target.product as any;
                          const productDetailPath = `/products/${p.slug || toSlug(p.name)}`;
                          const hasExtraPrice = target.extra_value !== null && Number(target.extra_value) > 0;
                          const productComboPrice = hasExtraPrice 
                            ? Number(target.extra_value) 
                            : (combo.discount_type === "percentage" 
                                ? Number(p.price_retail) * (1 - Number(combo.discount_value) / 100) 
                                : Number(p.price_retail) - (Number(combo.discount_value) / bundleTargets.length));

                          return (
                            <div key={p.id} className="flex items-center gap-1.5">
                              {index > 0 && (
                                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                                  <Plus size={10} className="stroke-[3]" />
                                </div>
                              )}
                              <ComboProductCard
                                p={p}
                                productComboPrice={productComboPrice}
                                productDetailPath={productDetailPath}
                                formatVND={formatVND}
                                isMobile={true}
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Action buy button */}
                <div className="flex flex-col gap-4.5 lg:col-span-3 border-t border-dashed border-slate-100 pt-4.5 lg:border-t-0 lg:pt-0">
                  {/* Price info for mobile */}
                  <div className="flex items-center justify-between lg:hidden gap-3">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-xl font-black text-primary tracking-tight">
                          {formatVND(totalComboPrice)}
                        </span>
                        <span className="text-xs text-neutral-400 line-through font-bold">
                          {formatVND(totalOriginalPrice)}
                        </span>
                      </div>
                      {savings > 0 && (
                        <span className="text-[10px] font-black text-red-500 block mt-0.5">
                          Tiết kiệm {formatVND(savings)}
                        </span>
                      )}
                    </div>
                    
                    <button
                      onClick={() => handleBuyCombo(combo)}
                      disabled={addingId === combo.id || successId === combo.id}
                      className={`flex items-center justify-center gap-1.5 rounded-xl px-5 py-3 text-xs font-black text-white shadow-sm transition-all duration-300 shrink-0 active:scale-95 hover:cursor-pointer ${
                        successId === combo.id
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-[#12372d] hover:bg-[#1f6a52]"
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
                          <span>Đang lưu...</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4 w-4" />
                          <span>MUA COMBO</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Desktop Layout buy button */}
                  <div className="hidden lg:block space-y-3.5">
                    <button
                      onClick={() => handleBuyCombo(combo)}
                      disabled={addingId === combo.id || successId === combo.id}
                      className={`flex w-full items-center justify-center gap-2.5 rounded-2xl py-4 text-sm font-black text-white shadow-md transition-all duration-300 active:scale-95 hover:cursor-pointer ${
                        successId === combo.id
                          ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-100"
                          : "bg-gradient-to-r from-[#12372d] to-[#1f6a52] hover:from-[#1f6a52] hover:to-[#2e8267] shadow-emerald-950/10 hover:shadow-lg"
                      }`}
                    >
                      {successId === combo.id ? (
                        <>
                          <Check className="h-5 w-5" />
                          <span>ĐÃ THÊM VÀO GIỎ</span>
                        </>
                      ) : addingId === combo.id ? (
                        <>
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>ĐANG THÊM COMBO...</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-5 w-5" />
                          <span>MUA TRỌN BỘ COMBO</span>
                        </>
                      )}
                    </button>
                    <div className="text-center text-[10px] text-neutral-400 font-semibold leading-normal">
                      * Cả {bundleTargets.length} sản phẩm sẽ được tự động thêm vào giỏ hàng của bạn.
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {combos.length > 2 && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="inline-flex items-center gap-2 rounded-full border border-primary px-6 py-2.5 text-xs font-black uppercase tracking-wider text-primary bg-white hover:bg-emerald-50 active:scale-95 transition-all shadow-xs cursor-pointer"
          >
            {showAll ? "Thu gọn danh sách" : `Xem thêm ${combos.length - 2} Combo khác`}
          </button>
        </div>
      )}
    </section>
  );
}

