export type CreateOrderPayload = {
  shipping_address: string;
  use_cart: boolean;
  notes?: string;
  payment_method?: string; // Tạm thời để FE handle UI, BE có thể chưa dùng hết
  discount_code?: string;
};

export type OrderResponse = {
  id: number;
  user_id: number;
  status: string;
  sub_total: string;
  discount_amount: string;
  discount_id: number | null;
  total_amount: string;
  shipping_address: string;
  created_at: string;
  updated_at: string;
};
