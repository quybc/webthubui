import { api } from "@/lib/axios";
import { Order } from "../types/order.types";

export const getOrders = async (): Promise<Order[]> => {
  const res = await api.get("/api/orders");
  return res.data.data;
};

export const getOrderById = async (id: number | string): Promise<Order> => {
  const res = await api.get(`/api/orders/${id}`);
  return res.data.data;
};
