export type AdminPagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type AdminListResponse<T> = {
  items: T[];
  pagination: AdminPagination;
};

export type AdminProduct = {
  id: number;
  name: string;
  sku: string | null;
  variants: string | null;
  combo_rules?: Array<{ min_qty: number; discount_percent: number; label?: string }>;
  product_variants?: Array<{
    id: number;
    product_id: number;
    sku: string | null;
    option_values: string[];
    retail_price: number;
    stock: number;
    image_url?: string | null;
    is_active: boolean;
  }>;
  description: string | null;
  content?: string | null;
  brand?: string | null;
  category_id: number;
  brand_id?: number | null;
  category?: { id: number; name: string; slug: string } | null;
  stock: number;
  price: number;
  original_price?: number;
  price_retail?: number;
  price_wholesale?: number;
  is_flash_sale?: boolean;
  apply_for_wholesale?: boolean;
  apply_for_retail?: boolean;
  flash_sale_percent?: number | null;
  images: string[];
  cover_image?: string | null;
  is_active: boolean;
  sold_quantity: number;
  reserved_stock: number;
  revenue: number;
};

export type AdminProductStats = {
  totalProducts: number;
  activeProducts: number;
  hiddenProducts: number;
  outOfStock: number;
  lowStock: number;
  flashSaleProducts: number;
};

export type AdminCategory = {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  level: number;
  is_active?: boolean;
  product_count?: number;
  child_count?: number;
  created_at?: string;
  description?: string | null;
};

export type AdminCategoryStats = {
  totalCategories: number;
  parentCategories: number;
  childCategories: number;
  emptyCategories: number;
};

export type AdminUser = {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  role: string;
  customer_type: "retail" | "wholesale";
  account_status: "pending" | "approved" | "rejected" | "info_requested";
  wholesale_approved: boolean;
  is_active: boolean;
  registered_at: string;
  last_login: string;
  gender: string | null;
  total_orders: number;
  total_spending: number;
  customer_level: string;
  points?: number;
  latest_application: {
    id: number;
    company_name: string;
    tax_code: string | null;
    status: "pending" | "approved" | "rejected" | "info_requested";
    note: string | null;
    created_at: string;
    rep_name?: string | null;
    rep_phone?: string | null;
    rep_email?: string | null;
    rep_id_number?: string | null;
    store_name?: string | null;
    business_type?: string | null;
    website?: string | null;
    facebook_page?: string | null;
    province?: string | null;
    district?: string | null;
    ward?: string | null;
    detailed_address?: string | null;
    years_in_business?: number | null;
    monthly_revenue?: number | null;
    id_card_front?: string | null;
    id_card_back?: string | null;
    business_license?: string | null;
    store_photos?: string | null;
    business_category?: string | null;
    reviewed_by?: number | null;
  } | null;
};

export type AdminUserStats = {
  totalUsers: number;
  retailUsers: number;
  wholesaleUsers: number;
  activeUsers: number;
  disabledUsers: number;
  pendingWholesaleApplications: number;
};

export type WholesaleApplication = {
  id: number;
  status: "pending" | "approved" | "rejected" | "info_requested";
  company_name: string;
  tax_code: string | null;
  note: string | null;
  user: {
    id: number;
    full_name: string;
    email: string;
    role: string;
    wholesale_approved: boolean;
  } | null;
  created_at: string;
  rep_name?: string | null;
  rep_phone?: string | null;
  rep_email?: string | null;
  rep_id_number?: string | null;
  store_name?: string | null;
  business_type?: string | null;
  website?: string | null;
  facebook_page?: string | null;
  province?: string | null;
  district?: string | null;
  ward?: string | null;
  detailed_address?: string | null;
  years_in_business?: number | null;
  monthly_revenue?: number | null;
  id_card_front?: string | null;
  id_card_back?: string | null;
  business_license?: string | null;
  store_photos?: string | null;
  business_category?: string | null;
  reviewed_by?: number | null;
};

export type WholesaleReviewHistoryItem = {
  id: number;
  action: "approved" | "rejected" | "info_requested";
  note: string | null;
  admin: {
    id: number;
    full_name: string;
    email: string;
  } | null;
  created_at: string;
};

export type BannerItem = {
  id: number;
  title: string;
  subtitle: string;
  cta_text: string;
  cta_link: string;
  image_url: string;
  order_index: number;
  is_active: boolean;
  created_at: string;
};

export type AdminFAQ = {
  id: number;
  question: string;
  answer: string;
  is_active: boolean;
  created_at: string;
};

export type AdminBrand = {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
};

export type AdminDashboardStats = {
  totalRevenue?: number;
  monthRevenue?: number;
  weekRevenue?: number;
  todayRevenue: number;
  totalOrders?: number;
  todayOrders: number;
  pendingOrders?: number;
  orderStatusCounts?: {
    pending: number;
    confirmed: number;
    shipping: number;
    completed: number;
    cancelled: number;
  };
  totalUsers: number;
  newUsersThisMonth?: number;
  pendingWholesaleApplications: number;
  productSummary?: {
    totalProducts: number;
    activeProducts: number;
    hiddenProducts: number;
    outOfStock: number;
    lowStock: number;
    flashSaleProducts: number;
  };
  totalCategories?: number;
  totalBrands?: number;
  activePromotions?: number;
  topProducts?: {
    id: number;
    name: string;
    sold: number;
    revenue: number;
    stock: number;
  }[];
  dailyRevenue: {
    date: string;
    shortDate?: string;
    dayLabel: string;
    revenue: number;
    ordersCount?: number;
  }[];
  recentOrders: {
    id?: number;
    code: string;
    customer: string;
    product: string;
    amount: number;
    status: string;
    rawStatus?: string;
    createdAt?: string;
  }[];
  lowStockProducts: {
    id: number;
    name: string;
    stock: number;
  }[];
  totalLowStockProductsCount: number;
};

export type SecurityOverview = {
  findings_open: number;
  critical_findings: number;
  blocked_events_24h: number;
  auth_failures_24h: number;
  missing_secrets: number;
  total_secrets: number;
};

export type SecuritySecretHealth = {
  key: string;
  masked_value: string;
  source: "env" | "db" | "missing";
  is_set: boolean;
  overridden_by_env: boolean;
  last_updated_at: string | null;
};

export type SecurityActivityItem = {
  id: number;
  event_type: string;
  category: string;
  severity: string;
  route: string | null;
  method: string | null;
  ip_address: string | null;
  identifier: string | null;
  request_id: string | null;
  metadata: Record<string, unknown>;
  occurred_at: string;
};

export type SecurityFinding = {
  id: number;
  finding_key: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low" | string;
  status: "open" | "accepted" | "remediated" | string;
  category: string;
  summary: string;
  recommendation: string | null;
  evidence: Record<string, unknown>;
  resolved_by_user_id: number | null;
  resolved_note: string | null;
  resolved_at: string | null;
  last_scanned_at: string;
  updated_at: string;
};

export type AdminPermission = {
  id: number;
  code: string;
  name: string;
  group: string;
  description?: string | null;
};

export type AdminStaff = {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  is_super_admin: boolean;
  created_at: string;
  permissions: string[];
};
