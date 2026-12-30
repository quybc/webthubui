export type ProductVariantGroup = {
  name: string;
  options: string[];
  images?: Record<string, string>;
};

export type ProductVariantItem = {
  id: number;
  product_id: number;
  sku: string | null;
  option_values: string[];
  retail_price: number;
  stock: number;
  image_url: string | null;
  is_active: boolean;
};

export type ProductItem = {
  id: number;
  slug: string;
  name: string;
  description?: string;
  content?: string | null;
  image: string;
  price: number;
  price_retail: number;
  price_wholesale: number;
  is_flash_sale: boolean;
  flash_sale_percent: number;
  apply_for_wholesale?: boolean;
  apply_for_retail?: boolean;
  salePrice?: number;
  rating: number;
  sold: number;
  stock?: number;
  wishlist_count?: number;
  brand: string;
  category: string;
  images?: string[];
  variants?: ProductVariantGroup[];
  combo_rules?: Array<{ min_qty: number; discount_percent: number; label: string }>;
  product_variants?: ProductVariantItem[];
};

export type ProductListResult = {
  items: ProductItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};
