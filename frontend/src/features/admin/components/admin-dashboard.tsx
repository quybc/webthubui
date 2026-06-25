"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
} from "lucide-react";
import UserManagementPanel from "./user-management-panel";
import ProductManagementPanel from "./product-management-panel";
import OrderManagementPanel from "./order-management-panel";
import BannerManager from "./banner-manager";
import SystemSettingManager from "./system-setting-manager";
import FaqManagement from "./faq-management";
import BrandManagement from "./brand-management";
import PromotionManagement from "../../promotion/components/promotion-management";
import { clearAuthSession } from "@/lib/auth";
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
    "overview" | "categories" | "products" | "orders" | "users" | "settings" | "faqs" | "brands" | "promotions"
  >(
    "overview",
  );
  const [settingsTab, setSettingsTab] = useState<"banners" | "notifications" | "reviews" | "theme" | "footer">("banners");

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



  return (
    <div className={`admin-theme-container ${isDarkMode ? "dark" : ""} rounded-2xl border border-[#dbe7e4] bg-[#f4f7f6] p-3 shadow-sm`}>
      <div className="grid gap-4 xl:grid-cols-[220px_1fr]">
        <aside className="flex min-h-[680px] flex-col justify-between rounded-2xl border border-[#dbe7e4] bg-white p-3">
          <div>
            <div className="mb-4 rounded-xl bg-[#edf4f2] px-3 py-2">
              <p className="text-sm font-bold text-[#1f3f38]">Thu Bùi</p>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4f8a7e]">
                Medical Beauty
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setActiveMenu("overview")}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "overview" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <LayoutDashboard size={16} />
                Tổng quan
              </button>
              <button
                type="button"
                onClick={() => setActiveMenu("categories")}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "categories" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <Tags size={16} />
                Quản lý danh mục
              </button>
              <button
                type="button"
                onClick={() => setActiveMenu("products")}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "products" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <Package size={16} />
                Quản lý sản phẩm
              </button>
              <button
                type="button"
                onClick={() => setActiveMenu("orders")}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "orders" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <ShoppingBag size={16} />
                Quản lý đơn
              </button>
              <button
                type="button"
                onClick={() => setActiveMenu("users")}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "users" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Users size={16} />
                  Quản lý người dùng
                </div>
                {userStats && userStats.pendingWholesaleApplications > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white animate-pulse">
                    {userStats.pendingWholesaleApplications}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveMenu("brands")}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "brands" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <Package size={16} />
                Quản lý Thương hiệu
              </button>
              <button
                type="button"
                onClick={() => setActiveMenu("faqs")}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "faqs" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <Settings size={16} />
                Quản lý Chatbot
              </button>
              <button
                type="button"
                onClick={() => setActiveMenu("promotions")}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "promotions" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <Tags size={16} />
                Quản lý Khuyến mãi
              </button>
              <button
                type="button"
                onClick={() => setActiveMenu("settings")}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeMenu === "settings" ? "bg-[#1f6a52] text-white" : "text-[#2b3f39] hover:bg-[#eef4f2]"
                }`}
              >
                <Settings size={16} />
                Cài đặt
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              clearAuthSession();
              router.replace("/login");
            }}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-[#dbe7e4] px-3 py-2 text-sm font-semibold text-[#a83f52] hover:bg-[#fff1f4]"
          >
            <LogOut size={16} />
            Đăng xuất
          </button>
        </aside>

        <section className="space-y-4">
          <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#dbe7e4] bg-white p-3">
            <div className="min-w-64 flex-1 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-sm text-neutral-500">
              Tìm kiếm khách hàng, đơn hàng...
            </div>
            <button type="button" className="rounded-lg bg-[#f8fafc] p-2 text-[#2b3f39]">
              <Bell size={16} />
            </button>
            <button
              type="button"
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="rounded-lg bg-[#f8fafc] p-2 text-[#2b3f39] hover:bg-slate-100 transition-colors"
              title={isDarkMode ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
            >
              {isDarkMode ? <Sun size={16} /> : <MoonStar size={16} />}
            </button>
            <span className="rounded-lg bg-[#edf4f2] px-3 py-2 text-xs font-semibold uppercase text-[#1f6a52]">
              {todayFormatted}
            </span>
          </header>

          {activeMenu === "overview" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-3xl font-bold text-[#1e2f2a]">Tổng Quan Quản Trị</h2>
                  <p className="text-sm text-[#4b635c]">Xin chào, hệ thống đang hoạt động ổn định với hiệu suất tốt.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMenu("orders")}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164e3c] transition-colors"
                >
                  <Plus size={16} />
                  Quản lý Đơn Hàng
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

          {activeMenu === "products" ? (
            <ProductManagementPanel />
          ) : null}

          {activeMenu === "categories" ? <CategoryManagementPanel /> : null}

          {activeMenu === "orders" ? <OrderManagementPanel /> : null}

          {activeMenu === "users" ? <UserManagementPanel /> : null}

          {activeMenu === "settings" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap border-b border-slate-200 bg-white rounded-t-2xl px-4 pt-2 gap-1">
                <button
                  type="button"
                  onClick={() => setSettingsTab("banners")}
                  className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                    settingsTab === "banners"
                      ? "border-[#1f6a52] text-[#1f6a52]"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Quản lý Banner
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab("notifications")}
                  className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                    settingsTab === "notifications"
                      ? "border-[#1f6a52] text-[#1f6a52]"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Popup & Khuyến mãi
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab("reviews")}
                  className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                    settingsTab === "reviews"
                      ? "border-[#1f6a52] text-[#1f6a52]"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Đánh giá khách hàng
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab("theme")}
                  className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                    settingsTab === "theme"
                      ? "border-[#1f6a52] text-[#1f6a52]"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Giao diện & Favicon
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab("footer")}
                  className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-all ${
                    settingsTab === "footer"
                      ? "border-[#1f6a52] text-[#1f6a52]"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Cấu hình Footer
                </button>
              </div>
              <div>
                {settingsTab === "banners" ? (
                  <BannerManager />
                ) : (
                  <SystemSettingManager activeTab={settingsTab} />
                )}
              </div>
            </div>
          ) : null}

          {activeMenu === "faqs" ? (
            <FaqManagement />
          ) : null}

          {activeMenu === "brands" ? (
            <BrandManagement />
          ) : null}

          {activeMenu === "promotions" ? (
            <PromotionManagement />
          ) : null}
        </section>
      </div>
    </div>
  );
}
