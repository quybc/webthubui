export type CartItem = {
  id: number;
  product_id: number;
  product_variant_id?: number | null;
  sku?: string | null;
  variant_options?: string[];
  name: string;
  brand: string;
  image: string | null;
  price_retail: number;
  price_wholesale: number;
  /** Giá thực tế áp dụng cho user (sỉ/lẻ, có tính flash sale) */
  item_price: number;
  is_flash_sale: boolean;
  flash_sale_percent: number | null;
  apply_for_wholesale: boolean;
  apply_for_retail: boolean;
  quantity: number;
  /** = item_price * quantity */
  subtotal: number;
  is_wholesale_price: boolean;
  stock: number;
  category: { id: number; name: string } | null;
};

export type CartData = {
  items: CartItem[];
  total_amount: number;
  item_count: number;
};

export type AddToCartPayload = {
  product_id: number;
  product_variant_id?: number | null;
  quantity: number;
};

export type UpdateCartItemPayload = {
  quantity: number;
};
