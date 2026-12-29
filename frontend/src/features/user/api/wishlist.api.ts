import { api } from "@/lib/axios";
import { mapApiProductToProductItem } from "@/features/product/api/product.api";
import type { ProductItem } from "@/features/product/types/product.types";

export const getWishlist = async (): Promise<ProductItem[]> => {
  const res = await api.get("/api/wishlist");
  const rows = Array.isArray(res.data?.data) ? res.data.data : [];
  return rows.map((item: Record<string, unknown>) => mapApiProductToProductItem(item));
};

export const getWishlistItemIds = async (): Promise<number[]> => {
  const res = await api.get("/api/wishlist/ids");
  return res.data.data;
};

export const toggleWishlist = async (productId: number): Promise<{ wishlisted: boolean }> => {
  const res = await api.post("/api/wishlist/toggle", { product_id: productId });
  return res.data.data;
};
