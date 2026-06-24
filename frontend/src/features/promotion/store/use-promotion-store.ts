"use client";

import { create } from "zustand";
import type { Promotion } from "../types/promotion.types";

type PromotionStore = {
  appliedDiscount: Promotion | null;
  discountAmount: number;
  setAppliedDiscount: (discount: Promotion, amount: number) => void;
  clearDiscount: () => void;
};

export const usePromotionStore = create<PromotionStore>((set) => ({
  appliedDiscount: null,
  discountAmount: 0,
  setAppliedDiscount: (discount, amount) => set({ appliedDiscount: discount, discountAmount: amount }),
  clearDiscount: () => set({ appliedDiscount: null, discountAmount: 0 }),
}));
