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
