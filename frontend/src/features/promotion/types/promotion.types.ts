export interface DiscountTarget {
  id?: number;
  discount_id?: number;
  target_type: "apply_product" | "apply_category" | "gift_item" | "bundle_item";
  target_id: number;
  extra_value?: number | null;
  product?: any;
}

export interface Promotion {
  id: number;
  code: string;
  name: string | null;
  description: string | null;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  shipping_max_value?: number | null;
  promotion_type: "coupon" | "flash_sale" | "free_shipping" | "bundle" | "gift" | "auto_discount";
  customer_segment: "all" | "retail" | "wholesale";
  target_type: "all_products" | "specific_products" | "specific_categories";
  auto_apply: boolean;
  status: "draft" | "scheduled" | "active" | "paused" | "expired";
  start_date: string;
  end_date: string;
  usage_limit: number;
  usage_count: number;
  is_active: boolean;
  allowed_membership_levels?: string;
  targets?: DiscountTarget[];
  created_at?: string;
  updated_at?: string;
}

export interface ValidateDiscountResponse {
  discount: Promotion;
  discount_amount: number;
}

export interface PromotionKPIStats {
  activeCampaigns: number;
  totalUsage: number;
  totalCost: number;
  attributedRevenue: number;
  roi: number;
}

export interface PromotionAnalyticsItem {
  discount_id: number;
  usageCount: number;
  totalCost: number;
  totalRevenue: number;
  Discount: {
    name: string | null;
    code: string | null;
    promotion_type: string;
  };
}
