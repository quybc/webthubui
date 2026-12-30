"use client";

import { useState } from "react";
import { ImageIcon, Layers, Plus, Sparkles, X } from "lucide-react";

export type VariantGroupItem = {
  name: string;
  options: string[];
  images?: Record<string, string>;
};

export type VariantMatrixRow = {
  id?: number;
  option_values: string[];
  retail_price: number;
  stock: number;
  sku: string;
  image_url?: string | null;
  is_active: boolean;
};

export type ComboTierItem = {
  min_qty: number;
  discount_percent: number;
  label: string;
};

type Props = {
  groups: VariantGroupItem[];
  onGroupsChange: (next: VariantGroupItem[]) => void;
  rows: VariantMatrixRow[];
  onRowsChange: (next: VariantMatrixRow[]) => void;
  comboRules: ComboTierItem[];
  onComboRulesChange: (next: ComboTierItem[]) => void;
  productImages: string[];
  baseSku: string;
  baseRetailPrice: number;
  comboBasePrice?: number;
};

const PRESET_GROUP_NAMES = ["Màu sắc", "Size", "Dung tích", "Phân loại"];

export const buildCartesianRows = (
  groups: VariantGroupItem[],
  prevRows: VariantMatrixRow[],
  baseSku: string,
  baseRetailPrice: number,
): VariantMatrixRow[] => {
  const validGroups = groups.filter((g) => g.name.trim() && g.options.length > 0);
  if (!validGroups.length) return [];

  const prevMap = new Map(prevRows.map((r) => [r.option_values.join("||"), r]));
  const combinations = validGroups.reduce<string[][]>(
    (acc, g) => acc.flatMap((prefix) => g.options.map((opt) => [...prefix, opt])),
    [[]],
  );
  const tier1Images = validGroups[0]?.images || {};

  return combinations.map((optionValues, idx) => {
    const key = optionValues.join("||");
    const prev = prevMap.get(key);
    const tier1Img = tier1Images[optionValues[0]] || null;
    if (prev) {
      return {
        ...prev,
        image_url: tier1Img || prev.image_url || null,
      };
    }
    const skuSuffix = optionValues
      .map((v) =>
        v
          .replace(/đ/g, "d")
          .replace(/Đ/g, "D")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9]/g, "")
          .toUpperCase()
          .slice(0, 4),
      )
      .filter(Boolean)
      .join("-");
    return {
      option_values: optionValues,
      retail_price: Number(baseRetailPrice || 0),
      stock: 10,
      sku: `${baseSku || "SP"}-${skuSuffix || idx + 1}`,
      image_url: tier1Img,
      is_active: true,
    };
  });
};

export default function ProductVariantEditor({
  groups,
  onGroupsChange,
  rows,
  onRowsChange,
  comboRules,
  onComboRulesChange,
  productImages,
  baseSku,
  baseRetailPrice,
  comboBasePrice,
}: Props) {
  const effectiveComboBase = Number(comboBasePrice ?? baseRetailPrice ?? 0);
  const [optionInputs, setOptionInputs] = useState<Record<number, string>>({});
  const [pickingImageFor, setPickingImageFor] = useState<string | null>(null);
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");
  const [bulkSkuPrefix, setBulkSkuPrefix] = useState("");

  const applyGroupsAndRebuild = (nextGroups: VariantGroupItem[]) => {
    onGroupsChange(nextGroups);
    onRowsChange(buildCartesianRows(nextGroups, rows, baseSku, baseRetailPrice));
  };

  const addQuickColorSize = () => {
    applyGroupsAndRebuild([
      { name: "Màu sắc", options: [], images: {} },
      { name: "Size", options: [] },
    ]);
  };

  const addEmptyGroup = () => {
    if (groups.length >= 2) return;
    const defaultName = groups.length === 0 ? "Màu sắc" : "Size";
    applyGroupsAndRebuild([...groups, { name: defaultName, options: [], ...(groups.length === 0 ? { images: {} } : {}) }]);
  };

  const removeGroup = (groupIdx: number) => {
    const next = groups.filter((_, i) => i !== groupIdx);
    applyGroupsAndRebuild(next);
  };

  const updateGroupName = (groupIdx: number, name: string) => {
    const next = groups.map((g, i) => (i === groupIdx ? { ...g, name } : g));
    onGroupsChange(next);
  };

  const addOptionValues = (groupIdx: number, rawValue: string) => {
    const parts = rawValue
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const target = groups[groupIdx];
    const merged = Array.from(new Set([...target.options, ...parts]));
    const next = groups.map((g, i) => (i === groupIdx ? { ...g, options: merged } : g));
    setOptionInputs((prev) => ({ ...prev, [groupIdx]: "" }));
    applyGroupsAndRebuild(next);
  };

  const removeOptionValue = (groupIdx: number, opt: string) => {
    const target = groups[groupIdx];
    const nextImages = { ...(target.images || {}) };
    delete nextImages[opt];
    const next = groups.map((g, i) =>
      i === groupIdx
        ? {
            ...g,
            options: g.options.filter((o) => o !== opt),
            ...(i === 0 ? { images: nextImages } : {}),
          }
        : g,
    );
    applyGroupsAndRebuild(next);
  };

  const assignOptionImage = (opt: string, imageUrl: string | null) => {
    const next = groups.map((g, i) => {
      if (i !== 0) return g;
      const nextImages = { ...(g.images || {}) };
      if (imageUrl) nextImages[opt] = imageUrl;
      else delete nextImages[opt];
      return { ...g, images: nextImages };
    });
    applyGroupsAndRebuild(next);
    setPickingImageFor(null);
  };

  const applyBulkToAll = () => {
    if (!rows.length) return;
    const next = rows.map((row, idx) => ({
      ...row,
      ...(bulkPrice !== "" ? { retail_price: Math.max(0, Number(bulkPrice) || 0) } : {}),
      ...(bulkStock !== "" ? { stock: Math.max(0, Math.floor(Number(bulkStock) || 0)) } : {}),
      ...(bulkSkuPrefix.trim() ? { sku: `${bulkSkuPrefix.trim()}-${idx + 1}` } : {}),
    }));
    onRowsChange(next);
  };

  const updateRow = (idx: number, patch: Partial<VariantMatrixRow>) => {
    onRowsChange(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const totalActiveStock = rows
    .filter((r) => r.is_active)
    .reduce((sum, r) => sum + Number(r.stock || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <h4 className="text-xs font-bold text-[#12372d] uppercase tracking-wider flex items-center gap-1.5">
          <Layers className="h-4 w-4" />
          Phân loại hàng (Chuẩn Shopee — Màu sắc / Size)
        </h4>
        {groups.length < 2 && (
          <div className="flex flex-wrap gap-2">
            {groups.length === 0 && (
              <button
                type="button"
                onClick={addQuickColorSize}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-[#1f6a52] hover:bg-emerald-100"
              >
                <Sparkles className="h-3 w-3" />
                + Thêm nhanh Màu &amp; Size
              </button>
            )}
            <button
              type="button"
              onClick={addEmptyGroup}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3 w-3" />
              Thêm nhóm phân loại ({groups.length}/2)
            </button>
          </div>
        )}
      </div>

      {groups.map((group, groupIdx) => (
        <div key={groupIdx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Nhóm {groupIdx + 1}:</span>
              <input
                value={group.name}
                onChange={(e) => updateGroupName(groupIdx, e.target.value)}
                placeholder="VD: Màu sắc hoặc Size"
                className="w-40 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 outline-none focus:border-[#12372d]"
              />
              <div className="flex flex-wrap gap-1">
                {PRESET_GROUP_NAMES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateGroupName(groupIdx, preset)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold border ${
                      group.name === preset
                        ? "border-[#1f6a52] bg-emerald-50 text-[#1f6a52]"
                        : "border-slate-200 bg-white text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => removeGroup(groupIdx)}
              className="text-xs font-bold text-rose-600 hover:text-rose-800"
            >
              Xóa nhóm
            </button>
          </div>

          <div className="flex gap-2">
            <input
              value={optionInputs[groupIdx] || ""}
              onChange={(e) => setOptionInputs((prev) => ({ ...prev, [groupIdx]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addOptionValues(groupIdx, optionInputs[groupIdx] || "");
                }
              }}
              placeholder={
                groupIdx === 0
                  ? "Nhập phân loại (VD: Đen, Trắng, Kem) rồi nhấn Enter"
                  : "Nhập phân loại (VD: M, L, XL) rồi nhấn Enter"
              }
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#12372d]"
            />
            <button
              type="button"
              onClick={() => addOptionValues(groupIdx, optionInputs[groupIdx] || "")}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Thêm giá trị
            </button>
          </div>

          {group.options.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {group.options.map((opt) => {
                const assignedUrl = groupIdx === 0 ? group.images?.[opt] || "" : "";
                return (
                  <div key={opt} className="relative">
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs shadow-2xs">
                      {groupIdx === 0 && (
                        <button
                          type="button"
                          onClick={() => setPickingImageFor(pickingImageFor === opt ? null : opt)}
                          title="Chọn ảnh đại diện cho phân loại này"
                          className="relative flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-100 hover:border-[#1f6a52]"
                        >
                          {assignedUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={assignedUrl} alt={opt} className="h-full w-full object-cover" />
                          ) : (
                            <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                      )}
                      <span className="font-semibold text-slate-800">{opt}</span>
                      <button
                        type="button"
                        onClick={() => removeOptionValue(groupIdx, opt)}
                        className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>

                    {groupIdx === 0 && pickingImageFor === opt && (
                      <div className="absolute left-0 top-full z-20 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-2.5 shadow-lg">
                        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-700">
                          <span>Ảnh cho &ldquo;{opt}&rdquo;</span>
                          <button type="button" onClick={() => setPickingImageFor(null)} className="text-slate-400 hover:text-slate-700">
                            Đóng
                          </button>
                        </div>
                        {productImages.length === 0 ? (
                          <p className="text-[11px] text-slate-500">
                            Hãy tải ảnh sản phẩm ở mục Hình ảnh bên dưới trước để gắn cho màu.
                          </p>
                        ) : (
                          <div className="grid grid-cols-4 gap-1.5">
                            {productImages.map((src, imgIdx) => (
                              <button
                                key={`${src}-${imgIdx}`}
                                type="button"
                                onClick={() => assignOptionImage(opt, src)}
                                className={`relative h-11 w-11 overflow-hidden rounded-lg border ${
                                  assignedUrl === src ? "border-[#1f6a52] ring-2 ring-[#1f6a52]/30" : "border-slate-200"
                                }`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={src} alt={`Ảnh ${imgIdx + 1}`} className="h-full w-full object-cover" />
                              </button>
                            ))}
                            {assignedUrl && (
                              <button
                                type="button"
                                onClick={() => assignOptionImage(opt, null)}
                                className="col-span-4 mt-1 rounded border border-slate-200 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50"
                              >
                                Bỏ ảnh màu này
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {rows.length > 0 && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              Bảng giá &amp; tồn kho từng phân loại ({rows.length} tổ hợp)
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#1f6a52]">
              Tổng tồn kho: {totalActiveStock}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 sm:grid-cols-4">
            <input
              type="number"
              min={0}
              value={bulkPrice}
              onChange={(e) => setBulkPrice(e.target.value)}
              placeholder="Giá hàng loạt (đ)"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="number"
              min={0}
              value={bulkStock}
              onChange={(e) => setBulkStock(e.target.value)}
              placeholder="Kho hàng loạt"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={bulkSkuPrefix}
              onChange={(e) => setBulkSkuPrefix(e.target.value)}
              placeholder="Tiền tố SKU (VD: AO)"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={applyBulkToAll}
              className="rounded-lg bg-[#1f6a52] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#16513e]"
            >
              Áp dụng tất cả
            </button>
          </div>

          <div className="max-h-64 overflow-x-auto overflow-y-auto rounded-lg border border-slate-100">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] font-bold text-slate-600">
                <tr>
                  <th className="px-2.5 py-2">Phân loại</th>
                  <th className="px-2.5 py-2">Giá bán (đ)</th>
                  <th className="px-2.5 py-2">Kho</th>
                  <th className="px-2.5 py-2">SKU</th>
                  <th className="px-2.5 py-2 text-center">Bán</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => (
                  <tr key={row.option_values.join("||")} className={row.is_active ? "" : "opacity-50"}>
                    <td className="px-2.5 py-2 font-semibold text-slate-800 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {row.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={row.image_url} alt="" className="h-6 w-6 rounded border border-slate-200 object-cover" />
                        ) : null}
                        <span>{row.option_values.join(" / ")}</span>
                      </div>
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="number"
                        min={0}
                        value={row.retail_price}
                        onChange={(e) => updateRow(idx, { retail_price: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="number"
                        min={0}
                        value={row.stock}
                        onChange={(e) => updateRow(idx, { stock: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                        className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="text"
                        value={row.sku}
                        onChange={(e) => updateRow(idx, { sku: e.target.value })}
                        className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={row.is_active}
                        onChange={(e) => updateRow(idx, { is_active: e.target.checked })}
                        className="h-4 w-4 accent-[#1f6a52]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COMBO / TIERED QUANTITY DISCOUNT */}
      <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-800">Ưu đãi Mua Combo / Mua nhiều giá rẻ hơn</div>
            <div className="text-[11px] text-slate-500">
              Khách chọn Màu/Size rồi mua từ 2+ sản phẩm sẽ tự động được giảm thêm.
            </div>
          </div>
          <div className="flex gap-1.5">
            {comboRules.length === 0 && (
              <button
                type="button"
                onClick={() =>
                  onComboRulesChange([
                    { min_qty: 2, discount_percent: 10, label: "Combo 2 giảm 10%" },
                    { min_qty: 3, discount_percent: 15, label: "Combo 3 giảm 15%" },
                  ])
                }
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-50"
              >
                + Mẫu Combo 2 (-10%) &amp; 3 (-15%)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const nextQty = comboRules.length ? Math.max(...comboRules.map((c) => c.min_qty)) + 1 : 2;
                onComboRulesChange([
                  ...comboRules,
                  { min_qty: nextQty, discount_percent: 10, label: `Combo ${nextQty} giảm 10%` },
                ]);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
            >
              + Thêm mức
            </button>
          </div>
        </div>

        {comboRules.map((tier, idx) => {
          const discountedUnit = Math.max(0, Math.round(effectiveComboBase * (1 - tier.discount_percent / 100)));
          const comboTotal = discountedUnit * tier.min_qty;
          const savedTotal = Math.max(0, effectiveComboBase * tier.min_qty - comboTotal);
          return (
          <div key={idx} className="space-y-1.5 rounded-lg bg-white p-2 border border-amber-100 text-xs">
            <div className="grid grid-cols-12 items-center gap-2">
              <div className="col-span-3 flex items-center gap-1">
                <span className="text-[11px] text-slate-500">Từ</span>
                <input
                  type="number"
                  min={2}
                  value={tier.min_qty}
                  onChange={(e) => {
                    const min_qty = Math.max(2, Math.floor(Number(e.target.value) || 2));
                    onComboRulesChange(comboRules.map((c, i) => (i === idx ? { ...c, min_qty } : c)));
                  }}
                  className="w-14 rounded border border-slate-200 px-2 py-1 text-xs"
                />
                <span className="text-[11px] text-slate-500">SP</span>
              </div>
              <div className="col-span-3 flex items-center gap-1">
                <span className="text-[11px] text-slate-500">Giảm</span>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={tier.discount_percent}
                  onChange={(e) => {
                    const discount_percent = Math.min(90, Math.max(1, Number(e.target.value) || 1));
                    onComboRulesChange(comboRules.map((c, i) => (i === idx ? { ...c, discount_percent } : c)));
                  }}
                  className="w-14 rounded border border-slate-200 px-2 py-1 text-xs"
                />
                <span className="text-[11px] text-slate-500">%</span>
              </div>
              <input
                type="text"
                value={tier.label}
                onChange={(e) =>
                  onComboRulesChange(comboRules.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c)))
                }
                placeholder="Nhãn (VD: Combo 2 giảm 10%)"
                className="col-span-5 rounded border border-slate-200 px-2 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => onComboRulesChange(comboRules.filter((_, i) => i !== idx))}
                className="col-span-1 text-center font-bold text-rose-500 hover:text-rose-700"
              >
                ×
              </button>
            </div>
            {effectiveComboBase > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded bg-emerald-50/70 px-2.5 py-1 text-[11px] text-[#1f6a52]">
                <span>
                  Giá giảm còn: <b>{discountedUnit.toLocaleString("vi-VN")}đ/SP</b>
                </span>
                <span>•</span>
                <span>
                  Tổng {tier.min_qty} SP: <b>{comboTotal.toLocaleString("vi-VN")}đ</b>
                </span>
                <span>•</span>
                <span className="text-amber-700 font-semibold">
                  Tiết kiệm {savedTotal.toLocaleString("vi-VN")}đ
                </span>
              </div>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}
