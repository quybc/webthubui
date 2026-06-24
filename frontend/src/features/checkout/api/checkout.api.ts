import { api } from "@/lib/axios";
import type { CreateOrderPayload, OrderResponse } from "@/features/checkout/types/checkout.types";
import type { ApiResponse } from "@/types";

const BASE = "/api/orders";

/**
 * Tạo đơn hàng mới từ giỏ hàng.
 */
export const createOrderApi = async (payload: CreateOrderPayload): Promise<OrderResponse> => {
  const res = await api.post<ApiResponse<OrderResponse>>(BASE, payload);
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
};
