import { api } from "@/lib/axios";
import type {
  CartData,
  AddToCartPayload,
  UpdateCartItemPayload,
} from "@/features/cart/types/cart.types";
import type { ApiResponse } from "@/types";

const BASE = "/api/cart";

/**
 * Lấy giỏ hàng của user hiện tại (gửi kèm Bearer token tự động qua axios interceptor).
 */
export const fetchCart = async (): Promise<CartData> => {
  const res = await api.get<ApiResponse<CartData>>(BASE);
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};

/**
 * Thêm sản phẩm vào giỏ hàng.
 */
export const addToCartApi = async (payload: AddToCartPayload): Promise<CartData> => {
  const res = await api.post<ApiResponse<CartData>>(`${BASE}/items`, payload);
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};

/**
 * Thêm hàng loạt sản phẩm vào giỏ hàng.
 */
export const addBatchToCartApi = async (payload: { items: { product_id: number; quantity: number }[] }): Promise<CartData> => {
  const res = await api.post<ApiResponse<CartData>>(`${BASE}/items/batch`, payload);
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};

/**
 * Cập nhật số lượng của một item.
 */
export const updateCartItemApi = async (
  itemId: number,
  payload: UpdateCartItemPayload,
): Promise<CartData> => {
  const res = await api.put<ApiResponse<CartData>>(`${BASE}/items/${itemId}`, payload);
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};

/**
 * Xóa một sản phẩm khỏi giỏ.
 */
export const removeCartItemApi = async (itemId: number): Promise<CartData> => {
  const res = await api.delete<ApiResponse<CartData>>(`${BASE}/items/${itemId}`);
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};

/**
 * Xóa toàn bộ giỏ hàng.
 */
export const clearCartApi = async (): Promise<CartData> => {
  const res = await api.delete<ApiResponse<CartData>>(BASE);
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};
