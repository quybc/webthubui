"use client";

import { create } from "zustand";
import type { CartData, CartItem } from "@/features/cart/types/cart.types";

type CartStore = {
  /** Dữ liệu giỏ hàng từ server */
  cart: CartData | null;
  /** Số lượng sản phẩm trong giỏ (dùng để hiển thị badge) */
  itemCount: number;
  /** Ghi đè toàn bộ dữ liệu giỏ hàng */
  setCart: (cart: CartData) => void;
  /** Xóa giỏ hàng khi logout */
  clearCart: () => void;
};

export const useCartStore = create<CartStore>((set) => ({
  cart: null,
  itemCount: 0,
  setCart: (cart) => set({ cart, itemCount: cart.item_count }),
  clearCart: () => set({ cart: null, itemCount: 0 }),
}));
