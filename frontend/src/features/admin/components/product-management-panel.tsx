"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  listAdminProducts,
  getAdminProductStats,
  createAdminProduct,
  updateAdminProduct,
  deleteAdminProduct,
  listAdminCategories,
  listAdminBrands,
  createAdminCategory,
  createAdminBrand,
  generateProductSeoAi,
} from "../api/admin.api";
import type { AdminProduct, AdminCategory, AdminBrand } from "../types/admin.types";
import ProductVariantEditor, {
  buildCartesianRows,
  type ComboTierItem,
  type VariantGroupItem,
  type VariantMatrixRow,
} from "./product-variant-editor";
import {
  Package,
  PackageCheck,
  PackageX,
  AlertTriangle,
  Zap,
  EyeOff,
  Search,
  Filter,
  Download,
  Plus,
  Trash2,
  Lock,
  Unlock,
  Building,
  FolderOpen,
  Calendar,
  Clock,
  DollarSign,
  Tag,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Check,
  Image as ImageIcon,
  Layers,
  Sparkles,
  RefreshCw,
  Loader2,
} from "lucide-react";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];
const MAX_PRODUCT_IMAGES = 5;

const formatMoney = (value: number) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);
};

const formatThousands = (value: unknown) => {
  const num = Number(value || 0);
  return Number.isFinite(num) && num > 0 ? Math.round(num).toLocaleString("vi-VN") : "";
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

// Schema validation for Product form
const productSchema = z.object({
  name: z.string().min(2, "Tên sản phẩm tối thiểu 2 ký tự"),
  sku: z.string().min(1, "Mã SKU là bắt buộc"),
  variants: z.string().optional(),
  description: z.string().optional(),
  content: z.string().optional(),
  original_price: z.coerce.number().min(0, "Giá gốc phải >= 0"),
  price_retail: z.coerce.number().min(0, "Giá bán lẻ phải >= 0"),
  price_wholesale: z.coerce.number().min(0, "Giá bán sỉ phải >= 0"),
  stock: z.coerce.number().int().min(0, "Tồn kho phải >= 0"),
  category_id: z.coerce.number().int().gt(0, "Vui lòng chọn danh mục"),
  brand_id: z.coerce.number().int().optional(),
  brand: z.string().optional(),
  isFlashSale: z.boolean().optional(),
  applyForRetail: z.boolean().optional(),
  applyForWholesale: z.boolean().optional(),
  discountPercent: z.coerce.number().int().min(0).max(100).optional(),
});

type ProductFormInput = z.input<typeof productSchema>;
type ProductFormValues = z.output<typeof productSchema>;

interface CategoryNode {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  level: number;
  children: CategoryNode[];
}

export default function ProductManagementPanel({
  searchQuery = "",
}: {
  searchQuery?: string;
} = {}) {
  const qc = useQueryClient();
  const [showQuickBrand, setShowQuickBrand] = useState(false);
  const [aiSeoMode, setAiSeoMode] = useState<"name" | "description" | "both" | null>(null);
  const [aiSeoError, setAiSeoError] = useState("");
  const [quickBrandName, setQuickBrandName] = useState("");
  const [quickBrandError, setQuickBrandError] = useState("");
  const [showQuickCategory, setShowQuickCategory] = useState(false);
  const [quickCategoryName, setQuickCategoryName] = useState("");
  const [quickCategoryError, setQuickCategoryError] = useState("");

  const quickCreateBrandMutation = useMutation({
    mutationFn: async (name: string) => {
      const fd = new FormData();
      fd.append("name", name.trim());
      return createAdminBrand(fd);
    },
    onSuccess: async (created) => {
      await qc.invalidateQueries({ queryKey: ["admin-brands-list"] });
      productForm.setValue("brand_id", created.id, { shouldDirty: true, shouldValidate: true });
      productForm.setValue("brand", created.name, { shouldDirty: true });
      setQuickBrandName("");
      setQuickBrandError("");
      setShowQuickBrand(false);
    },
    onError: (err: Error) => {
      setQuickBrandError(err.message || "Không tạo được thương hiệu.");
    },
  });

  const quickCreateCategoryMutation = useMutation({
    mutationFn: async (name: string) => createAdminCategory({ name: name.trim() }),
    onSuccess: async (created) => {
      await qc.invalidateQueries({ queryKey: ["admin-categories-list"] });
      productForm.setValue("category_id", created.id, { shouldDirty: true, shouldValidate: true });
      setQuickCategoryName("");
      setQuickCategoryError("");
      setShowQuickCategory(false);
    },
    onError: (err: Error) => {
      setQuickCategoryError(err.message || "Không tạo được danh mục.");
    },
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter and pagination states
  const [search, setSearch] = useState(searchQuery);
  useEffect(() => {
    setSearch(searchQuery);
    setPage(1);
  }, [searchQuery]);
  const [activeTab, setActiveTab] = useState<"all" | "active" | "outOfStock" | "lowStock" | "flashSale" | "hidden">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [detailProductId, setDetailProductId] = useState<number | null>(null);
  const [bulkEditModal, setBulkEditModal] = useState<{
    mode: "stock" | "price" | "flashSale" | null;
    stockMode: "add" | "set";
    value: string;
    flashSaleEnabled: boolean;
    isSubmitting: boolean;
    error: string;
  }>({
    mode: null,
    stockMode: "add",
    value: "",
    flashSaleEnabled: true,
    isSubmitting: false,
    error: "",
  });

  // Advanced filters state
  const [showFilters, setShowFilters] = useState(false);
  const [minPrice, setMinPrice] = useState<number | "">("");
  const [maxPrice, setMaxPrice] = useState<number | "">("");
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  const [selectedBrand, setSelectedBrand] = useState<number | "">("");

  // Slide-over Form states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [productImages, setProductImages] = useState<File[]>([]);
  const [productPreview, setProductPreview] = useState<string[]>([]);
  const [selectedCoverIndex, setSelectedCoverIndex] = useState(0);
  const [imageError, setImageError] = useState("");

  // Bulk action selection state
  const [selectedProductIds, setSelectedProductIds] = useState<Set<number>>(new Set());

  // Variant manager local state
  const [variantList, setVariantList] = useState<VariantGroupItem[]>([]);
  const [variantMatrixRows, setVariantMatrixRows] = useState<VariantMatrixRow[]>([]);
  const [comboRules, setComboRules] = useState<ComboTierItem[]>([]);

  // Deletion Modal state
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    id: number | null;
    name: string;
    isBulk: boolean;
  }>({
    isOpen: false,
    id: null,
    name: "",
    isBulk: false,
  });



  // Tab mapping to API query params
  const queryParams = useMemo(() => {
    const is_active: "all" | "active" | "inactive" = activeTab === "active" ? "active" : activeTab === "hidden" ? "inactive" : "all";
    const is_flash_sale = activeTab === "flashSale" ? "1" : "all";
    const category_ids = selectedCategoryIds.length > 0 ? selectedCategoryIds.join(",") : undefined;

    return {
      page,
      limit: pageSize,
      search,
      is_active,
      is_flash_sale,
      category_ids,
    };
  }, [page, pageSize, search, activeTab, selectedCategoryIds]);

  // Main Products Query
  const productsQuery = useQuery({
    queryKey: ["admin-products-crm", queryParams],
    queryFn: () => listAdminProducts(queryParams),
  });

  // KPI Stats Query
  const statsQuery = useQuery({
    queryKey: ["admin-product-stats"],
    queryFn: () => getAdminProductStats(),
  });

  // Categories & Brands for dropdown selectors
  const categoriesQuery = useQuery({
    queryKey: ["admin-categories-list"],
    queryFn: () => listAdminCategories({ page: 1, limit: 200, search: "", is_active: "active" }),
  });

  const brandsQuery = useQuery({
    queryKey: ["admin-brands-list"],
    queryFn: () => listAdminBrands(),
  });

  // Create & Update Product Mutations
  const productMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      const fd = new FormData();
      Object.entries(values).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (key === "brand_id" && Number(value) <= 0) return;
          fd.append(key, String(value));
        }
      });

      // Wholesale input is hidden in the form; keep it valid within [original_price, price_retail]
      const validWholesale =
        editingProduct &&
        values.price_wholesale >= values.original_price &&
        values.price_wholesale <= values.price_retail
          ? values.price_wholesale
          : values.price_retail;
      fd.set("price_wholesale", String(validWholesale));

      const resolveVariantImageRef = (previewUrl?: string | null) => {
        if (!previewUrl) return null;
        if (previewUrl.startsWith("blob:")) {
          const idx = productPreview.indexOf(previewUrl);
          if (idx < 0) return null;
          const uploadIdx = idx - (productPreview.length - productImages.length);
          return uploadIdx >= 0 ? uploadIdx : idx;
        }
        return previewUrl;
      };

      // Append variants JSON string + structured ProductVariant matrix if configured
      if (variantList.length > 0) {
        const serializedGroups = variantList.map((g, gIdx) => {
          if (gIdx !== 0 || !g.images) return g;
          const resolvedImages: Record<string, string | number> = {};
          for (const [opt, url] of Object.entries(g.images)) {
            const ref = resolveVariantImageRef(url);
            if (ref !== null && ref !== "") resolvedImages[opt] = ref;
          }
          return { ...g, images: resolvedImages };
        });
        fd.append("variants", JSON.stringify(serializedGroups));
        const serializedRows = variantMatrixRows.map((row) => {
          const ref = resolveVariantImageRef(row.image_url);
          return {
            ...(row.id ? { id: row.id } : {}),
            option_values: row.option_values,
            retail_price: Number(row.retail_price || 0),
            stock: Math.max(0, Math.floor(Number(row.stock || 0))),
            sku: row.sku || "",
            is_active: row.is_active !== false,
            ...(typeof ref === "number" ? { image_index: ref } : ref ? { image_url: ref } : {}),
          };
        });
        fd.append("product_variants", JSON.stringify(serializedRows));
      } else {
        fd.append("variants", "");
        fd.append("product_variants", "[]");
      }
      fd.append("combo_rules", JSON.stringify(comboRules));

      // Append files and cover index
      fd.append("cover_image_index", String(selectedCoverIndex));
      for (const file of productImages.slice(0, MAX_PRODUCT_IMAGES)) {
        fd.append("images", file);
      }

      if (editingProduct) {
        // If updating and we selected an existing cover image URL
        if (productPreview[selectedCoverIndex] && !productPreview[selectedCoverIndex].startsWith("blob:")) {
          fd.append("cover_image", productPreview[selectedCoverIndex]);
        }
        return updateAdminProduct(editingProduct.id, fd);
      } else {
        return createAdminProduct(fd);
      }
    },
    onSuccess: async () => {
      closeForm();
      await qc.invalidateQueries({ queryKey: ["admin-products-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-product-stats"] });
    },
  });

  // Toggle status (Publish / Hide) Mutation
  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) => {
      const fd = new FormData();
      fd.append("is_active", String(is_active));
      return updateAdminProduct(id, fd);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-products-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-product-stats"] });
      await qc.invalidateQueries({ queryKey: ["admin-user-detail"] });
    },
  });

  // Delete product mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAdminProduct(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-products-crm"] });
      await qc.invalidateQueries({ queryKey: ["admin-product-stats"] });
    },
  });

  const executeDelete = async () => {
    if (deleteModal.isBulk) {
      const ids = Array.from(selectedProductIds);
      try {
        await Promise.all(ids.map((id) => deleteMutation.mutateAsync(id)));
        setSelectedProductIds(new Set());
        setDeleteModal({ isOpen: false, id: null, name: "", isBulk: false });
        alert("Xóa hàng loạt sản phẩm thành công!");
      } catch (err: any) {
        alert("Lỗi khi xóa hàng loạt: " + (err.response?.data?.message || err.message));
      }
    } else if (deleteModal.id !== null) {
      try {
        await deleteMutation.mutateAsync(deleteModal.id);
        if (detailProductId === deleteModal.id) {
          setDetailProductId(null);
        }
        setDeleteModal({ isOpen: false, id: null, name: "", isBulk: false });
        alert("Xóa sản phẩm thành công!");
      } catch (err: any) {
        alert("Lỗi khi xóa sản phẩm: " + (err.response?.data?.message || err.message));
      }
    }
  };

  const rawProducts = productsQuery.data?.items || [];
  const pagination = productsQuery.data?.pagination;
  const stats = statsQuery.data;
  const categories = categoriesQuery.data?.items || [];
  const brands = brandsQuery.data || [];

  const aiSeoMutation = useMutation({
    mutationFn: async (mode: "name" | "description" | "both") => {
      const name = String(productForm.getValues("name") || "").trim();
      if (!name) throw new Error("Vui lòng nhập tên sản phẩm trước khi bấm AI.");
      const catId = Number(productForm.getValues("category_id") || 0);
      const brandId = Number(productForm.getValues("brand_id") || 0);
      const catName = categories.find((c) => c.id === catId)?.name || "";
      const brandName = brands.find((b) => b.id === brandId)?.name || "";
      setAiSeoMode(mode);
      setAiSeoError("");
      return generateProductSeoAi({ name, category: catName, brand: brandName, mode });
    },
    onSuccess: (data) => {
      if (data?.name) {
        productForm.setValue("name", data.name, { shouldDirty: true, shouldValidate: true });
      }
      if (data?.description) {
        productForm.setValue("content", data.description, { shouldDirty: true });
        productForm.setValue("description", data.description.slice(0, 160), { shouldDirty: true });
      }
      setAiSeoMode(null);
      setAiSeoError("");
    },
    onError: (err: unknown) => {
      setAiSeoMode(null);
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setAiSeoError(apiMsg || (err instanceof Error ? err.message : "Không thể tạo nội dung AI lúc này."));
    },
  });

  // Click outside listener for category dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target as Node)) {
        setIsCategoryDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Hierarchical Category tree builder
  const categoryTree = useMemo(() => {
    const map = new Map<number, CategoryNode>();
    const roots: CategoryNode[] = [];

    // Create custom node structure
    categories.forEach((cat) => {
      map.set(cat.id, {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        parent_id: cat.parent_id,
        level: cat.level,
        children: [],
      });
    });

    // Build the tree
    categories.forEach((cat) => {
      const node = map.get(cat.id);
      if (!node) return;
      if (cat.parent_id) {
        const parentNode = map.get(cat.parent_id);
        if (parentNode) {
          parentNode.children.push(node);
        } else {
          roots.push(node);
        }
      } else {
        roots.push(node);
      }
    });

    return roots;
  }, [categories]);

  // Group leaf categories by parent path for optgroup display
  const groupedCategories = useMemo(() => {
    const groups: { [parentPath: string]: AdminCategory[] } = {};
    
    // Find all leaf categories (categories that are not parents of any other active category)
    const leafCategories = categories.filter(
      (c) => !categories.some((other) => other.parent_id === c.id)
    );

    leafCategories.forEach((leaf) => {
      // Build parent path
      const pathParts: string[] = [];
      let currentParentId = leaf.parent_id;
      
      while (currentParentId) {
        const parent = categories.find((c) => c.id === currentParentId);
        if (parent) {
          pathParts.unshift(parent.name.trim());
          currentParentId = parent.parent_id;
        } else {
          break;
        }
      }
      
      const pathKey = pathParts.join(" > ") || "Danh mục chính";
      if (!groups[pathKey]) {
        groups[pathKey] = [];
      }
      groups[pathKey].push({
        ...leaf,
        name: leaf.name.trim()
      });
    });

    const sortedGroups: typeof groups = {};
    const keys = Object.keys(groups).sort((a, b) => {
      if (a === "Danh mục chính") return -1;
      if (b === "Danh mục chính") return 1;
      return a.localeCompare(b, "vi");
    });
    
    keys.forEach((key) => {
      sortedGroups[key] = groups[key].sort((a, b) => a.name.localeCompare(b.name, "vi"));
    });

    return sortedGroups;
  }, [categories]);

  // Select All handler
  const handleSelectAllCategories = () => {
    setSelectedCategoryIds([]);
  };

  // Recursive sub-category toggler
  const handleToggleCategory = (catId: number) => {
    const nextSelected = new Set(selectedCategoryIds);

    const getDescendants = (parentId: number): number[] => {
      const descendants: number[] = [];
      const children = categories.filter((c) => c.parent_id === parentId);
      children.forEach((c) => {
        descendants.push(c.id);
        descendants.push(...getDescendants(c.id));
      });
      return descendants;
    };

    const descendants = getDescendants(catId);
    const allRelatedIds = [catId, ...descendants];

    const isCurrentlySelected = nextSelected.has(catId);

    if (isCurrentlySelected) {
      allRelatedIds.forEach((id) => nextSelected.delete(id));
    } else {
      allRelatedIds.forEach((id) => nextSelected.add(id));
    }

    setSelectedCategoryIds(Array.from(nextSelected));
  };

  // Recursive category rendering component
  const renderCategoryRow = (node: CategoryNode) => {
    const isChecked = selectedCategoryIds.includes(node.id);
    const hasChildren = node.children.length > 0;

    return (
      <div key={node.id} className="space-y-1">
        <label
          className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer hover:bg-slate-50 rounded px-1.5 py-0.5"
          style={{ paddingLeft: `${node.level * 16 + 6}px` }}
        >
          <input
            type="checkbox"
            checked={isChecked}
            onChange={() => handleToggleCategory(node.id)}
            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
          />
          <span className={node.parent_id === null ? "font-bold text-slate-800" : "text-slate-600"}>
            {node.name}
          </span>
        </label>
        {hasChildren && (
          <div className="space-y-1">
            {node.children.map((child) => renderCategoryRow(child))}
          </div>
        )}
      </div>
    );
  };

  // Client-side filtering for KPI stock and advanced filters
  const filteredProducts = useMemo(() => {
    return rawProducts.filter((product) => {
      // Out of Stock Tab Filter
      if (activeTab === "outOfStock" && product.stock > 0) return false;
      // Low Stock Tab Filter (stock <= 10)
      if (activeTab === "lowStock" && (product.stock === 0 || product.stock > 10)) return false;

      // Advanced Filters
      if (minPrice !== "" && product.price < minPrice) return false;
      if (maxPrice !== "" && product.price > maxPrice) return false;
      if (selectedBrand && product.brand_id !== Number(selectedBrand)) return false;

      return true;
    });
  }, [rawProducts, activeTab, minPrice, maxPrice, selectedBrand]);

  // Selected Product Detail Object
  const selectedProduct = useMemo(() => {
    if (!detailProductId) return null;
    return rawProducts.find((item) => item.id === detailProductId) || null;
  }, [detailProductId, rawProducts]);

  // React Hook Form initialization
  const productForm = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      sku: "",
      description: "",
      content: "",
      original_price: 0,
      price_retail: 0,
      price_wholesale: 0,
      stock: 10,
      category_id: 0,
      brand_id: 0,
      brand: "",
      isFlashSale: false,
      applyForRetail: true,
      applyForWholesale: true,
      discountPercent: 0,
    },
  });

  // Watch Form states for pricing previews
  const watchFlashSale = productForm.watch("isFlashSale");
  const watchOriginalPrice = productForm.watch("original_price") || 0;
  const watchRetailPrice = productForm.watch("price_retail") || 0;
  const watchWholesalePrice = productForm.watch("price_wholesale") || 0;
  const watchDiscountPercent = productForm.watch("discountPercent") || 0;
  const watchApplyRetail = productForm.watch("applyForRetail");
  const watchApplyWholesale = productForm.watch("applyForWholesale");
  const watchSku = productForm.watch("sku") || "SP";

  const previewRetailAfterDiscount = useMemo<number>(() => {
    const price = Number(watchRetailPrice || 0);
    const discount = Number(watchDiscountPercent || 0);
    if (!watchFlashSale || !watchApplyRetail) return price;
    return Math.max(0, price * (1 - discount / 100));
  }, [watchFlashSale, watchApplyRetail, watchRetailPrice, watchDiscountPercent]);

  const previewWholesaleAfterDiscount = useMemo<number>(() => {
    const price = Number(watchWholesalePrice || 0);
    const discount = Number(watchDiscountPercent || 0);
    if (!watchFlashSale || !watchApplyWholesale) return price;
    return Math.max(0, price * (1 - discount / 100));
  }, [watchFlashSale, watchApplyWholesale, watchWholesalePrice, watchDiscountPercent]);

  // Form Handlers
  const openCreateForm = () => {
    setEditingProduct(null);
    setProductImages([]);
    setProductPreview([]);
    setSelectedCoverIndex(0);
    setVariantList([]);
    setVariantMatrixRows([]);
    setComboRules([]);
    setImageError("");
    productForm.reset({
      name: "",
      sku: "SP-" + Math.floor(10000 + Math.random() * 90000),
      description: "",
      content: "",
      original_price: 0,
      price_retail: 0,
      price_wholesale: 0,
      stock: 10,
      category_id: 0,
      brand_id: 0,
      brand: "",
      isFlashSale: false,
      applyForRetail: true,
      applyForWholesale: true,
      discountPercent: 0,
    });
    setIsFormOpen(true);
  };

  const openEditForm = (product: AdminProduct) => {
    setEditingProduct(product);
    setProductImages([]);
    setProductPreview(product.images || []);
    setSelectedCoverIndex(0);
    setImageError("");

    // Load variants if present in database
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
    const resolveFullImg = (val?: string | null) => {
      const clean = String(val || "").trim();
      if (!clean) return "";
      if (/^https?:\/\//i.test(clean) || clean.startsWith("blob:")) return clean;
      return `${apiBase}${clean.startsWith("/") ? "" : "/"}${clean}`;
    };

    let loadedGroups: VariantGroupItem[] = [];
    if (product.variants) {
      try {
        const parsedGroups = JSON.parse(product.variants) as VariantGroupItem[];
        loadedGroups = Array.isArray(parsedGroups)
          ? parsedGroups.map((g) => ({
              ...g,
              images: g.images
                ? Object.fromEntries(
                    Object.entries(g.images).map(([k, v]) => [k, resolveFullImg(String(v))]),
                  )
                : undefined,
            }))
          : [];
        setVariantList(loadedGroups);
      } catch {
        setVariantList([]);
      }
    } else {
      setVariantList([]);
    }

    if (Array.isArray(product.product_variants) && product.product_variants.length > 0) {
      setVariantMatrixRows(
        product.product_variants.map((pv) => ({
          id: pv.id,
          option_values: Array.isArray(pv.option_values) ? pv.option_values : [],
          retail_price: Number(pv.retail_price || 0),
          stock: Number(pv.stock || 0),
          sku: pv.sku || "",
          image_url: pv.image_url ? resolveFullImg(pv.image_url) : null,
          is_active: pv.is_active !== false,
        })),
      );
    } else if (loadedGroups.length > 0) {
      setVariantMatrixRows(
        buildCartesianRows(
          loadedGroups,
          [],
          product.sku || `SP-${product.id}`,
          Number(product.price_retail ?? product.price ?? 0),
        ),
      );
    } else {
      setVariantMatrixRows([]);
    }

    if (Array.isArray(product.combo_rules)) {
      setComboRules(
        product.combo_rules.map((c) => ({
          min_qty: Number(c.min_qty || 2),
          discount_percent: Number(c.discount_percent || 10),
          label: String(c.label || `Combo ${c.min_qty} giảm ${c.discount_percent}%`),
        })),
      );
    } else {
      setComboRules([]);
    }

    productForm.reset({
      name: product.name,
      sku: product.sku || "SP-" + product.id,
      description: product.description || "",
      content: product.content || product.description || "",
      original_price: Number(product.original_price ?? product.price_retail ?? 0),
      price_retail: Number(product.price_retail ?? 0),
      price_wholesale: Number(product.price_wholesale ?? 0),
      stock: product.stock,
      category_id: product.category_id,
      brand_id: product.brand_id || 0,
      brand: product.brand || "",
      isFlashSale: Boolean(product.is_flash_sale),
      applyForRetail: Boolean(product.apply_for_retail),
      applyForWholesale: Boolean(product.apply_for_wholesale),
      discountPercent: product.flash_sale_percent || 0,
    });
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingProduct(null);
  };

  // Image Upload Handlers
  const handleFileChange = (files: FileList | null) => {
    if (!files) return;
    const allowedCount = MAX_PRODUCT_IMAGES - productPreview.length;
    if (allowedCount <= 0) {
      setImageError("Đã đạt giới hạn số lượng ảnh!");
      return;
    }
    const filesArray = Array.from(files).slice(0, allowedCount);
    setProductImages([...productImages, ...filesArray]);

    const newPreviews = filesArray.map((file) => URL.createObjectURL(file));
    setProductPreview([...productPreview, ...newPreviews]);
    setImageError("");
  };

  const removeImage = (index: number) => {
    const nextPreviews = [...productPreview];
    nextPreviews.splice(index, 1);
    setProductPreview(nextPreviews);

    // If it was a newly uploaded file
    const uploadIndex = index - (productPreview.length - productImages.length);
    if (uploadIndex >= 0) {
      const nextFiles = [...productImages];
      nextFiles.splice(uploadIndex, 1);
      setProductImages(nextFiles);
    }
    if (selectedCoverIndex >= nextPreviews.length) {
      setSelectedCoverIndex(0);
    }
  };

  // Sync total stock when variant matrix updates

  // Checkbox Selection Handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const pageIds = filteredProducts.map((p) => p.id);
      setSelectedProductIds(new Set([...selectedProductIds, ...pageIds]));
    } else {
      const pageIds = filteredProducts.map((p) => p.id);
      const nextSelected = new Set(selectedProductIds);
      pageIds.forEach((id) => nextSelected.delete(id));
      setSelectedProductIds(nextSelected);
    }
  };

  const handleSelectRow = (id: number, checked: boolean) => {
    const nextSelected = new Set(selectedProductIds);
    if (checked) {
      nextSelected.add(id);
    } else {
      nextSelected.delete(id);
    }
    setSelectedProductIds(nextSelected);
  };

  const isAllSelected = useMemo(() => {
    if (filteredProducts.length === 0) return false;
    return filteredProducts.every((p) => selectedProductIds.has(p.id));
  }, [filteredProducts, selectedProductIds]);

  const handleBulkAction = async (action: "hide" | "show" | "delete") => {
    if (selectedProductIds.size === 0) return;

    if (action === "delete") {
      setDeleteModal({
        isOpen: true,
        id: null,
        name: `${selectedProductIds.size} sản phẩm đã chọn`,
        isBulk: true,
      });
      return;
    }

    const ids = Array.from(selectedProductIds);
    const label = action === "hide" ? "Ẩn" : "Hiện";
    const confirmed = window.confirm(`Bạn có chắc muốn ${label} hàng loạt ${ids.length} sản phẩm?`);
    if (!confirmed) return;

    try {
      if (action === "hide" || action === "show") {
        const isPublish = action === "show";
        await Promise.all(
          ids.map((id) =>
            toggleStatusMutation.mutateAsync({ id, is_active: isPublish })
          )
        );
      }
      setSelectedProductIds(new Set());
      alert("Thao tác hàng loạt hoàn thành!");
    } catch (err: any) {
      alert("Lỗi khi xử lý hàng loạt: " + err.message);
    }
  };

  const openBulkEditModal = (mode: "stock" | "price" | "flashSale") => {
    setBulkEditModal({
      mode,
      stockMode: "add",
      value: mode === "flashSale" ? "10" : "",
      flashSaleEnabled: true,
      isSubmitting: false,
      error: "",
    });
  };

  const executeBulkEdit = async () => {
    const mode = bulkEditModal.mode;
    if (!mode || selectedProductIds.size === 0) return;

    const selectedProducts = filteredProducts.filter((p) => selectedProductIds.has(p.id));
    if (selectedProducts.length === 0) {
      setBulkEditModal((prev) => ({ ...prev, error: "Không tìm thấy sản phẩm đã chọn trên trang hiện tại." }));
      return;
    }

    const numVal = Number(bulkEditModal.value);
    if (mode === "stock") {
      if (bulkEditModal.value.trim() === "" || !Number.isFinite(numVal) || !Number.isInteger(numVal)) {
        setBulkEditModal((prev) => ({ ...prev, error: "Vui lòng nhập số nguyên hợp lệ." }));
        return;
      }
      if (bulkEditModal.stockMode === "set" && numVal < 0) {
        setBulkEditModal((prev) => ({ ...prev, error: "Tồn kho cố định không được âm." }));
        return;
      }
    } else if (mode === "price") {
      if (bulkEditModal.value.trim() === "" || !Number.isFinite(numVal) || numVal === 0) {
        setBulkEditModal((prev) => ({ ...prev, error: "Vui lòng nhập số tiền cần cộng hoặc trừ (khác 0)." }));
        return;
      }
    } else if (mode === "flashSale" && bulkEditModal.flashSaleEnabled) {
      if (!Number.isFinite(numVal) || numVal < 1 || numVal > 100) {
        setBulkEditModal((prev) => ({ ...prev, error: "Phần trăm Flash Sale phải từ 1 đến 100." }));
        return;
      }
    }

    setBulkEditModal((prev) => ({ ...prev, isSubmitting: true, error: "" }));
    try {
      await Promise.all(
        selectedProducts.map((product) => {
          const fd = new FormData();
          if (mode === "stock") {
            const currentStock = Number(product.stock || 0);
            const nextStock =
              bulkEditModal.stockMode === "add"
                ? Math.max(0, currentStock + numVal)
                : Math.max(0, numVal);
            fd.append("stock", String(nextStock));
          } else if (mode === "price") {
            const baseRetail = Number(product.price_retail ?? product.price ?? 0);
            const baseWholesale = Number(product.price_wholesale ?? baseRetail);
            fd.append("price_retail", String(Math.max(0, Math.round(baseRetail + numVal))));
            fd.append("price_wholesale", String(Math.max(0, Math.round(baseWholesale + numVal))));
          } else if (mode === "flashSale") {
            if (bulkEditModal.flashSaleEnabled) {
              fd.append("is_flash_sale", "true");
              fd.append("flash_sale_percent", String(Math.round(numVal)));
              fd.append("apply_for_retail", "true");
              fd.append("apply_for_wholesale", "true");
            } else {
              fd.append("is_flash_sale", "false");
            }
          }
          return updateAdminProduct(product.id, fd);
        })
      );

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-products-crm"] }),
        qc.invalidateQueries({ queryKey: ["admin-product-stats"] }),
        qc.invalidateQueries({ queryKey: ["admin-global-search-products"] }),
      ]);
      setSelectedProductIds(new Set());
      setBulkEditModal((prev) => ({ ...prev, mode: null, isSubmitting: false }));
    } catch (err: any) {
      setBulkEditModal((prev) => ({
        ...prev,
        isSubmitting: false,
        error: err?.response?.data?.message || err?.message || "Lỗi khi cập nhật hàng loạt.",
      }));
    }
  };

  const getProductImageSrc = (src: string | null) => {
    if (!src) return "/placeholder-product.png";
    if (src.startsWith("blob:") || src.startsWith("http")) return src;
    // Standard uploaded path
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:4000";
    return `${apiBaseUrl}${src}`;
  };

  return (
    <section className="space-y-6">
      
      {/* 1. TOP KPI DASHBOARD CARDS */}
      <article className="grid grid-cols-2 gap-4 md:grid-cols-6">
        <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tổng Sản Phẩm</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.totalProducts ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-slate-300"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Đang hoạt động</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.activeProducts ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-emerald-500"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-rose-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider">Hết Hàng</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.outOfStock ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-rose-500"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-amber-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Tồn kho thấp</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.lowStock ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-amber-500"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-pink-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-pink-600 uppercase tracking-wider">Flash Sale</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.flashSaleProducts ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-pink-500"></div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Đã Ẩn</span>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{stats?.hiddenProducts ?? "..."}</p>
          <div className="absolute bottom-0 left-0 h-1 w-full bg-zinc-500"></div>
        </div>
      </article>

      {/* 2. ERP PRODUCT WORKSPACE */}
      <div className="space-y-4">
        {/* FULL-WIDTH PRODUCT PANEL */}
        <article className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          
          {/* HEADER ROW WITH ACTION AND SEARCH */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Tìm sản phẩm theo tên, SKU..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm font-medium outline-none focus:border-[#12372d] focus:ring-2 focus:ring-[#e9f4f0]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
                  showFilters
                    ? "border-[#12372d] bg-[#e9f4f0] text-[#12372d]"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Filter className="h-4 w-4" />
                Lọc nâng cao
              </button>

              <button
                type="button"
                onClick={openCreateForm}
                className="flex items-center gap-2 rounded-xl bg-[#12372d] hover:bg-[#1f6a52] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all"
              >
                <Plus className="h-4 w-4" />
                Thêm sản phẩm
              </button>
            </div>
          </div>

          {/* ADVANCED FILTER EXPANDABLE DRAWER */}
          {showFilters && (
            <div className="grid gap-4 rounded-xl border border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Giá tối thiểu
                </label>
                <input
                  type="number"
                  placeholder="0đ"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#12372d]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Giá tối đa
                </label>
                <input
                  type="number"
                  placeholder="Ví dụ: 1,000,000"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#12372d]"
                />
              </div>
              <div ref={categoryDropdownRef} className="relative">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Danh mục
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-left focus:border-[#12372d] outline-none"
                  >
                    <span className="truncate">
                      {selectedCategoryIds.length === 0
                        ? "Tất cả danh mục"
                        : `Đã chọn (${selectedCategoryIds.length})`}
                    </span>
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  </button>

                  {isCategoryDropdownOpen && (
                    <div className="absolute left-0 z-50 mt-1 max-h-60 w-64 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 shadow-lg ring-1 ring-black ring-opacity-5">
                      <div className="space-y-2">
                        {/* Option "Tất cả" */}
                        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer font-semibold">
                          <input
                            type="checkbox"
                            checked={selectedCategoryIds.length === 0}
                            onChange={handleSelectAllCategories}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                          />
                          <span>Tất cả danh mục</span>
                        </label>
                        <div className="border-t border-slate-100 my-1"></div>

                        {/* Recursively rendered tree */}
                        <div className="space-y-1">
                          {categoryTree.map((node) => renderCategoryRow(node))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Thương hiệu
                </label>
                <select
                  value={selectedBrand}
                  onChange={(e) => setSelectedBrand(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#12372d]"
                >
                  <option value="">Tất cả thương hiệu</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* ERP CUSTOMER TABS */}
          <div className="flex border-b border-slate-100 overflow-x-auto">
            {(["all", "active", "outOfStock", "lowStock", "flashSale", "hidden"] as const).map((tab) => {
              const isActive = activeTab === tab;
              const labels = {
                all: "Tất cả",
                active: "Đang hoạt động",
                outOfStock: "Hết hàng",
                lowStock: "Sắp hết hàng",
                flashSale: "Đang Flash Sale",
                hidden: "Đã ẩn (Hidden)",
              };
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab);
                    setPage(1);
                  }}
                  className={`border-b-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                    isActive
                      ? "border-[#12372d] text-[#12372d]"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {labels[tab]}
                </button>
              );
            })}
          </div>

          {/* BULK ACTION BAR */}
          {selectedProductIds.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900 px-4 py-3 text-white shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-200">
              <span className="text-sm font-medium">
                Đã chọn <strong className="text-emerald-400">{selectedProductIds.size}</strong> sản phẩm
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openBulkEditModal("stock")}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <Package className="h-3.5 w-3.5" />
                  Chỉnh tồn kho
                </button>
                <button
                  type="button"
                  onClick={() => openBulkEditModal("price")}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <DollarSign className="h-3.5 w-3.5" />
                  Cộng/trừ giá
                </button>
                <button
                  type="button"
                  onClick={() => openBulkEditModal("flashSale")}
                  className="flex items-center gap-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Flash Sale %
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAction("show")}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  Mở bán hàng loạt
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAction("hide")}
                  className="flex items-center gap-1.5 rounded-lg bg-zinc-700 hover:bg-zinc-600 px-3 py-1.5 text-xs font-semibold"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  Ẩn hàng loạt
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAction("delete")}
                  className="flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa hàng loạt
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProductIds(new Set())}
                  className="ml-1 rounded-full p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* PROFESSIONAL PRODUCT LIST TABLE */}
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full border-collapse text-left text-sm text-slate-500">
              <thead className="bg-slate-50 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <tr>
                  <th className="py-4 pl-4 pr-3">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d]"
                    />
                  </th>
                  <th className="px-4 py-4">Sản Phẩm</th>
                  <th className="px-4 py-4">SKU</th>
                  <th className="px-4 py-4">Danh Mục/Hãng</th>
                  <th className="px-4 py-4 text-right">Giá Bán Lẻ</th>
                  <th className="px-4 py-4 text-center">Tồn Kho</th>
                  <th className="px-4 py-4 text-center">Đã Bán</th>
                  <th className="px-4 py-4 text-right">Doanh Thu</th>
                  <th className="px-4 py-4">Trạng Thái</th>
                  <th className="py-4 pl-3 pr-4 text-right">Hành Động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {productsQuery.isLoading ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-sm font-medium text-slate-400">
                      Đang tải danh sách sản phẩm...
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-sm font-medium text-slate-400">
                      Không tìm thấy sản phẩm nào.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => {
                    const isSelected = selectedProductIds.has(product.id);
                    const isLow = product.stock > 0 && product.stock <= 10;
                    const isOut = product.stock === 0;

                    return (
                      <tr
                        key={product.id}
                        onClick={() => setDetailProductId(product.id)}
                        className={`cursor-pointer hover:bg-slate-50 transition-all ${
                          detailProductId === product.id ? "bg-[#f8faf9]" : ""
                        }`}
                      >
                        <td
                          className="py-4 pl-4 pr-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => handleSelectRow(product.id, e.target.checked)}
                            className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d]"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={getProductImageSrc(product.cover_image || (product.images && product.images[0]))}
                              alt={product.name}
                              className="h-10 w-10 rounded-lg object-cover border border-slate-100 bg-slate-50"
                            />
                            <div className="max-w-[200px]">
                              <p className="font-semibold text-slate-900 truncate" title={product.name}>
                                {product.name}
                              </p>
                              {product.is_flash_sale && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-pink-50 px-1.5 py-0.2 text-[9px] font-bold text-pink-600 border border-pink-100">
                                  <Zap className="h-2 w-2 fill-current" />
                                  FS -{product.flash_sale_percent}%
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold text-slate-600">
                          {product.sku || "SP-" + product.id}
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <p className="font-semibold text-slate-950">{product.category?.name || "Chưa gán"}</p>
                          <p className="text-slate-400">{product.brand || "Không hiệu"}</p>
                        </td>
                        <td className="px-4 py-4 text-right font-bold text-slate-900">
                          {formatMoney(product.price)}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <div className="inline-block text-center">
                            <p
                              className={`font-bold ${
                                isOut ? "text-rose-600" : isLow ? "text-amber-600" : "text-slate-900"
                              }`}
                            >
                              {product.stock}
                            </p>
                            {product.reserved_stock > 0 && (
                              <p className="text-[10px] text-slate-400">Giữ: {product.reserved_stock}</p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center font-semibold text-slate-900">
                          {product.sold_quantity}
                        </td>
                        <td className="px-4 py-4 text-right font-bold text-slate-900">
                          {formatMoney(product.revenue)}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-bold ${
                              product.is_active ? "text-emerald-600" : "text-zinc-400"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${product.is_active ? "bg-emerald-500" : "bg-zinc-400"}`}></span>
                            {product.is_active ? "Đang Bán" : "Đã Ẩn"}
                          </span>
                        </td>
                        <td
                          className="py-4 pl-3 pr-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditForm(product)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all"
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toggleStatusMutation.mutate({ id: product.id, is_active: !product.is_active })
                              }
                              className={`rounded-lg border p-1 transition-all ${
                                product.is_active
                                  ? "border-rose-100 text-rose-600 hover:bg-rose-50"
                                  : "border-emerald-100 text-emerald-600 hover:bg-emerald-50"
                              }`}
                              title={product.is_active ? "Tạm ẩn sản phẩm" : "Hiện bán sản phẩm"}
                            >
                              {product.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteModal({
                                  isOpen: true,
                                  id: product.id,
                                  name: product.name,
                                  isBulk: false,
                                });
                              }}
                              className="rounded-lg border border-rose-100 text-rose-600 hover:bg-rose-50 p-1 transition-all"
                              title="Xóa sản phẩm"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* CRM PAGINATION */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-slate-500">
                Hiển thị từ {(pagination?.total || 0) === 0 ? 0 : ((page - 1) * pageSize) + 1} đến{" "}
                {Math.min(page * pageSize, pagination?.total || 0)} trong tổng số{" "}
                <strong>{pagination?.total || 0}</strong> sản phẩm
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <span>Mỗi trang:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <span className="mr-1 text-xs font-semibold text-slate-500">
                Trang {pagination?.page || 1} / {pagination?.totalPages || 1}
              </span>
              <button
                type="button"
                disabled={!pagination || pagination.page <= 1}
                onClick={() => setPage((v) => Math.max(1, v - 1))}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Trước
              </button>
              <button
                type="button"
                disabled={!pagination || pagination.page >= pagination.totalPages}
                onClick={() => setPage((v) => v + 1)}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:opacity-40"
              >
                Sau
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </article>

        {/* PRODUCT DETAIL MODAL / SLIDE-OVER (ONLY OPEN WHEN CLICKING A PRODUCT) */}
        {selectedProduct ? (
          <div className="fixed inset-0 z-50 flex justify-end">
            <button
              type="button"
              aria-label="Đóng chi tiết sản phẩm"
              onClick={() => setDetailProductId(null)}
              className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            />
            <aside className="relative z-10 flex h-full w-full max-w-sm flex-col overflow-y-auto bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-sm font-bold text-slate-800 uppercase tracking-wider">Chi Tiết Sản Phẩm</span>
                <button
                  type="button"
                  onClick={() => setDetailProductId(null)}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* COVER IMAGE & BASIC DESCRIPTION */}
              <div className="flex flex-col items-center py-2 text-center border-b border-slate-100">
                <img
                  src={getProductImageSrc(selectedProduct.cover_image || (selectedProduct.images && selectedProduct.images[0]))}
                  alt={selectedProduct.name}
                  className="h-28 w-28 rounded-2xl object-cover border border-slate-100 bg-slate-50 shadow-sm"
                />
                <h3 className="mt-3 text-base font-extrabold text-slate-900">{selectedProduct.name}</h3>
                <p className="text-xs text-slate-400 mt-0.5">SKU: {selectedProduct.sku || "N/A"}</p>

                <div className="mt-3 flex gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                    {selectedProduct.category?.name || "Chưa phân loại"}
                  </span>
                  <span className="rounded-full bg-[#e9f4f0] px-2.5 py-0.5 text-xs font-bold text-[#12372d]">
                    {selectedProduct.brand || "Không hiệu"}
                  </span>
                </div>
              </div>

              {/* STATS BREAKDOWN */}
              <div className="space-y-3.5 pt-2 text-sm text-slate-600">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Đã Bán</span>
                    <p className="mt-1 text-lg font-extrabold text-slate-900">{selectedProduct.sold_quantity}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Doanh Thu</span>
                    <p className="mt-1 text-base font-extrabold text-[#12372d]">{formatMoney(selectedProduct.revenue)}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 p-3.5 bg-slate-50/50 space-y-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Thông tin giá cả</p>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Giá bán:</span>
                      <strong className="text-slate-900">{formatMoney(selectedProduct.price_retail ?? 0)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Giá gốc:</span>
                      <strong className="text-slate-400 line-through">{formatMoney(selectedProduct.original_price ?? 0)}</strong>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 p-3.5 bg-slate-50/50 space-y-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Kiểm soát kho</p>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Tồn kho thực tế:</span>
                      <strong className="text-slate-900">{selectedProduct.stock}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Đang giữ chỗ (Tạm giữ):</span>
                      <strong className="text-slate-900">{selectedProduct.reserved_stock}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Có sẵn để bán:</span>
                      <strong className="text-emerald-600">{Math.max(0, selectedProduct.stock - selectedProduct.reserved_stock)}</strong>
                    </div>
                  </div>
                </div>

                {/* VARIANTS DISPLAY */}
                {selectedProduct.variants && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Các biến thể</span>
                    <div className="space-y-1.5">
                      {JSON.parse(selectedProduct.variants).map((v: any, i: number) => (
                        <div key={i} className="text-xs bg-slate-50 p-2 rounded-lg border border-slate-100">
                          <strong className="text-slate-700">{v.name}:</strong>{" "}
                          <span className="text-slate-500">{v.options.join(", ")}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* QUICK ACTIONS */}
                <div className="pt-2 border-t border-slate-100 flex gap-2">
                  <button
                    onClick={() => {
                      const current = selectedProduct;
                      setDetailProductId(null);
                      openEditForm(current);
                    }}
                    className="flex-1 rounded-xl bg-slate-900 text-white font-bold text-xs py-2.5 text-center shadow hover:bg-slate-800"
                  >
                    Chỉnh sửa sản phẩm
                  </button>
                  <button
                    onClick={() => {
                      setDeleteModal({
                        isOpen: true,
                        id: selectedProduct.id,
                        name: selectedProduct.name,
                        isBulk: false,
                      });
                    }}
                    className="rounded-xl border border-rose-100 bg-rose-50 text-rose-600 p-2 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </aside>
          </div>
        ) : null}
      </div>

      {/* 3. SLIDE-OVER DRAWER FORM FOR CREATE/EDIT */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" onClick={closeForm} />

          <div className="absolute inset-y-0 right-0 pl-10 max-w-full flex">
            <div className="w-screen max-w-2xl bg-white shadow-xl flex flex-col animate-in slide-in-from-right duration-300">
              
              {/* FORM HEADER */}
              <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {editingProduct ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
                  </h3>
                  <p className="text-xs text-slate-500">Điền thông tin và lưu trữ cấu hình sản phẩm của bạn.</p>
                </div>
                <button
                  onClick={closeForm}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* FORM CONTENT (SCROLLABLE) */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <form
                  id="product-slide-form"
                  onSubmit={productForm.handleSubmit((values) => productMutation.mutate(values))}
                  className="space-y-6"
                >
                  {/* GROUP 1: BASIC INFORMATION */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-[#12372d] uppercase tracking-wider border-b border-slate-100 pb-1 flex items-center gap-1.5">
                      <Layers className="h-4 w-4" />
                      Thông tin cơ bản
                    </h4>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-600">Tên sản phẩm *</label>
                        <button
                          type="button"
                          disabled={aiSeoMutation.isPending}
                          onClick={() => aiSeoMutation.mutate("name")}
                          title="Dùng AI gợi ý tên sản phẩm chuẩn SEO"
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#1f6a52] transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {aiSeoMutation.isPending && aiSeoMode === "name" ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Sparkles size={12} />
                          )}
                          {aiSeoMutation.isPending && aiSeoMode === "name" ? "Đang tạo..." : "AI chuẩn SEO"}
                        </button>
                      </div>
                      <input
                        {...productForm.register("name")}
                        placeholder="Nhập tên sản phẩm rồi bấm ⭐ AI chuẩn SEO..."
                        className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#12372d]"
                      />
                      {productForm.formState.errors.name && (
                        <p className="mt-1 text-xs text-rose-600">{productForm.formState.errors.name.message}</p>
                      )}
                      {aiSeoError && (
                        <p className="mt-1 text-xs font-semibold text-rose-600">{aiSeoError}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Mã SKU *</label>
                        <input
                          {...productForm.register("sku")}
                          placeholder="Mã SKU định danh..."
                          className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#12372d]"
                        />
                        {productForm.formState.errors.sku && (
                          <p className="mt-1 text-xs text-rose-600">{productForm.formState.errors.sku.message}</p>
                        )}
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-slate-600">Thương hiệu (tùy chọn)</label>
                          <button
                            type="button"
                            onClick={() => {
                              setShowQuickBrand((v) => !v);
                              setQuickBrandError("");
                            }}
                            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#1f6a52] hover:underline"
                          >
                            <Plus size={12} />
                            Thêm mới
                          </button>
                        </div>
                        <select
                          {...productForm.register("brand_id")}
                          onChange={(e) => {
                            const id = Number(e.target.value);
                            const found = brands.find((b) => b.id === id);
                            productForm.setValue("brand_id", id, { shouldDirty: true });
                            productForm.setValue("brand", found ? found.name : "", { shouldDirty: true });
                          }}
                          className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#12372d]"
                        >
                          <option value={0}>Không có thương hiệu</option>
                          {brands.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                        {showQuickBrand && (
                          <div className="mt-2 space-y-1">
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={quickBrandName}
                                onChange={(e) => setQuickBrandName(e.target.value)}
                                placeholder="Tên thương hiệu mới..."
                                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-[#1f6a52]"
                              />
                              <button
                                type="button"
                                disabled={!quickBrandName.trim() || quickCreateBrandMutation.isPending}
                                onClick={() => quickCreateBrandMutation.mutate(quickBrandName)}
                                className="shrink-0 rounded-lg bg-[#1f6a52] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                              >
                                {quickCreateBrandMutation.isPending ? "..." : "Lưu"}
                              </button>
                            </div>
                            {quickBrandError && <p className="text-[11px] text-rose-600">{quickBrandError}</p>}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-slate-600">Danh mục sản phẩm *</label>
                          <button
                            type="button"
                            onClick={() => {
                              setShowQuickCategory((v) => !v);
                              setQuickCategoryError("");
                            }}
                            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#1f6a52] hover:underline"
                          >
                            <Plus size={12} />
                            Thêm mới
                          </button>
                        </div>
                        <select
                          {...productForm.register("category_id")}
                          className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#12372d]"
                        >
                          <option value={0}>Chọn danh mục</option>
                          {Object.entries(groupedCategories).map(([groupLabel, items]) => (
                            <optgroup key={groupLabel} label={groupLabel}>
                              {items.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                        {showQuickCategory && (
                          <div className="mt-2 space-y-1">
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={quickCategoryName}
                                onChange={(e) => setQuickCategoryName(e.target.value)}
                                placeholder="Tên danh mục mới..."
                                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-[#1f6a52]"
                              />
                              <button
                                type="button"
                                disabled={!quickCategoryName.trim() || quickCreateCategoryMutation.isPending}
                                onClick={() => quickCreateCategoryMutation.mutate(quickCategoryName)}
                                className="shrink-0 rounded-lg bg-[#1f6a52] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                              >
                                {quickCreateCategoryMutation.isPending ? "..." : "Lưu"}
                              </button>
                            </div>
                            {quickCategoryError && <p className="text-[11px] text-rose-600">{quickCategoryError}</p>}
                          </div>
                        )}
                        {productForm.formState.errors.category_id && (
                          <p className="mt-1 text-xs text-rose-600">{productForm.formState.errors.category_id.message}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Số lượng tồn kho *</label>
                        <input
                          type="number"
                          {...productForm.register("stock")}
                          className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#12372d]"
                        />
                        {productForm.formState.errors.stock && (
                          <p className="mt-1 text-xs text-rose-600">{productForm.formState.errors.stock.message}</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-600">Mô tả sản phẩm</label>
                        <button
                          type="button"
                          disabled={aiSeoMutation.isPending}
                          onClick={() => aiSeoMutation.mutate("description")}
                          title="Dùng AI viết mô tả chuẩn SEO từ tên sản phẩm"
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#1f6a52] transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {aiSeoMutation.isPending && aiSeoMode === "description" ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Sparkles size={12} />
                          )}
                          {aiSeoMutation.isPending && aiSeoMode === "description" ? "Đang viết..." : "AI viết mô tả"}
                        </button>
                      </div>
                      <textarea
                        {...productForm.register("content", {
                          onChange: (e) => {
                            const text = String(e.target.value || "").trim();
                            productForm.setValue("description", text.slice(0, 160));
                          },
                        })}
                        placeholder="Nhập mô tả sản phẩm hoặc bấm ⭐ AI viết mô tả..."
                        className="w-full min-h-24 rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#12372d]"
                      />
                      <input type="hidden" {...productForm.register("description")} />
                    </div>
                  </div>

                  {/* GROUP 2: PRICING CONFIGURATION */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-[#12372d] uppercase tracking-wider border-b border-slate-100 pb-1 flex items-center gap-1.5">
                      <DollarSign className="h-4 w-4" />
                      Thiết lập giá bán
                    </h4>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Giá nhập gốc</label>
                        <input
                          type="number"
                          min={0}
                          {...productForm.register("original_price")}
                          className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#12372d]"
                        />
                        {Number(watchOriginalPrice) > 0 && (
                          <p className="mt-1 text-xs font-semibold text-[#1f6a52]">
                            {formatThousands(watchOriginalPrice)}đ
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Giá bán *</label>
                        <input
                          type="number"
                          min={0}
                          {...productForm.register("price_retail")}
                          className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#12372d]"
                        />
                        {Number(watchRetailPrice) > 0 && (
                          <p className="mt-1 text-xs font-semibold text-[#1f6a52]">
                            {formatThousands(watchRetailPrice)}đ
                          </p>
                        )}
                      </div>
                      <input type="hidden" {...productForm.register("price_wholesale")} />
                    </div>

                    {/* FLASH SALE SWITCH BLOCK */}
                    <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Zap className="h-4 w-4 text-pink-600 fill-current" />
                          <span className="text-sm font-semibold text-slate-900">Thiết lập Flash Sale sản phẩm</span>
                        </div>
                        <input
                          type="checkbox"
                          {...productForm.register("isFlashSale")}
                          className="h-4 w-4 text-pink-600 focus:ring-pink-500 rounded border-slate-300"
                        />
                      </div>

                      {watchFlashSale && (
                        <div className="grid grid-cols-3 gap-4 animate-in fade-in duration-200">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Phần trăm giảm (%)</label>
                            <input
                              type="number"
                              {...productForm.register("discountPercent")}
                              className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-pink-500"
                            />
                          </div>
                          <div className="col-span-2 flex items-end pb-2">
                            <div className="rounded-lg bg-pink-50/50 px-3 py-2 border border-pink-100 text-xs text-pink-800 w-full">
                              Giá sau giảm: <strong>{formatMoney(previewRetailAfterDiscount)}</strong>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* GROUP 3: PRODUCT VARIANTS (SHOPEE-STYLE MATRIX) */}
                  <ProductVariantEditor
                    groups={variantList}
                    onGroupsChange={setVariantList}
                    rows={variantMatrixRows}
                    onRowsChange={(nextRows) => {
                      setVariantMatrixRows(nextRows);
                      if (nextRows.length > 0) {
                        const total = nextRows
                          .filter((r) => r.is_active)
                          .reduce((sum, r) => sum + Number(r.stock || 0), 0);
                        productForm.setValue("stock", total);
                      }
                    }}
                    comboRules={comboRules}
                    onComboRulesChange={setComboRules}
                    productImages={productPreview}
                    baseSku={watchSku}
                    baseRetailPrice={Number(watchRetailPrice || 0)}
                    comboBasePrice={previewRetailAfterDiscount}
                  />

                  {/* GROUP 4: IMAGE FILE UPLOADER */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-[#12372d] uppercase tracking-wider border-b border-slate-100 pb-1 flex items-center gap-1.5">
                      <ImageIcon className="h-4 w-4" />
                      Hình ảnh sản phẩm (Tối đa {MAX_PRODUCT_IMAGES} ảnh)
                    </h4>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Đã chọn {productPreview.length}/{MAX_PRODUCT_IMAGES} ảnh
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={productPreview.length >= MAX_PRODUCT_IMAGES}
                        className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Thêm ảnh mới
                      </button>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleFileChange(e.target.files)}
                    />

                    {imageError && <p className="text-xs text-rose-600">{imageError}</p>}

                    {/* IMAGES PREVIEW MATRIX */}
                    <div className="grid grid-cols-5 gap-3">
                      {productPreview.map((src, index) => (
                        <div key={index} className="relative rounded-xl border border-slate-200 p-1 bg-white group shadow-sm">
                          <img
                            src={getProductImageSrc(src)}
                            alt="preview"
                            className="h-16 w-full rounded-lg object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute -top-1.5 -right-1.5 rounded-full bg-slate-900 text-white p-0.5 hover:bg-rose-600 shadow"
                          >
                            <X className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedCoverIndex(index)}
                            className={`mt-1.5 w-full rounded-lg py-1 text-[9px] font-bold text-center block ${
                              selectedCoverIndex === index
                                ? "bg-[#12372d] text-white"
                                : "bg-slate-50 text-slate-600 border border-slate-100 hover:bg-slate-100"
                            }`}
                          >
                            {selectedCoverIndex === index ? "Đại diện" : "Chọn đặt"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </form>
              </div>

              {/* FORM FOOTER TRIGGER */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 space-y-2">
                {productMutation.isError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {(productMutation.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                      (productMutation.error as Error)?.message ||
                      "Không thể lưu sản phẩm. Vui lòng kiểm tra lại thông tin."}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    form="product-slide-form"
                    disabled={productMutation.isPending}
                    className="rounded-xl bg-[#12372d] hover:bg-[#1f6a52] px-6 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
                  >
                    {productMutation.isPending ? "Đang lưu..." : editingProduct ? "Cập nhật" : "Lưu sản phẩm"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* CUSTOM CONFIRMATION MODAL FOR DELETION */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setDeleteModal({ isOpen: false, id: null, name: "", isBulk: false })}
          />
          <div className="relative bg-white rounded-2xl border border-slate-100 p-6 shadow-xl max-w-md w-full space-y-4 animate-in fade-in zoom-in-95 duration-200 z-10">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-slate-900">
                  {deleteModal.isBulk ? "Xác nhận xóa hàng loạt" : "Xác nhận xóa sản phẩm"}
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  {deleteModal.isBulk ? (
                    <>
                      Bạn có chắc chắn muốn xóa hàng loạt <strong className="text-rose-600 font-bold">{selectedProductIds.size}</strong> sản phẩm đã chọn? Hành động này không thể hoàn tác!
                    </>
                  ) : (
                    <>
                      Bạn có chắc chắn muốn xóa sản phẩm <strong className="text-slate-900 font-bold">"{deleteModal.name}"</strong>? Hành động này không thể hoàn tác!
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, id: null, name: "", isBulk: false })}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-bold text-white transition-colors shadow-sm"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BULK EDIT MODAL (STOCK / PRICE / FLASH SALE) */}
      {bulkEditModal.mode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {bulkEditModal.mode === "stock"
                  ? `Chỉnh tồn kho (${selectedProductIds.size} sản phẩm)`
                  : bulkEditModal.mode === "price"
                    ? `Cộng / trừ giá bán (${selectedProductIds.size} sản phẩm)`
                    : `Cài đặt Flash Sale (${selectedProductIds.size} sản phẩm)`}
              </h3>
              <button
                type="button"
                onClick={() => setBulkEditModal((prev) => ({ ...prev, mode: null }))}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {bulkEditModal.mode === "stock" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkEditModal((prev) => ({ ...prev, stockMode: "add", error: "" }))}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      bulkEditModal.stockMode === "add"
                        ? "border-[#12372d] bg-[#e9f4f0] text-[#12372d]"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Cộng / trừ thêm
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkEditModal((prev) => ({ ...prev, stockMode: "set", error: "" }))}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      bulkEditModal.stockMode === "set"
                        ? "border-[#12372d] bg-[#e9f4f0] text-[#12372d]"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Đặt số lượng cố định
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bulkEditModal.stockMode === "add"
                      ? "Số lượng cộng thêm (nhập số âm để trừ, VD: 10 hoặc -5)"
                      : "Số lượng tồn kho mới (VD: 50)"}
                  </label>
                  <input
                    type="number"
                    value={bulkEditModal.value}
                    onChange={(e) => setBulkEditModal((prev) => ({ ...prev, value: e.target.value, error: "" }))}
                    placeholder={bulkEditModal.stockMode === "add" ? "VD: 20" : "VD: 50"}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium outline-none focus:border-[#12372d]"
                  />
                </div>
              </div>
            )}

            {bulkEditModal.mode === "price" && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Số tiền cộng thêm vào mỗi sản phẩm (nhập số âm để giảm, VD: 10000 hoặc -5000)
                </label>
                <input
                  type="number"
                  value={bulkEditModal.value}
                  onChange={(e) => setBulkEditModal((prev) => ({ ...prev, value: e.target.value, error: "" }))}
                  placeholder="VD: 10000"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium outline-none focus:border-[#12372d]"
                />
                {bulkEditModal.value.trim() !== "" && Number.isFinite(Number(bulkEditModal.value)) && (
                  <p className="text-xs font-semibold text-emerald-700">
                    {Number(bulkEditModal.value) >= 0 ? "Cộng thêm: +" : "Giảm bớt: "}
                    {Number(bulkEditModal.value).toLocaleString("vi-VN")}đ / sản phẩm
                  </p>
                )}
              </div>
            )}

            {bulkEditModal.mode === "flashSale" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkEditModal((prev) => ({ ...prev, flashSaleEnabled: true, error: "" }))}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      bulkEditModal.flashSaleEnabled
                        ? "border-fuchsia-600 bg-fuchsia-50 text-fuchsia-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Bật Flash Sale (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkEditModal((prev) => ({ ...prev, flashSaleEnabled: false, error: "" }))}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      !bulkEditModal.flashSaleEnabled
                        ? "border-slate-800 bg-slate-100 text-slate-800"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Tắt Flash Sale
                  </button>
                </div>
                {bulkEditModal.flashSaleEnabled && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phần trăm giảm giá (1 - 100%)
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {[10, 15, 20, 30, 50].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setBulkEditModal((prev) => ({ ...prev, value: String(pct), error: "" }))}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                            bulkEditModal.value === String(pct)
                              ? "border-fuchsia-600 bg-fuchsia-600 text-white"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          -{pct}%
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={bulkEditModal.value}
                      onChange={(e) => setBulkEditModal((prev) => ({ ...prev, value: e.target.value, error: "" }))}
                      placeholder="Nhập % giảm (VD: 15)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium outline-none focus:border-fuchsia-600"
                    />
                  </div>
                )}
              </div>
            )}

            {bulkEditModal.error && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {bulkEditModal.error}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={bulkEditModal.isSubmitting}
                onClick={() => setBulkEditModal((prev) => ({ ...prev, mode: null }))}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={bulkEditModal.isSubmitting}
                onClick={executeBulkEdit}
                className="rounded-xl bg-[#12372d] hover:bg-[#0d2921] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {bulkEditModal.isSubmitting ? "Đang cập nhật..." : "Áp dụng hàng loạt"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
