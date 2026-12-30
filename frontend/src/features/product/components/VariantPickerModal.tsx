"use client";

import { useMemo, useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import type { ProductItem, ProductVariantGroup, ProductVariantItem } from "../types/product.types";
import AddToCartActions from "@/features/cart/components/AddToCartActions";

type Props = {
  open: boolean;
  onClose: () => void;
  product: ProductItem;
  baseFinalPrice: number;
  baseOriginalPrice: number;
  isFlashSaleApplied: boolean;
  isWholesaleApproved: boolean;
  intent?: "cart" | "buy";
  onAddedSuccess?: () => void;
};

const formatVnd = (n: number) => `${Math.round(Number(n || 0)).toLocaleString("vi-VN")}đ`;

export default function VariantPickerModal({
  open,
  onClose,
  product,
  baseFinalPrice,
  baseOriginalPrice,
  isFlashSaleApplied,
  isWholesaleApproved,
  intent = "cart",
  onAddedSuccess,
}: Props) {
  const groups = useMemo<ProductVariantGroup[]>(
    () => (Array.isArray(product.variants) ? product.variants : []),
    [product.variants],
  );
  const activeVariants = useMemo<ProductVariantItem[]>(
    () => (product.product_variants || []).filter((pv) => pv.is_active),
    [product.product_variants],
  );

  const [selectedOptions, setSelectedOptions] = useState<Record<number, string>>({});
  const [quantity, setQuantity] = useState(1);

  const hasVariantGroups = groups.length > 0;
  const hasMatrix = activeVariants.length > 0;

  const isOptionAvailable = (tierIdx: number, optionValue: string) => {
    if (!hasMatrix) return true;
    return activeVariants.some((pv) => {
      if (pv.option_values[tierIdx] !== optionValue) return false;
      if (pv.stock <= 0) return false;
      return groups.every((_, otherIdx) => {
        if (otherIdx === tierIdx) return true;
        const picked = selectedOptions[otherIdx];
        return !picked || pv.option_values[otherIdx] === picked;
      });
    });
  };

  const toggleOption = (tierIdx: number, optionValue: string) => {
    setSelectedOptions((prev) => {
      const next = { ...prev };
      if (next[tierIdx] === optionValue) delete next[tierIdx];
      else next[tierIdx] = optionValue;
      return next;
    });
    setQuantity(1);
  };

  const matchedVariant = useMemo<ProductVariantItem | null>(() => {
    if (!hasVariantGroups || !hasMatrix) return null;
    if (groups.some((_, idx) => !selectedOptions[idx])) return null;
    return (
      activeVariants.find((pv) =>
        groups.every((_, idx) => pv.option_values[idx] === selectedOptions[idx]),
      ) || null
    );
  }, [activeVariants, groups, hasMatrix, hasVariantGroups, selectedOptions]);

  const tier1Color = selectedOptions[0];
  const preferredImageUrl = useMemo(() => {
    if (matchedVariant?.image_url) return matchedVariant.image_url;
    if (tier1Color && groups[0]?.images?.[tier1Color]) return groups[0].images[tier1Color];
    if (tier1Color && hasMatrix) {
      const firstMatch = activeVariants.find((pv) => pv.option_values[0] === tier1Color && pv.image_url);
      if (firstMatch?.image_url) return firstMatch.image_url;
    }
    return null;
  }, [activeVariants, groups, hasMatrix, matchedVariant, tier1Color]);

  const resolvedPricing = useMemo(() => {
    const applyFlashSale = (rawBase: number) => {
      if (!isFlashSaleApplied || !product.flash_sale_percent) return rawBase;
      return Math.max(0, Math.round(rawBase * (1 - product.flash_sale_percent / 100)));
    };

    if (!isWholesaleApproved && matchedVariant && matchedVariant.retail_price > 0) {
      const base = matchedVariant.retail_price;
      return {
        finalPrice: applyFlashSale(base),
        originalPrice: base,
        priceLabel: formatVnd(applyFlashSale(base)),
        originalLabel: formatVnd(base),
      };
    }

    if (!isWholesaleApproved && hasMatrix && !matchedVariant) {
      const prices = activeVariants.map((v) => v.retail_price).filter((p) => p > 0);
      if (prices.length > 0) {
        const minBase = Math.min(...prices);
        const maxBase = Math.max(...prices);
        const minFinal = applyFlashSale(minBase);
        const maxFinal = applyFlashSale(maxBase);
        return {
          finalPrice: minFinal,
          originalPrice: minBase,
          priceLabel:
            minFinal === maxFinal ? formatVnd(minFinal) : `${formatVnd(minFinal)} - ${formatVnd(maxFinal)}`,
          originalLabel: minBase === maxBase ? formatVnd(minBase) : `${formatVnd(minBase)} - ${formatVnd(maxBase)}`,
        };
      }
    }

    return {
      finalPrice: baseFinalPrice,
      originalPrice: baseOriginalPrice,
      priceLabel: formatVnd(baseFinalPrice),
      originalLabel: formatVnd(baseOriginalPrice),
    };
  }, [
    activeVariants,
    baseFinalPrice,
    baseOriginalPrice,
    hasMatrix,
    isFlashSaleApplied,
    isWholesaleApproved,
    matchedVariant,
    product.flash_sale_percent,
  ]);

  const activeStock = useMemo(() => {
    if (matchedVariant) return matchedVariant.stock;
    if (hasMatrix) return activeVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0);
    return product.stock !== undefined ? Number(product.stock) : 0;
  }, [activeVariants, hasMatrix, matchedVariant, product.stock]);

  const clampedQty = Math.min(Math.max(1, quantity), Math.max(1, activeStock || 1));
  const comboRules = useMemo(
    () => (isWholesaleApproved || !Array.isArray(product.combo_rules) ? [] : product.combo_rules),
    [isWholesaleApproved, product.combo_rules],
  );
  const matchedCombo = useMemo(
    () => comboRules.filter((c) => clampedQty >= c.min_qty).pop() || null,
    [clampedQty, comboRules],
  );
  const effectiveUnitPrice = matchedCombo
    ? Math.max(0, Math.round(resolvedPricing.finalPrice * (1 - matchedCombo.discount_percent / 100)))
    : resolvedPricing.finalPrice;
  const effectivePriceLabel = matchedCombo ? formatVnd(effectiveUnitPrice) : resolvedPricing.priceLabel;

  const missingTierNames = groups
    .map((g, idx) => (!selectedOptions[idx] ? g.name : null))
    .filter(Boolean) as string[];
  const variantRequiredMessage =
    hasVariantGroups && missingTierNames.length > 0
      ? `Vui lòng chọn đầy đủ ${missingTierNames.join(", ")} trước khi thêm vào giỏ`
      : null;

  if (!open) return null;

  const previewThumb = preferredImageUrl || product.image || "/file.svg";
  const isOutOfStock = activeStock <= 0;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-4 pb-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-end gap-3">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewThumb} alt={product.name} className="h-full w-full object-cover" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-800 line-clamp-1">{product.name}</div>
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-xl font-extrabold text-[#1f6a52]">{effectivePriceLabel}</span>
                {(isFlashSaleApplied && resolvedPricing.finalPrice < resolvedPricing.originalPrice) || matchedCombo ? (
                  <span className="text-xs text-slate-400 line-through">{resolvedPricing.originalLabel}</span>
                ) : null}
              </div>
              <div className="text-xs font-medium text-slate-500">Kho: {activeStock}</div>
              {variantRequiredMessage ? (
                <div className="text-[11px] font-semibold text-amber-700">{variantRequiredMessage}</div>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {groups.map((group, tierIdx) => {
            const hasAnyImages =
              tierIdx === 0 &&
              group.options.some(
                (opt) =>
                  Boolean(group.images?.[opt]) ||
                  activeVariants.some((pv) => pv.option_values[0] === opt && Boolean(pv.image_url)),
              );

            return (
              <div key={group.name} className="space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  {group.name}
                  {selectedOptions[tierIdx] ? (
                    <span className="ml-1.5 font-semibold text-[#1f6a52]">: {selectedOptions[tierIdx]}</span>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.options.map((opt) => {
                    const isSelected = selectedOptions[tierIdx] === opt;
                    const available = isOptionAvailable(tierIdx, opt);
                    const optImage =
                      tierIdx === 0
                        ? group.images?.[opt] ||
                          activeVariants.find((pv) => pv.option_values[0] === opt && pv.image_url)?.image_url ||
                          null
                        : null;

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={!available}
                        onClick={() => toggleOption(tierIdx, opt)}
                        className={`relative inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
                          !available
                            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-55"
                            : isSelected
                              ? "border-[#1f6a52] bg-emerald-50 font-bold text-[#1f6a52] ring-1 ring-[#1f6a52]/20"
                              : "border-slate-200 bg-white font-medium text-slate-700 hover:border-slate-400"
                        }`}
                      >
                        {hasAnyImages && (
                          <span className="h-6 w-6 shrink-0 overflow-hidden rounded border border-slate-200 bg-slate-100">
                            {optImage ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={optImage} alt={opt} className="h-full w-full object-cover" />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-[9px] text-slate-400">
                                {opt.slice(0, 2)}
                              </span>
                            )}
                          </span>
                        )}
                        <span className={!available ? "line-through" : ""}>{opt}</span>
                        {isSelected && (
                          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#1f6a52] text-white">
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {comboRules.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <div className="text-xs font-bold text-amber-900">Mua Combo giá rẻ hơn:</div>
              <div className="flex flex-wrap gap-2">
                {comboRules.map((tier) => {
                  const active = matchedCombo?.min_qty === tier.min_qty;
                  const canPick = activeStock >= tier.min_qty;
                  return (
                    <button
                      key={tier.min_qty}
                      type="button"
                      disabled={!canPick}
                      onClick={() => setQuantity(tier.min_qty)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                        !canPick
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                          : active
                            ? "border-[#1f6a52] bg-emerald-50 text-[#1f6a52]"
                            : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
                      }`}
                    >
                      {tier.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3">
            <span className="text-xs font-bold text-slate-700">Số lượng</span>
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={clampedQty <= 1 || isOutOfStock}
                className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                aria-label="Giảm số lượng"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-10 text-center text-xs font-bold text-slate-900">{clampedQty}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
                disabled={clampedQty >= activeStock || isOutOfStock}
                className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                aria-label="Tăng số lượng"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="pt-2">
          <AddToCartActions
            productId={product.id}
            productVariantId={matchedVariant?.id || null}
            quantity={clampedQty}
            stock={activeStock}
            variantRequiredMessage={variantRequiredMessage}
            mode={intent === "cart" ? "cart_only" : "buy_only"}
            fullWidth
            onSuccessAction={() => {
              onAddedSuccess?.();
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
