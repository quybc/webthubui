import { useQuery } from "@tanstack/react-query";
import { getOrders } from "../api/order.api";
import { Order } from "../types/order.types";

export const useOrders = () => {
  return useQuery<Order[]>({
    queryKey: ["orders"],
    queryFn: getOrders,
    staleTime: 0,
    refetchOnMount: "always",
  });
};
