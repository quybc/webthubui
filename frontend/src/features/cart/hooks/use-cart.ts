"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCartStore } from "@/features/cart/store/use-cart-store";
import {
  fetchCart,
  addToCartApi,
  addBatchToCartApi,
  updateCartItemApi,
  removeCartItemApi,
  clearCartApi,
} from "@/features/cart/api/cart.api";
import type { AddToCartPayload, UpdateCartItemPayload } from "@/features/cart/types/cart.types";
import { getAuthToken } from "@/lib/auth";

const CART_QUERY_KEY = ["cart"];

/**
 * Hook lấy giỏ hàng (dùng React Query - chỉ gọi khi đã đăng nhập).
 */
export const useCart = () => {
  const { setCart } = useCartStore();
  const isLoggedIn = Boolean(getAuthToken());

  return useQuery({
    queryKey: CART_QUERY_KEY,
    queryFn: async () => {
      const data = await fetchCart();
      setCart(data);
      return data;
    },
    enabled: isLoggedIn,
    staleTime: 30_000,
  });
};

/**
 * Hook thêm sản phẩm vào giỏ hàng.
 */
export const useAddToCart = () => {
  const queryClient = useQueryClient();
  const { setCart } = useCartStore();
  const isLoggedIn = Boolean(getAuthToken());

  return useMutation({
    mutationFn: async (payload: AddToCartPayload) => {
      if (isLoggedIn) {
        return addToCartApi(payload);
      } else {
        // Guest Cart: Lưu tạm vào localStorage
        const localCartStr = localStorage.getItem("guest_cart") || "[]";
        let items: { product_id: number; product_variant_id?: number | null; quantity: number }[] = [];
        try {
          items = JSON.parse(localCartStr);
          if (!Array.isArray(items)) items = [];
        } catch {
          items = [];
        }
        const targetVariantId = payload.product_variant_id ?? null;
        const exist = items.find(
          (i) => i.product_id === payload.product_id && (i.product_variant_id ?? null) === targetVariantId,
        );
        if (exist) {
          exist.quantity += payload.quantity;
        } else {
          items.push({
            product_id: payload.product_id,
            ...(targetVariantId ? { product_variant_id: targetVariantId } : {}),
            quantity: payload.quantity,
          });
        }
        localStorage.setItem("guest_cart", JSON.stringify(items));
        
        // Trả về mock schema data cho onSuccess
        const totalItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
        return {
          items: [],
          total_amount: 0,
          item_count: totalItemsCount,
        } as any;
      }
    },
    onSuccess: (data) => {
      setCart(data);
      if (isLoggedIn) {
        queryClient.setQueryData(CART_QUERY_KEY, data);
      }
    },
  });
};

/**
 * Hook thêm hàng loạt sản phẩm vào giỏ (dùng cho Combo).
 */
export const useAddBatchToCart = () => {
  const queryClient = useQueryClient();
  const { setCart } = useCartStore();
  const isLoggedIn = Boolean(getAuthToken());

  return useMutation({
    mutationFn: async (payload: { items: { product_id: number; quantity: number }[] }) => {
      if (isLoggedIn) {
        return addBatchToCartApi(payload);
      } else {
        // Guest Cart: Lưu tạm các sản phẩm vào localStorage
        const localCartStr = localStorage.getItem("guest_cart") || "[]";
        let items: { product_id: number; quantity: number }[] = [];
        try {
          items = JSON.parse(localCartStr);
          if (!Array.isArray(items)) items = [];
        } catch {
          items = [];
        }

        payload.items.forEach((newItem) => {
          const exist = items.find((i) => i.product_id === newItem.product_id);
          if (exist) {
            exist.quantity += newItem.quantity;
          } else {
            items.push({ product_id: newItem.product_id, quantity: newItem.quantity });
          }
        });
        
        localStorage.setItem("guest_cart", JSON.stringify(items));
        
        const totalItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
        return {
          items: [],
          total_amount: 0,
          item_count: totalItemsCount,
        } as any;
      }
    },
    onSuccess: (data) => {
      setCart(data);
      if (isLoggedIn) {
        queryClient.setQueryData(CART_QUERY_KEY, data);
      }
    },
  });
};

/**
 * Hook cập nhật số lượng item trong giỏ.
 */
export const useUpdateCartItem = () => {
  const queryClient = useQueryClient();
  const { setCart } = useCartStore();

  return useMutation({
    mutationFn: ({ itemId, payload }: { itemId: number; payload: UpdateCartItemPayload }) =>
      updateCartItemApi(itemId, payload),
    onSuccess: (data) => {
      setCart(data);
      queryClient.setQueryData(CART_QUERY_KEY, data);
    },
  });
};

/**
 * Hook xóa một sản phẩm khỏi giỏ.
 */
export const useRemoveCartItem = () => {
  const queryClient = useQueryClient();
  const { setCart } = useCartStore();

  return useMutation({
    mutationFn: (itemId: number) => removeCartItemApi(itemId),
    onSuccess: (data) => {
      setCart(data);
      queryClient.setQueryData(CART_QUERY_KEY, data);
    },
  });
};

/**
 * Hook xóa toàn bộ giỏ hàng.
 */
export const useClearCart = () => {
  const queryClient = useQueryClient();
  const { clearCart } = useCartStore();

  return useMutation({
    mutationFn: clearCartApi,
    onSuccess: () => {
      clearCart();
      queryClient.setQueryData(CART_QUERY_KEY, { items: [], total_amount: 0, item_count: 0 });
    },
  });
};
