"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  LayoutDashboard,
  MoonStar,
  Sun,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Tags,
  Users,
  LogOut,
  Building,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Menu,
  Link2,
} from "lucide-react";
import UserManagementPanel from "./user-management-panel";
import ProductManagementPanel from "./product-management-panel";
import OrderManagementPanel from "./order-management-panel";
import BannerManager from "./banner-manager";
import SystemSettingManager from "./system-setting-manager";
import PancakeSyncPanel from "./pancake-sync-panel";
import FaqManagement from "./faq-management";
import BrandManagement from "./brand-management";
import PromotionManagement from "../../promotion/components/promotion-management";
import StaffManagementPanel from "./staff-management-panel";
import WholesaleVerificationPanel from "./wholesale-verification-panel";
import SecurityCenterPanel from "./security-center-panel";
import { clearAuthSession, getAuthPermissions, getIsSuperAdmin } from "@/lib/auth";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "../admin-permissions";
import type { AdminCategory, AdminProduct } from "../types/admin.types";
import {
  createAdminProduct,
  listAdminProducts,
  updateAdminProduct,
  listAdminBrands,
  listAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
  getAdminUserStats,
  getAdminDashboardStats,
} from "../api/admin.api";
import CategoryManagementPanel from "./category-management-panel";
import { limitProductImageSelection, MAX_PRODUCT_IMAGES } from "../product-images.contract";

const productSchema = z.object({
  name: z.string().min(2, "Tên sản phẩm tối thiểu 2 ký tự"),
  description: z.string().optional(),
  content: z.string().optional(),
  original_price: z.coerce.number().positive("Giá gốc phải lớn hơn 0"),
  price_retail: z.coerce.number().positive("Giá lẻ phải lớn hơn 0"),
  price_wholesale: z.coerce.number().positive("Giá sỉ phải lớn hơn 0"),
  isFlashSale: z.boolean(),
  applyForWholesale: z.boolean(),
  applyForRetail: z.boolean(),
  discountPercent: z.coerce.number().min(0, "Phần trăm giảm không hợp lệ").max(100, "Tối đa 100%"),
  category_id: z.coerce.number().int().positive("Vui lòng chọn category"),
  brand_id: z.coerce.number().int().optional(),
  stock: z.coerce.number().int().min(0, "Tồn kho không hợp lệ"),
}).superRefine((values, ctx) => {
  if (values.price_retail < values.original_price) {
    ctx.addIssue({
      code: "custom",
      message: "Giá lẻ không được thấp hơn giá gốc",
      path: ["price_retail"],
    });
  }
  if (values.price_wholesale < values.original_price) {
    ctx.addIssue({
      code: "custom",
      message: "Giá sỉ không được thấp hơn giá gốc",
      path: ["price_wholesale"],
    });
  }
  if (values.price_wholesale > values.price_retail) {
    ctx.addIssue({
      code: "custom",
      message: "Giá sỉ phải nhỏ hơn hoặc bằng giá lẻ",
      path: ["price_wholesale"],
    });
  }

  if (values.isFlashSale) {
    if (!values.applyForWholesale && !values.applyForRetail) {
      ctx.addIssue({
        code: "custom",
        message: "Vui lòng chọn đối tượng áp dụng flash sale",
        path: ["discountPercent"],
      });
    }
    if (values.discountPercent <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "Vui lòng nhập phần trăm giảm giá lớn hơn 0",
        path: ["discountPercent"],
      });
    }
  }
});

const parentCategorySchema = z.object({
  name: z.string().min(2, "Tên danh mục cha tối thiểu 2 ký tự"),
});

const childCategorySchema = z.object({
  name: z.string().min(2, "Tên danh mục con tối thiểu 2 ký tự"),
  parent_id: z.coerce.number().int().positive("Vui lòng chọn danh mục cha"),
});

const editCategorySchema = z.object({
  name: z.string().min(2, "Tên category tối thiểu 2 ký tự"),
  parent_id: z.coerce.number().int().nullable().optional(),
});

type ProductFormInput = z.input<typeof productSchema>;
type ProductFormValues = z.output<typeof productSchema>;
type ParentCategoryFormInput = z.input<typeof parentCategorySchema>;
type ParentCategoryFormValues = z.output<typeof parentCategorySchema>;
type ChildCategoryFormInput = z.input<typeof childCategorySchema>;
type ChildCategoryFormValues = z.output<typeof childCategorySchema>;
type EditCategoryFormInput = z.input<typeof editCategorySchema>;
type EditCategoryFormValues = z.output<typeof editCategorySchema>;

const LIST_LIMIT = 12;

const formatMoney = (value: number) => value.toLocaleString("vi-VN") + "đ";
const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

const toSlug = (text: string) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

const resolveAdminImageSrc = (value: string) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^(blob:|data:|https?:\/\/)/i.test(raw)) return raw;
  const normalized = raw.replace(/\\/g, "/");
  if (normalized.startsWith("/")) return `${apiBaseUrl}${normalized}`;
  return `${apiBaseUrl}/${normalized}`;
};

export default function AdminDashboard() {
  const router = useRouter();
  const qc = useQueryClient();
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("admin_dark_mode") === "true";
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem("admin_dark_mode", String(isDarkMode));
    if (isDarkMode) {
      document.body.classList.add("admin-dark-mode");
    } else {
      document.body.classList.remove("admin-dark-mode");
    }
    return () => {
      document.body.classList.remove("admin-dark-mode");
    };
  }, [isDarkMode]);

  const [activeMenu, setActiveMenu] = useState<
    "overview" | "categories" | "products" | "orders" | "users" | "staff" | "shipping" | "settings" | "faqs" | "brands" | "promotions" | "wholesale_verification" | "security"
  >(
    "overview",
  );
  const [settingsTab, setSettingsTab] = useState<
    "banners" | "notifications" | "reviews" | "theme" | "footer" | "email" | "zalo" | "pancake" | "shipping" | "about"
  >("banners");

  const searchParams = useSearchParams();

  useEffect(() => {
    const menuParam = searchParams.get("menu");
    const tabParam = searchParams.get("tab");
    if (menuParam) {
      setActiveMenu(menuParam as any);
    }
    if (tabParam) {
      setSettingsTab(tabParam as any);
    }
  }, [searchParams]);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("admin_sidebar_collapsed") === "true";
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem("admin_sidebar_collapsed", String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  const authPermissions = useMemo(
    () => (typeof window !== "undefined" ? getAuthPermissions() : []),
    [],
  );
  const isSuperAdmin = useMemo(
    () => (typeof window !== "undefined" ? getIsSuperAdmin() : false),
    [],
  );
  const canAccessAdmin = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.ADMIN_ACCESS, isSuperAdmin);
  const canViewDashboard = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.DASHBOARD_VIEW, isSuperAdmin);
  const canViewOrders = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.ORDERS_VIEW, isSuperAdmin);
  const canManageOrders = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.ORDERS_MANAGE, isSuperAdmin);
  const canManageProducts = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.PRODUCTS_MANAGE, isSuperAdmin);
  const canManageCategories = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.CATEGORIES_MANAGE, isSuperAdmin);
  const canManageBrands = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.BRANDS_MANAGE, isSuperAdmin);
  const canManageBanners = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.BANNERS_MANAGE, isSuperAdmin);
  const canManagePromotions = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.PROMOTIONS_MANAGE, isSuperAdmin);
  const canManageFaqs = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.FAQS_MANAGE, isSuperAdmin);
  const canManageChatbot = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.CHATBOT_MANAGE, isSuperAdmin);
  const canViewCustomers = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.CUSTOMERS_VIEW, isSuperAdmin);
  const canManageCustomers = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.CUSTOMERS_MANAGE, isSuperAdmin);
  const canDeleteCustomers = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.CUSTOMERS_DELETE, isSuperAdmin);
  const canReviewWholesale = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.WHOLESALE_REVIEW, isSuperAdmin);
  const canManageSettings = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.SETTINGS_MANAGE, isSuperAdmin);
  const canManageIntegrations = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.INTEGRATIONS_MANAGE, isSuperAdmin);
  const canManageStaff = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.STAFF_MANAGE, isSuperAdmin);
  const canViewSecurity = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.SECURITY_VIEW, isSuperAdmin);
  const shouldHideTopHeader = activeMenu === "settings" && (settingsTab === "pancake" || settingsTab === "zalo");

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    sales: true,
    products: true,
    customers: false,
    marketing: false,
    integrations: false,
    settings: false,
  });

  const toggleGroup = (groupKey: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  const [productPage, setProductPage] = useState(1);
  const [productSearch, setProductSearch] = useState("");
  const [productStatus, setProductStatus] = useState<"all" | "active" | "inactive">("all");
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [selectedProductParentId, setSelectedProductParentId] = useState(0);
  const [productPreview, setProductPreview] = useState<string[]>([]);
  const [productImages, setProductImages] = useState<File[]>([]);
  const [selectedCoverIndex, setSelectedCoverIndex] = useState(0);
  const [productImageError, setProductImageError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [categoryPage, setCategoryPage] = useState(1);
  const [categorySearch, setCategorySearch] = useState("");
  const [categoryStatus, setCategoryStatus] = useState<"all" | "active" | "inactive">("all");
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);

  const productForm = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      description: "",
      content: "",
      original_price: 0,
      price_retail: 0,
      price_wholesale: 0,
      isFlashSale: false,
      applyForWholesale: false,
      applyForRetail: false,
      discountPercent: 0,
      category_id: 0,
      brand_id: 0,
      stock: 0,
    },
  });

  const parentCategoryForm = useForm<ParentCategoryFormInput, unknown, ParentCategoryFormValues>({
    resolver: zodResolver(parentCategorySchema),
    defaultValues: {
      name: "",
    },
  });

  const childCategoryForm = useForm<ChildCategoryFormInput, unknown, ChildCategoryFormValues>({
    resolver: zodResolver(childCategorySchema),
    defaultValues: {
      name: "",
      parent_id: 0,
    },
  });

  const editCategoryForm = useForm<EditCategoryFormInput, unknown, EditCategoryFormValues>({
    resolver: zodResolver(editCategorySchema),
    defaultValues: {
      name: "",
      parent_id: null,
    },
  });

  const productsQuery = useQuery({
    queryKey: ["admin-products", productPage, productSearch, productStatus],
    queryFn: () =>
      listAdminProducts({
        page: productPage,
        limit: LIST_LIMIT,
        search: productSearch,
        is_active: productStatus,
      }),
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin-categories", categoryPage, categorySearch, categoryStatus],
    queryFn: () =>
      listAdminCategories({
        page: categoryPage,
        limit: LIST_LIMIT,
        search: categorySearch,
        is_active: categoryStatus,
      }),
  });

  const brandsQuery = useQuery({
    queryKey: ["admin-brands-all"],
    queryFn: () => listAdminBrands(),
  });

  const userStatsQuery = useQuery({
    queryKey: ["admin-user-stats"],
    queryFn: () => getAdminUserStats(),
  });

  const userStats = userStatsQuery.data;

  const categories = categoriesQuery.data?.items || [];
  const brands = brandsQuery.data || [];

  const resetProductEditor = () => {
    setEditingProduct(null);
    setProductImages([]);
    setProductPreview([]);
    setSelectedCoverIndex(0);
    setProductImageError("");
    setSelectedProductParentId(0);
    productForm.reset({
      name: "",
      description: "",
      content: "",
      original_price: 0,
      price_retail: 0,
      price_wholesale: 0,
      isFlashSale: false,
      applyForWholesale: false,
      applyForRetail: false,
      discountPercent: 0,
      category_id: 0,
      brand_id: 0,
      stock: 0,
    });
  };

  const resetCategoryEditor = () => {
    setEditingCategory(null);
    editCategoryForm.reset({ name: "", parent_id: null });
  };

  const productMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      const fd = new FormData();
      fd.append("name", values.name);
      fd.append("description", values.description || "");
      fd.append("content", values.content || "");
      fd.append("original_price", String(values.original_price));
      fd.append("price_retail", String(values.price_retail));
      fd.append("price_wholesale", String(values.price_wholesale));
      fd.append("isFlashSale", String(values.isFlashSale));
      fd.append("applyForWholesale", String(values.applyForWholesale));
      fd.append("applyForRetail", String(values.applyForRetail));
      fd.append("discountPercent", String(values.discountPercent || 0));
      fd.append("category_id", String(values.category_id));
      if (values.brand_id) {
        fd.append("brand_id", String(values.brand_id));
      } else {
        fd.append("brand_id", ""); // Cho phép xóa thương hiệu
      }
      fd.append("stock", String(values.stock));
      if (productImages.length) {
        fd.append("cover_image_index", String(selectedCoverIndex));
      } else if (editingProduct && productPreview[selectedCoverIndex]) {
        fd.append("cover_image", productPreview[selectedCoverIndex]);
      }
      for (const file of productImages.slice(0, MAX_PRODUCT_IMAGES)) fd.append("images", file);
      if (editingProduct) return updateAdminProduct(editingProduct.id, fd);
      return createAdminProduct(fd);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-products"] });
      resetProductEditor();
    },
  });

  const createParentCategoryMutation = useMutation({
    mutationFn: async (values: ParentCategoryFormValues) => {
      return createAdminCategory({
        name: values.name,
        parent_id: null,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-categories"] });
      parentCategoryForm.reset({ name: "" });
    },
  });

  const createChildCategoryMutation = useMutation({
    mutationFn: async (values: ChildCategoryFormValues) => {
      return createAdminCategory({
        name: values.name,
        parent_id: values.parent_id,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-categories"] });
      childCategoryForm.reset({ name: "", parent_id: 0 });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async (values: EditCategoryFormValues) => {
      if (!editingCategory) throw new Error("Vui lòng chọn danh mục cần sửa");
      return updateAdminCategory(editingCategory.id, {
        name: values.name,
        parent_id: values.parent_id || null,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-categories"] });
      resetCategoryEditor();
    },
  });

  const toggleProductStatusMutation = useMutation({
    mutationFn: async (payload: { id: number; is_active: boolean }) => {
      const fd = new FormData();
      fd.append("is_active", String(payload.is_active));
      return updateAdminProduct(payload.id, fd);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-products"] });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: number) => deleteAdminCategory(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-categories"] });
    },
  });

  const handleProductFile = (list: FileList | null) => {
    if (!list) return;
    const incomingFiles = Array.from(list);
    const { files, warning } = limitProductImageSelection(productImages, incomingFiles, MAX_PRODUCT_IMAGES);
    setProductImages(files);
    setProductPreview(files.map((file) => URL.createObjectURL(file)));
    setSelectedCoverIndex(0);
    setProductImageError(warning);
  };

  const removeSelectedProductImage = (index: number) => {
    const nextFiles = productImages.filter((_, fileIndex) => fileIndex !== index);
    const nextPreview = productPreview.filter((_, previewIndex) => previewIndex !== index);
    setProductImages(nextFiles);
    setProductPreview(nextPreview);
    setSelectedCoverIndex((current) => {
      if (!nextPreview.length) return 0;
      if (current === index) return 0;
      if (current > index) return current - 1;
      return current;
    });
    setProductImageError("");
  };

  const editProduct = (item: AdminProduct) => {
    setEditingProduct(item);
    setProductImages([]);
    setProductPreview(item.images || []);
    const coverIndex =
      item.cover_image && Array.isArray(item.images) ? item.images.findIndex((src) => src === item.cover_image) : -1;
    setSelectedCoverIndex(coverIndex >= 0 ? coverIndex : 0);
    setProductImageError("");
    const selectedCategory = categories.find((category) => category.id === item.category_id);
    setSelectedProductParentId(
      selectedCategory?.parent_id != null ? selectedCategory.parent_id : selectedCategory?.id || 0,
    );
    productForm.reset({
      name: item.name,
      description: item.description || "",
      content: (item as any).content || "",
      original_price: Number(item.original_price || item.price_retail || item.price || 0),
      price_retail: Number(item.price_retail || item.price || 0),
      price_wholesale: Number(item.price_wholesale || item.price || 0),
      isFlashSale: Boolean(item.is_flash_sale),
      applyForWholesale: Boolean(item.apply_for_wholesale),
      applyForRetail: Boolean(item.apply_for_retail),
      discountPercent: Number(item.flash_sale_percent || 0),
      category_id: item.category_id,
      brand_id: item.brand_id || 0,
      stock: item.stock,
    });
  };

  const editCategory = (item: AdminCategory) => {
    setEditingCategory(item);
    editCategoryForm.reset({
      name: item.name,
      parent_id: item.parent_id,
    });
  };

  const productError = (productsQuery.error as Error | null)?.message;
  const categoryError = (categoriesQuery.error as Error | null)?.message;

  const productPagination = productsQuery.data?.pagination;
  const categoryPagination = categoriesQuery.data?.pagination;

  const categoryParentOptions = useMemo(
    () => categories.filter((item) => item.parent_id == null && item.is_active !== false),
    [categories],
  );
  const editParentOptions = useMemo(
    () =>
      categories.filter((item) =>
        editingCategory ? item.id !== editingCategory.id && item.is_active !== false : item.is_active !== false,
      ),
    [categories, editingCategory],
  );
  const categoryLookup = useMemo(
    () => new Map(categories.map((item) => [item.id, item] as const)),
    [categories],
  );
  const productParentOptions = useMemo(
    () => categories.filter((item) => item.parent_id == null && item.is_active !== false),
    [categories],
  );
  const productChildOptions = useMemo(
    () =>
      categories.filter(
        (item) =>
          item.parent_id === selectedProductParentId &&
          item.is_active !== false,
      ),
    [categories, selectedProductParentId],
  );
  const categoryTreeRows = useMemo(() => {
    const byParent = new Map<number | null, AdminCategory[]>();
    for (const item of categories) {
      const key = item.parent_id ?? null;
      const group = byParent.get(key) || [];
      group.push(item);
      byParent.set(key, group);
    }

    const rows: Array<{ item: AdminCategory; depth: number; parentName: string | null }> = [];
    const visited = new Set<number>();

    const walk = (parentId: number | null, depth: number) => {
      const children = (byParent.get(parentId) || []).sort((a, b) =>
        a.name.localeCompare(b.name, "vi"),
      );
      for (const child of children) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        const parentName =
          child.parent_id != null ? categoryLookup.get(child.parent_id)?.name || null : null;
        rows.push({ item: child, depth, parentName });
        walk(child.id, depth + 1);
      }
    };

    walk(null, 0);
    const remaining = categories
      .filter((item) => !visited.has(item.id))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    for (const item of remaining) {
      const parentName =
        item.parent_id != null ? categoryLookup.get(item.parent_id)?.name || null : null;
      rows.push({ item, depth: 0, parentName });
    }

    return rows;
  }, [categories, categoryLookup]);

  const isImageLimitReached = productImages.length >= MAX_PRODUCT_IMAGES;
  const parentCategorySlugPreview = toSlug(parentCategoryForm.watch("name"));
  const childCategorySlugPreview = toSlug(childCategoryForm.watch("name"));
  const editCategorySlugPreview = toSlug(editCategoryForm.watch("name"));
  const watchOriginalPrice = Number(productForm.watch("original_price") || 0);
  const watchRetailPrice = Number(productForm.watch("price_retail") || 0);
  const watchWholesalePrice = Number(productForm.watch("price_wholesale") || 0);
  const watchFlashSaleEnabled = Boolean(productForm.watch("isFlashSale"));
  const watchApplyForWholesale = Boolean(productForm.watch("applyForWholesale"));
  const watchApplyForRetail = Boolean(productForm.watch("applyForRetail"));
  const watchFlashSalePercent = Number(productForm.watch("discountPercent") || 0);
  const hasFlashTarget = watchApplyForWholesale || watchApplyForRetail;
  const safeFlashPercent = Math.min(100, Math.max(0, watchFlashSalePercent));
  const discountMultiplier = watchFlashSaleEnabled && hasFlashTarget ? 1 - safeFlashPercent / 100 : 1;
  const previewRetailAfterDiscount = Math.max(0, Math.round(watchRetailPrice * discountMultiplier));
  const previewWholesaleAfterDiscount = Math.max(0, Math.round(watchWholesalePrice * discountMultiplier));
  
  const dashboardStatsQuery = useQuery({
    queryKey: ["admin-dashboard-stats"],
    queryFn: () => getAdminDashboardStats(),
  });

  const stats = dashboardStatsQuery.data;

  const dashboardStats = useMemo(() => {
    return {
      totalRevenue: stats?.todayRevenue || 0,
      todayOrders: stats?.todayOrders || 0,
      totalUsers: stats?.totalUsers || 0,
    };
  }, [stats]);

  const recentOrders = useMemo(() => {
    return stats?.recentOrders || [];
  }, [stats]);

  const inventoryItems = useMemo(() => {
    return stats?.lowStockProducts || [];
  }, [stats]);

  const todayFormatted = useMemo(() => {
    const date = new Date();
    return `${date.getDate()} Tháng ${date.getMonth() + 1}, ${date.getFullYear()}`;
  }, []);

  interface MenuSubItem {
    id: string;
    label: string;
    badge?: number;
    action: () => void;
    isActive: boolean;
  }

  interface MenuGroup {
    id: string;
    label: string;
    icon: React.ComponentType<any>;
    action?: () => void;
    isActive?: boolean;
    badge?: number;
    submenus?: MenuSubItem[];
  }

  const menuGroups: MenuGroup[] = useMemo(() => {
    return [
      {
        id: "overview",
        label: "Tổng quan",
        icon: LayoutDashboard,
        action: () => setActiveMenu("overview"),
        isActive: activeMenu === "overview",
      },
      {
        id: "sales",
        label: "Đơn hàng & Vận chuyển",
        icon: ShoppingBag,
        submenus: [
          {
            id: "orders",
            label: "Quản lý Đơn Hàng",
            badge: stats?.todayOrders && stats.todayOrders > 0 ? stats.todayOrders : undefined,
            action: () => setActiveMenu("orders"),
            isActive: activeMenu === "orders",
          },
          {
            id: "shipping_config",
            label: "Cấu hình Vận chuyển",
            action: () => {
              setActiveMenu("shipping");
            },
            isActive: activeMenu === "shipping",
          },
        ],
      },
      {
        id: "products",
        label: "Quản lý Sản Phẩm",
        icon: Package,
        submenus: [
          {
            id: "products_list",
            label: "Tất cả sản phẩm",
            badge: stats?.totalLowStockProductsCount && stats.totalLowStockProductsCount > 0 ? stats.totalLowStockProductsCount : undefined,
            action: () => setActiveMenu("products"),
            isActive: activeMenu === "products",
          },
          {
            id: "categories",
            label: "Quản lý danh mục",
            action: () => setActiveMenu("categories"),
            isActive: activeMenu === "categories",
          },
          {
            id: "brands",
            label: "Quản lý thương hiệu",
            action: () => setActiveMenu("brands"),
            isActive: activeMenu === "brands",
          },
        ],
      },
      {
        id: "customers",
        label: "Khách hàng & B2B",
        icon: Users,
        submenus: [
          {
            id: "users_list",
            label: "Khách hàng",
            action: () => setActiveMenu("users"),
            isActive: activeMenu === "users",
          },
          {
            id: "wholesale_verify",
            label: "Phê duyệt Khách sỉ B2B",
            badge: userStats?.pendingWholesaleApplications && userStats.pendingWholesaleApplications > 0 ? userStats.pendingWholesaleApplications : undefined,
            action: () => setActiveMenu("wholesale_verification"),
            isActive: activeMenu === "wholesale_verification",
          },
        ],
      },
      {
        id: "staff_group",
        label: "Nhân viên & Phân quyền",
        icon: Building,
        submenus: [
          {
            id: "staff_list",
            label: "Quản lý nhân viên",
            action: () => setActiveMenu("staff"),
            isActive: activeMenu === "staff",
          },
        ],
      },
      {
        id: "marketing",
        label: "Tiếp thị & Khuyến mãi",
        icon: Tags,
        submenus: [
          {
            id: "promotions",
            label: "Chương trình khuyến mãi",
            action: () => setActiveMenu("promotions"),
            isActive: activeMenu === "promotions",
          },
        ],
      },
      {
        id: "integrations",
        label: "Kết nối & Tích hợp",
        icon: Link2,
        submenus: [
          {
            id: "pancake",
            label: "Đồng bộ Pancake",
            action: () => {
              setActiveMenu("settings");
              setSettingsTab("pancake");
            },
            isActive: activeMenu === "settings" && settingsTab === "pancake",
          },
          {
            id: "zalo",
            label: "Zalo ZNS & Tin nhắn",
            action: () => router.push("/admin/zns"),
            isActive: activeMenu === "settings" && settingsTab === "zalo",
          },
          {
            id: "chatbot",
            label: "Kịch bản Chatbot FAQ",
            action: () => setActiveMenu("faqs"),
            isActive: activeMenu === "faqs",
          },
        ],
      },
      {
        id: "security",
        label: "Security Center",
        icon: Bell,
        action: () => setActiveMenu("security"),
        isActive: activeMenu === "security",
      },
      {
        id: "settings",
        label: "Website & Hệ thống",
        icon: Settings,
        submenus: [
          {
            id: "theme_favicon",
            label: "Giao diện & Favicon",
            action: () => {
              setActiveMenu("settings");
              setSettingsTab("theme");
            },
            isActive: activeMenu === "settings" && settingsTab === "theme",
          },
          {
            id: "banners",
            label: "Banner trang chủ",
            action: () => {
              setActiveMenu("settings");
              setSettingsTab("banners");
            },
            isActive: activeMenu === "settings" && settingsTab === "banners",
          },
          {
            id: "about_page",
            label: "Trang Giới thiệu",
            action: () => {
              setActiveMenu("settings");
              setSettingsTab("about");
            },
            isActive: activeMenu === "settings" && settingsTab === "about",
          },
          {
            id: "footer_config",
            label: "Cấu hình Footer",
            action: () => {
              setActiveMenu("settings");
              setSettingsTab("footer");
            },
            isActive: activeMenu === "settings" && settingsTab === "footer",
          },
          {
            id: "reviews",
            label: "Đánh giá khách hàng",
            action: () => {
              setActiveMenu("settings");
              setSettingsTab("reviews");
            },
            isActive: activeMenu === "settings" && settingsTab === "reviews",
          },
          {
            id: "general_notifications",
            label: "Cài đặt chung & Popup",
            action: () => {
              setActiveMenu("settings");
              setSettingsTab("notifications");
            },
            isActive: activeMenu === "settings" && settingsTab === "notifications",
          },
          {
            id: "email_smtp",
            label: "SMTP & Email",
            action: () => {
              setActiveMenu("settings");
              setSettingsTab("email");
            },
            isActive: activeMenu === "settings" && settingsTab === "email",
          },
        ],
      },
    ];
  }, [activeMenu, settingsTab, stats, userStats]);

  const visibleMenuGroups = useMemo(() => {
    const visibleSubmenus = new Set<string>([
      ...(canViewOrders ? ["orders"] : []),
      ...(canManageProducts ? ["products_list"] : []),
      ...(canManageCategories ? ["categories"] : []),
      ...(canManageBrands ? ["brands"] : []),
      ...(canViewCustomers ? ["users_list"] : []),
      ...(canManageStaff ? ["staff_list"] : []),
      ...(canReviewWholesale ? ["wholesale_verify"] : []),
      ...(canManagePromotions ? ["promotions"] : []),
      ...(canManageBanners ? ["banners"] : []),
      ...(canManageIntegrations ? ["reviews", "pancake", "zalo"] : []),
      ...(canManageFaqs || canManageChatbot ? ["chatbot"] : []),
      ...(canManageSettings ? ["general_notifications", "email_smtp", "theme_favicon", "footer_config", "shipping_config", "about_page"] : []),
    ]);

    return menuGroups
      .map((group) => {
        if (!group.submenus?.length) {
          if (group.id === "overview" && canViewDashboard) return group;
          if (group.id === "security" && canViewSecurity) return group;
          return null;
        }
        const submenus = group.submenus.filter((item) => visibleSubmenus.has(item.id));
        if (!submenus.length) return null;
        return { ...group, submenus };
      })
      .filter(Boolean) as MenuGroup[];
  }, [
    canManageBanners,
    canManageBrands,
    canManageCategories,
    canManageChatbot,
    canManageFaqs,
    canManageIntegrations,
    canManageProducts,
    canManagePromotions,
    canManageSettings,
    canManageStaff,
    canViewSecurity,
    canReviewWholesale,
    canViewCustomers,
    canViewDashboard,
    canViewOrders,
    menuGroups,
  ]);

  useEffect(() => {
    if (!canAccessAdmin) return;
    const hasSettingsAccess =
      (settingsTab === "about" && canManageSettings) ||
      (settingsTab === "banners" && canManageBanners) ||
      (settingsTab === "notifications" && canManageSettings) ||
      (settingsTab === "reviews" && canManageIntegrations) ||
      (settingsTab === "theme" && canManageSettings) ||
      (settingsTab === "footer" && canManageSettings) ||
      (settingsTab === "email" && canManageSettings) ||
      (settingsTab === "pancake" && canManageIntegrations) ||
      (settingsTab === "zalo" && canManageIntegrations);

    const allowed =
      (activeMenu === "overview" && canViewDashboard) ||
      (activeMenu === "orders" && canViewOrders) ||
      (activeMenu === "products" && canManageProducts) ||
      (activeMenu === "categories" && canManageCategories) ||
      (activeMenu === "brands" && canManageBrands) ||
      (activeMenu === "users" && canViewCustomers) ||
      (activeMenu === "staff" && canManageStaff) ||
      (activeMenu === "shipping" && canManageSettings) ||
      (activeMenu === "wholesale_verification" && canReviewWholesale) ||
      (activeMenu === "promotions" && canManagePromotions) ||
      (activeMenu === "security" && canViewSecurity) ||
      (activeMenu === "faqs" && (canManageFaqs || canManageChatbot)) ||
      (activeMenu === "settings" && hasSettingsAccess);

    if (allowed) return;

    if (canViewDashboard) {
      setActiveMenu("overview");
      return;
    }
    if (canViewOrders) {
      setActiveMenu("orders");
      return;
    }
    if (canManageProducts) {
      setActiveMenu("products");
      return;
    }
    if (canViewCustomers) {
      setActiveMenu("users");
      return;
    }
    if (canManageStaff) {
      setActiveMenu("staff");
    }
  }, [
    activeMenu,
    canAccessAdmin,
    canManageBanners,
    canManageBrands,
    canManageCategories,
    canManageFaqs,
    canManageIntegrations,
    canManageProducts,
    canManagePromotions,
    canManageSettings,
    canManageStaff,
    canReviewWholesale,
    canViewCustomers,
    canViewDashboard,
    canViewOrders,
    settingsTab,
    canManageChatbot,
  ]);

  return (
    <div className={`admin-theme-container ${isDarkMode ? "dark" : ""} rounded-2xl border border-[#dbe7e4] dark:border-[#2b4c43] bg-[#f4f7f6] dark:bg-[#0c1613] p-3 shadow-sm`}>
      <div className={`grid gap-4 transition-all duration-300 ${isSidebarCollapsed ? "xl:grid-cols-[64px_1fr]" : "xl:grid-cols-[240px_1fr]"}`}>
        <aside className={`flex min-h-[680px] flex-col justify-between rounded-2xl border border-[#dbe7e4] dark:border-[#2b4c43] bg-white dark:bg-[#11221e] p-3 transition-all duration-300 ${isSidebarCollapsed ? "w-16" : "w-60"}`}>
          <div>
            {/* Header / Shop Info */}
            <div className={`mb-4 rounded-xl bg-[#edf4f2] dark:bg-[#1a382e] p-3 transition-all duration-300 flex items-center ${isSidebarCollapsed ? "justify-center" : "gap-3"}`}>
              {isSidebarCollapsed ? (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1f6a52] text-white text-xs font-bold shadow-sm">
                  TB
                </div>
              ) : (
                <div className="flex items-center gap-3 w-full">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1f6a52] text-white text-sm font-bold shadow-sm">
                    TB
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-sm font-bold text-[#1f3f38] dark:text-emerald-400 truncate leading-tight">Thu Bùi</p>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4f8a7e] dark:text-[#4fac99] truncate mt-0.5">
                      Medical Beauty
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Menu groups */}
            <div className="space-y-1">
              {visibleMenuGroups.map((group) => {
                const hasSub = !!group.submenus;
                const isGroupActive = group.isActive || (group.submenus && group.submenus.some(sub => sub.isActive));
                const isGroupOpen = openGroups[group.id];
                const Icon = group.icon;

                // Check if this group has any notification badge
                const groupBadgeCount = group.submenus 
                  ? group.submenus.reduce((acc, sub) => acc + (sub.badge || 0), 0)
                  : (group.badge || 0);

                if (isSidebarCollapsed) {
                  // Collapsed sidebar rendering (Icons with hover flyout)
                  return (
                    <div key={group.id} className="relative group/menu flex justify-center py-1">
                      <button
                        type="button"
                        onClick={group.action || (() => toggleGroup(group.id))}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors relative ${
                          isGroupActive
                            ? "bg-[#1f6a52] text-white shadow-sm"
                            : "text-[#2b3f39] dark:text-slate-355 hover:bg-[#eef4f2] dark:hover:bg-[#1a382e]"
                        }`}
                      >
                        <Icon size={18} />
                        
                        {/* Little badge on the icon */}
                        {groupBadgeCount > 0 && (
                          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[8px] font-bold text-white shadow-sm">
                            {groupBadgeCount}
                          </span>
                        )}
                      </button>

                      {/* HOVER FLYOUT MENU */}
                      <div className="absolute left-full top-0 ml-3 z-55 hidden group-hover/menu:block w-52 rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-2.5 shadow-xl transition-all duration-200">
                        <div className="px-2.5 py-1.5 font-bold text-xs text-[#4f8a7e] dark:text-emerald-400 border-b border-slate-100 dark:border-slate-800 mb-1.5 flex items-center justify-between">
                          <span>{group.label}</span>
                          {groupBadgeCount > 0 && (
                            <span className="rounded bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-450 px-1.5 py-0.5 text-[10px] font-bold">
                              {groupBadgeCount}
                            </span>
                          )}
                        </div>
                        {hasSub && group.submenus ? (
                          <div className="space-y-0.5">
                            {group.submenus.map((sub) => (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={sub.action}
                                className={`w-full text-left flex items-center justify-between px-2.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                                  sub.isActive
                                    ? "bg-[#edf4f2] text-[#1f6a52] dark:bg-[#1a382e] dark:text-emerald-400"
                                    : "text-slate-655 dark:text-slate-350 hover:bg-[#f4f7f6] dark:hover:bg-[#203c34]"
                                }`}
                              >
                                <span>{sub.label}</span>
                                {sub.badge && sub.badge > 0 && (
                                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                                    {sub.badge}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={group.action}
                            className="w-full text-left px-2.5 py-2 text-xs font-semibold text-slate-655 dark:text-slate-350 hover:bg-[#f4f7f6] dark:hover:bg-[#203c34] rounded-md transition-colors"
                          >
                            Đi tới {group.label}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }

                // Expanded sidebar rendering
                return (
                  <div key={group.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={group.action || (() => toggleGroup(group.id))}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors ${
                        !hasSub && isGroupActive
                          ? "bg-[#1f6a52] text-white shadow-sm"
                          : "text-[#2b3f39] dark:text-slate-355 hover:bg-[#eef4f2] dark:hover:bg-[#1a382e]"
                      } ${hasSub && isGroupActive ? "text-[#1f6a52] dark:text-emerald-400 font-bold" : ""}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon size={18} className={isGroupActive && hasSub ? "text-[#1f6a52] dark:text-emerald-400" : ""} />
                        <span className="truncate">{group.label}</span>
                      </div>
                      
                      {hasSub ? (
                        <div className="flex items-center gap-1.5">
                          {groupBadgeCount > 0 && !isGroupOpen && (
                            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white animate-pulse">
                              {groupBadgeCount}
                            </span>
                          )}
                          {isGroupOpen ? <ChevronUp size={14} className="opacity-60" /> : <ChevronDown size={14} className="opacity-60" />}
                        </div>
                      ) : (
                        groupBadgeCount > 0 && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white animate-pulse">
                            {groupBadgeCount}
                          </span>
                        )
                      )}
                    </button>

                    {/* Submenu rendering under parent item */}
                    {hasSub && isGroupOpen && group.submenus && (
                      <div className="ml-4 pl-3.5 space-y-1 border-l border-[#dbe7e4] dark:border-[#2b4c43] transition-all">
                        {group.submenus.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={sub.action}
                            className={`flex w-full items-center justify-between rounded-md px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                              sub.isActive
                                ? "bg-[#edf4f2] text-[#1f6a52] dark:bg-[#1a382e] dark:text-emerald-400"
                                : "text-[#5f766f] dark:text-slate-400 hover:bg-[#f4f7f6] dark:hover:bg-[#1c322c] hover:text-[#2b3f39] dark:hover:text-white"
                            }`}
                          >
                            <span className="truncate">{sub.label}</span>
                            {sub.badge && sub.badge > 0 && (
                              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                                {sub.badge}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom actions (Collapse toggle & Logout) */}
          <div className="mt-4 space-y-2 pt-2 border-t border-[#dbe7e4] dark:border-[#2b4c43]">
            {/* Collapse / Expand Toggle Button */}
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#dbe7e4] dark:border-[#2b4c43] px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-[#f4f7f6] dark:hover:bg-[#1a382e] transition-colors"
              title={isSidebarCollapsed ? "Mở rộng Sidebar" : "Thu gọn Sidebar"}
            >
              {isSidebarCollapsed ? (
                <ChevronRight size={16} />
              ) : (
                <>
                  <ChevronLeft size={16} />
                  <span>Thu gọn sidebar</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                clearAuthSession();
                router.replace("/login");
              }}
              className={`flex w-full items-center justify-center gap-2 rounded-lg border border-[#dbe7e4] dark:border-[#2b4c43] px-3 py-2 text-sm font-semibold text-[#a83f52] hover:bg-[#fff1f4] dark:hover:bg-[#3d1820] transition-colors ${
                isSidebarCollapsed ? "px-1" : ""
              }`}
            >
              <LogOut size={16} className="shrink-0" />
              {!isSidebarCollapsed && <span>Đăng xuất</span>}
            </button>
          </div>
        </aside>

        <section className="space-y-4">
          {!shouldHideTopHeader ? <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#dbe7e4] dark:border-[#2b4c43] bg-white dark:bg-[#11221e] p-3">
            <div className="min-w-64 flex-1 rounded-lg border border-[#e2e8f0] dark:border-slate-800 bg-[#f8fafc] dark:bg-slate-950 px-3 py-2 text-sm text-neutral-500 dark:text-slate-400">
              Tìm kiếm khách hàng, đơn hàng...
            </div>
            <button type="button" className="rounded-lg bg-[#f8fafc] dark:bg-slate-900 p-2 text-[#2b3f39] dark:text-slate-300">
              <Bell size={16} />
            </button>
            <button
              type="button"
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="rounded-lg bg-[#f8fafc] dark:bg-slate-900 p-2 text-[#2b3f39] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={isDarkMode ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
            >
              {isDarkMode ? <Sun size={16} /> : <MoonStar size={16} />}
            </button>
            <span className="rounded-lg bg-[#edf4f2] dark:bg-[#1a382e] px-3 py-2 text-xs font-semibold uppercase text-[#1f6a52] dark:text-emerald-400">
              {todayFormatted}
            </span>
          </header> : null}

          {activeMenu === "overview" && canViewDashboard ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setActiveMenu("orders")}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164e3c] transition-colors"
                >
                  <Plus size={16} />
                  Quản lý Đơn Hàng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveMenu("settings");
                    setSettingsTab("pancake");
                  }}
                  className="hidden"
                >
                  Đồng bộ Pancake
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <article className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-[#7a8f88]">Doanh thu ngày</p>
                  <p className="mt-2 text-3xl font-bold text-[#1f2f2a]">{formatMoney(dashboardStats.totalRevenue)}</p>
                </article>
                <article className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-[#7a8f88]">Đơn hàng mới</p>
                  <p className="mt-2 text-3xl font-bold text-[#1f2f2a]">{dashboardStats.todayOrders} đơn</p>
                </article>
                <article className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-[#7a8f88]">Khách mới</p>
                  <p className="mt-2 text-3xl font-bold text-[#1f2f2a]">{dashboardStats.totalUsers} khách</p>
                </article>
                <article className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-[#7a8f88]">Hài lòng</p>
                  <p className="mt-2 text-3xl font-bold text-[#1f2f2a]">4.9/5</p>
                </article>
              </div>

              <div className="grid gap-4 xl:grid-cols-[1fr_290px]">
                <article className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-[#1f2f2a]">Tăng trưởng doanh thu</h3>
                    <span className="rounded-md bg-[#f4f7f6] px-3 py-1 text-xs font-semibold text-[#57726a]">Tuần này</span>
                  </div>
                  <div className="flex h-64 items-end justify-between gap-3 rounded-lg bg-[#f7faf9] p-3 relative">
                    {(stats?.dailyRevenue || []).map((day, index) => {
                      const maxVal = Math.max(...(stats?.dailyRevenue || []).map((d) => d.revenue), 0);
                      const heightPercent = maxVal > 0 ? (day.revenue / maxVal) * 85 : 0;
                      return (
                        <div key={index} className="flex w-full flex-col items-center gap-2 group relative">
                          <div className="absolute bottom-[200px] hidden group-hover:block bg-[#1f6a52] text-white text-[10px] rounded px-2 py-1 z-10 whitespace-nowrap shadow-md transition-all">
                            {formatMoney(day.revenue)}
                          </div>
                          <div
                            className={`w-full rounded-md transition-all duration-300 ${
                              index === 6 ? "bg-[#1f6a52]" : "bg-[#dfe9e5] hover:bg-[#c2d7cf]"
                            }`}
                            style={{ height: `${Math.max(8, heightPercent)}%` }}
                          />
                          <span className="text-[10px] font-semibold uppercase text-[#7a8f88]">{day.dayLabel}</span>
                        </div>
                      );
                    })}
                  </div>
                </article>
                <div className="space-y-4">
                  <article className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
                    <h3 className="mb-3 text-lg font-bold text-[#1f2f2a]">Thông báo</h3>
                    <div className="space-y-2">
                      {stats && stats.totalLowStockProductsCount > 0 ? (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600">
                          Tồn kho thấp cho {stats.totalLowStockProductsCount} mặt hàng.
                        </div>
                      ) : (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600">
                          Tồn kho thấp cho nhóm serum chống nắng.
                        </div>
                      )}
                      <div className="rounded-lg border border-[#d2ece2] bg-[#effaf5] p-3 text-xs text-[#2a6a51]">
                        Kế hoạch marketing chủ nhật đã được duyệt.
                      </div>
                      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-600">
                        Bản cập nhật 2.4.0 đã sẵn sàng.
                      </div>
                    </div>
                  </article>
                  <article className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
                    <h3 className="mb-3 text-lg font-bold text-[#1f2f2a]">Kiểm soát kho</h3>
                    <div className="space-y-2">
                      {inventoryItems.map((item) => (
                        <div key={item.id} className="flex items-center justify-between rounded-lg bg-[#f7faf9] px-3 py-2 text-xs">
                          <span className="line-clamp-1 text-[#27413a]">{item.name}</span>
                          <span className={`font-bold ${Number(item.stock) <= 10 ? "text-red-500" : "text-[#1f6a52]"}`}>
                            {item.stock}
                          </span>
                        </div>
                      ))}
                    </div>
                  </article>
                </div>
              </div>

              <article className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#1f2f2a]">Đơn hàng mỹ phẩm mới</h3>
                  <button
                    type="button"
                    onClick={() => setActiveMenu("orders")}
                    className="text-sm font-semibold text-[#1f6a52] hover:underline"
                  >
                    Xem toàn bộ danh sách
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] text-left text-xs uppercase text-[#7a8f88]">
                        <th className="py-2">Mã đơn</th>
                        <th className="py-2">Khách hàng</th>
                        <th className="py-2">Sản phẩm</th>
                        <th className="py-2">Tổng thanh toán</th>
                        <th className="py-2">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-[#7a8f88]">
                            Chưa có đơn hàng nào
                          </td>
                        </tr>
                      ) : (
                        recentOrders.map((order) => (
                          <tr key={order.code} className="border-b border-[#edf2f7] last:border-0">
                            <td className="py-2 font-semibold text-[#27413a]">{order.code}</td>
                            <td className="py-2 text-[#27413a]">{order.customer}</td>
                            <td className="py-2 text-[#527068] max-w-xs truncate" title={order.product}>
                              {order.product}
                            </td>
                            <td className="py-2 font-semibold text-[#1f2f2a]">{formatMoney(order.amount)}</td>
                            <td className="py-2">
                              <span
                                className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                                  order.status === "Đã giao"
                                    ? "bg-emerald-100 text-emerald-700"
                                    : order.status === "Đang xử lý" || order.status === "Chờ giao"
                                      ? "bg-blue-100 text-blue-700"
                                      : order.status === "Đã hủy"
                                        ? "bg-rose-100 text-rose-700"
                                        : "bg-amber-100 text-amber-700"
                                }`}
                              >
                                {order.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </article>
            </div>
          ) : null}

          {activeMenu === "products" && canManageProducts ? (
            <ProductManagementPanel />
          ) : null}


          {activeMenu === "categories" && canManageCategories ? <CategoryManagementPanel /> : null}

          {activeMenu === "orders" && canViewOrders ? <OrderManagementPanel canManage={canManageOrders} /> : null}

          {activeMenu === "users" && canViewCustomers ? (
            <UserManagementPanel
              canManage={canManageCustomers}
              canDelete={canDeleteCustomers}
              canReviewWholesale={canReviewWholesale}
            />
          ) : null}

          {activeMenu === "staff" && canManageStaff ? <StaffManagementPanel /> : null}

          {activeMenu === "shipping" && canManageSettings ? (
            <SystemSettingManager activeTab="shipping" />
          ) : null}

          {activeMenu === "wholesale_verification" && canReviewWholesale ? (
            <WholesaleVerificationPanel />
          ) : null}

          {activeMenu === "security" && canViewSecurity ? (
            <SecurityCenterPanel />
          ) : null}

          {activeMenu === "settings" && (canManageSettings || canManageBanners || canManageIntegrations) ? (
            <div className="space-y-4">
              {!shouldHideTopHeader && (
                <div className="flex flex-wrap border-b border-slate-200 bg-white rounded-t-2xl px-4 pt-2 gap-1">
                  {canManageSettings ? <button
                    type="button"
                    onClick={() => setSettingsTab("theme")}
                    className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                      settingsTab === "theme"
                        ? "border-[#1f6a52] text-[#1f6a52]"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Giao diện & Favicon
                  </button> : null}
                  {canManageBanners ? <button
                    type="button"
                    onClick={() => setSettingsTab("banners")}
                    className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                      settingsTab === "banners"
                        ? "border-[#1f6a52] text-[#1f6a52]"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Quản lý Banner
                  </button> : null}
                  {canManageSettings ? <button
                    type="button"
                    onClick={() => setSettingsTab("about")}
                    className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                      settingsTab === "about"
                        ? "border-[#1f6a52] text-[#1f6a52]"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Trang Giới thiệu
                  </button> : null}
                  {canManageSettings ? <button
                    type="button"
                    onClick={() => setSettingsTab("footer")}
                    className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                      settingsTab === "footer"
                        ? "border-[#1f6a52] text-[#1f6a52]"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Cấu hình Footer
                  </button> : null}
                  {canManageIntegrations ? <button
                    type="button"
                    onClick={() => setSettingsTab("reviews")}
                    className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                      settingsTab === "reviews"
                        ? "border-[#1f6a52] text-[#1f6a52]"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Đánh giá khách hàng
                  </button> : null}
                  {canManageSettings ? <button
                    type="button"
                    onClick={() => setSettingsTab("notifications")}
                    className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                      settingsTab === "notifications"
                        ? "border-[#1f6a52] text-[#1f6a52]"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Cài đặt chung & Popup
                  </button> : null}
                  {canManageSettings ? <button
                    type="button"
                    onClick={() => setSettingsTab("email")}
                    className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                      settingsTab === "email"
                        ? "border-[#1f6a52] text-[#1f6a52]"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    SMTP & Email
                  </button> : null}
                </div>
              )}
              <div>
                {settingsTab === "banners" && canManageBanners ? (
                  <BannerManager />
                ) : settingsTab === "pancake" && canManageIntegrations ? (
                  <PancakeSyncPanel />
                ) : settingsTab === "zalo" && canManageIntegrations ? (
                  <SystemSettingManager activeTab={settingsTab} />
                ) : (
                  <SystemSettingManager activeTab={settingsTab} />
                )}
              </div>
            </div>
          ) : null}

          {activeMenu === "faqs" && (canManageFaqs || canManageChatbot) ? (
            <FaqManagement canManageFaqs={canManageFaqs} canManageChatbot={canManageChatbot} />
          ) : null}

          {activeMenu === "brands" && canManageBrands ? (
            <BrandManagement />
          ) : null}

          {activeMenu === "promotions" && canManagePromotions ? (
            <PromotionManagement />
          ) : null}
        </section>
      </div>
    </div>
  );
}
