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
  customer_level: "Silver" | "Gold" | "Platinum";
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
  todayRevenue: number;
  todayOrders: number;
  totalUsers: number;
  pendingWholesaleApplications: number;
  dailyRevenue: {
    date: string;
    dayLabel: string;
    revenue: number;
  }[];
  recentOrders: {
    code: string;
    customer: string;
    product: string;
    amount: number;
    status: string;
  }[];
  lowStockProducts: {
    id: number;
    name: string;
    stock: number;
  }[];
  totalLowStockProductsCount: number;
};

