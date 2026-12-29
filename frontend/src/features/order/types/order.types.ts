export interface ProductStub {
  id: number;
  name: string;
  price_retail: number;
  price_wholesale: number;
  stock: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  quantity: number;
  price_unit: number;
  subtotal: number;
  createdAt: string;
  updatedAt: string;
  Product?: ProductStub;
}

export interface Order {
  id: number;
  user_id: number;
  status: string;
  payment_method?: string | null;
  payment_status?: string | null;
  total_amount: string; // Decimal in DB usually comes as string in JSON
  shipping_address: string;
  createdAt: string;
  updatedAt: string;
  OrderItems: OrderItem[];
}
