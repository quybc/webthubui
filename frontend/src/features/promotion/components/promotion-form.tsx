"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Promotion, DiscountTarget } from "../types/promotion.types";
import { createAdminDiscount, updateAdminDiscount } from "../api/promotion.api";
import { listAdminProducts, listAdminCategories, listAdminBrands } from "../../admin/api/admin.api";
import { 
  Tag, 
  Percent, 
  Truck, 
  Layers, 
  Gift, 
  Sparkles, 
  Search, 
  X, 
  Check, 
  AlertCircle,
  Calendar,
  Users,
  ChevronDown
} from "lucide-react";

type PromotionFormProps = {
  promotion?: Promotion | null;
  onSuccess: () => void;
  onCancel: () => void;
};

const PROMO_TYPES = [
  { id: "coupon", name: "Mã giảm giá (Voucher)", desc: "Khách hàng nhập mã để áp dụng tại trang thanh toán", icon: Tag, color: "text-emerald-600 bg-emerald-50 border-emerald-100" },
  { id: "flash_sale", name: "Chương trình Flash Sale", desc: "Giảm giá sâu chớp nhoáng theo khung giờ giới hạn", icon: Sparkles, color: "text-amber-600 bg-amber-50 border-amber-100" },
  { id: "free_shipping", name: "Miễn phí vận chuyển", desc: "Hỗ trợ phí vận chuyển cho đơn đủ điều kiện", icon: Truck, color: "text-blue-600 bg-blue-50 border-blue-100" },
  { id: "bundle", name: "Combo & Mua kèm deal sốc", desc: "Mua combo A+B+C với mức giá ưu đãi đặc biệt", icon: Layers, color: "text-indigo-600 bg-indigo-50 border-indigo-100" },
  { id: "gift", name: "Mua hàng tặng quà", desc: "Đơn hàng đủ giá trị hoặc chứa sản phẩm sẽ tặng kèm quà", icon: Gift, color: "text-rose-600 bg-rose-50 border-rose-100" },
  { id: "auto_discount", name: "Giảm giá tự động (Giỏ)", desc: "Tự động chiết khấu trực tiếp vào giỏ hàng khi đủ điều kiện", icon: Percent, color: "text-purple-600 bg-purple-50 border-purple-100" }
] as const;

export default function PromotionForm({ promotion, onSuccess, onCancel }: PromotionFormProps) {
  const isEdit = !!promotion;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Target selectors state
  const [productSearch, setProductSearch] = useState("");
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<any[]>([]);
  const [selectedGiftProduct, setSelectedGiftProduct] = useState<any | null>(null);

  // Filters state
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterBrand, setFilterBrand] = useState<string>("");
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);

  // Fetch categories & brands for selector filters
  const allCategoriesQuery = useQuery({
    queryKey: ["admin-categories-selector-list"],
    queryFn: () => listAdminCategories({ page: 1, limit: 100, search: "", is_active: "all" }),
  });

  const allBrandsQuery = useQuery({
    queryKey: ["admin-brands-selector-list"],
    queryFn: () => listAdminBrands(),
  });

  // Hot-selling products query
  const hotProductsQuery = useQuery({
    queryKey: ["admin-products-hot-list"],
    queryFn: () => listAdminProducts({ page: 1, limit: 100, search: "", is_active: "active" }),
  });

  const hotProducts = useMemo(() => {
    const list = hotProductsQuery.data?.items || [];
    return [...list]
      .sort((a, b) => (b.sold_quantity || 0) - (a.sold_quantity || 0))
      .filter((p) => (p.sold_quantity || 0) > 0)
      .slice(0, 5);
  }, [hotProductsQuery.data]);

  // Queries for selectors
  const productsQuery = useQuery({
    queryKey: ["admin-products-search", productSearch, filterCategory, filterBrand],
    queryFn: () => listAdminProducts({ 
      page: 1, 
      limit: 50, 
      search: productSearch, 
      is_active: "active",
      category_ids: filterCategory || undefined,
      brand_id: filterBrand || undefined
    }),
    enabled: productSearch.length > 1 || filterCategory !== "" || filterBrand !== "",
  });

  // Click outside listener for category filter dropdown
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

  // Interface for tree building
  interface CategoryNode {
    id: number;
    name: string;
    slug: string;
    parent_id: number | null;
    level: number;
    children: CategoryNode[];
  }

  // Hierarchical Category tree builder
  const categoryTree = useMemo(() => {
    const categoriesList = allCategoriesQuery.data?.items || [];
    const map = new Map<number, CategoryNode>();
    const roots: CategoryNode[] = [];

    // Create custom node structure
    categoriesList.forEach((cat: any) => {
      map.set(cat.id, {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        parent_id: cat.parent_id,
        level: cat.level,
        children: [],
      });
    });

    // Build tree
    categoriesList.forEach((cat: any) => {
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
  }, [allCategoriesQuery.data]);

  const [formData, setFormData] = useState({
    name: promotion?.name || "",
    code: promotion?.code || "",
    description: promotion?.description || "",
    promotion_type: promotion?.promotion_type || "coupon",
    discount_type: promotion?.discount_type || "percentage",
    discount_value: promotion?.discount_value || 0,
    min_order_amount: promotion?.min_order_amount || 0,
    max_discount_amount: promotion?.max_discount_amount || null,
    shipping_max_value: promotion?.shipping_max_value || null,
    customer_segment: promotion?.customer_segment || "all",
    allowed_membership_levels: promotion?.allowed_membership_levels || "all",
    target_type: promotion?.target_type || "all_products",
    auto_apply: promotion?.auto_apply ?? false,
    status: promotion?.status || "active",
    start_date: promotion?.start_date ? new Date(promotion.start_date).toISOString().split("T")[0] : "",
    end_date: promotion?.end_date ? new Date(promotion.end_date).toISOString().split("T")[0] : "",
    usage_limit: promotion?.usage_limit || 0,
    is_active: promotion?.is_active ?? true,
  });

  // Handle auto code and auto apply based on type
  const selectPromoType = (type: typeof PROMO_TYPES[number]["id"]) => {
    const autoApplyTypes = ["flash_sale", "auto_discount"];
    const isAutoApply = autoApplyTypes.includes(type);
    
    setFormData((prev) => ({
      ...prev,
      promotion_type: type,
      auto_apply: isAutoApply,
      // Clear coupon code if it's auto apply
      code: isAutoApply ? "" : prev.code,
      discount_type: type === "free_shipping" ? "fixed" : prev.discount_type,
    }));
  };

  // Hydrate targets on edit
  useEffect(() => {
    if (promotion && promotion.targets) {
      const pTargets = promotion.targets.filter(t => t.target_type === "apply_product" || t.target_type === "bundle_item");
      const cTargets = promotion.targets.filter(t => t.target_type === "apply_category");
      const gTargets = promotion.targets.find(t => t.target_type === "gift_item");

      // We only have IDs in targets, in production we would load product details.
      // For mock preview, we assign placeholder names
      setSelectedProducts(pTargets.map(t => ({ id: t.target_id, name: `Sản phẩm ID: ${t.target_id}`, extra_value: t.extra_value })));
      setSelectedCategories(cTargets.map(t => ({ id: t.target_id, name: `Danh mục ID: ${t.target_id}` })));
      if (gTargets) {
        setSelectedGiftProduct({ id: gTargets.target_id, name: `Quà tặng ID: ${gTargets.target_id}` });
      }
    }
  }, [promotion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const addProductTarget = (p: any) => {
    if (!selectedProducts.find((item) => item.id === p.id)) {
      setSelectedProducts((prev) => [...prev, { id: p.id, name: p.name, extra_value: null }]);
    }
    setProductSearch("");
  };

  const removeProductTarget = (id: number) => {
    setSelectedProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const updateProductExtraValue = (id: number, val: number) => {
    setSelectedProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, extra_value: val } : p))
    );
  };

  const handleToggleTargetCategory = (node: CategoryNode) => {
    const isCurrentlySelected = selectedCategories.some((c) => c.id === node.id);

    // Helper to get all descendants of a node in the tree
    const getAllDescendantNodes = (n: CategoryNode): CategoryNode[] => {
      const nodes: CategoryNode[] = [];
      n.children.forEach((child) => {
        nodes.push(child);
        nodes.push(...getAllDescendantNodes(child));
      });
      return nodes;
    };

    const allRelatedNodes = [node, ...getAllDescendantNodes(node)];

    if (isCurrentlySelected) {
      // Remove all related nodes
      const idsToRemove = allRelatedNodes.map((n) => n.id);
      setSelectedCategories((prev) => prev.filter((c) => !idsToRemove.includes(c.id)));
    } else {
      // Add all related nodes that aren't already selected
      setSelectedCategories((prev) => {
        const existingIds = new Set(prev.map((c) => c.id));
        const toAdd = allRelatedNodes
          .filter((n) => !existingIds.has(n.id))
          .map((n) => ({ id: n.id, name: n.name }));
        return [...prev, ...toAdd];
      });
    }
  };

  const renderFilterCategoryNode = (node: CategoryNode) => {
    const isSelected = String(node.id) === String(filterCategory);
    const hasChildren = node.children.length > 0;

    return (
      <div key={node.id} className="space-y-0.5">
        <button
          type="button"
          onClick={() => {
            setFilterCategory(String(node.id));
            setIsCategoryDropdownOpen(false);
          }}
          className={`flex w-full items-center rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-slate-50 ${
            isSelected
              ? "bg-emerald-50 text-emerald-800 font-extrabold"
              : "text-slate-600 font-semibold"
          }`}
          style={{ paddingLeft: `${node.level * 16 + 8}px` }}
        >
          {node.level > 0 && (
            <span className="text-slate-300 mr-1.5 font-normal">
              {"—".repeat(node.level)}
            </span>
          )}
          <span>{node.name}</span>
        </button>
        {hasChildren && (
          <div className="space-y-0.5">
            {node.children.map((child) => renderFilterCategoryNode(child))}
          </div>
        )}
      </div>
    );
  };

  const renderTargetCategoryTreeRow = (node: CategoryNode) => {
    const isChecked = selectedCategories.some((c) => c.id === node.id);
    const hasChildren = node.children.length > 0;

    return (
      <div key={node.id} className="space-y-1">
        <label
          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer hover:bg-slate-100/50 rounded px-2 py-1 transition-colors"
          style={{ paddingLeft: `${node.level * 16 + 8}px` }}
        >
          <input
            type="checkbox"
            checked={isChecked}
            onChange={() => handleToggleTargetCategory(node)}
            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
          />
          <span className={node.parent_id === null ? "font-bold text-slate-800" : "text-slate-600 font-semibold"}>
            {node.name}
          </span>
        </label>
        {hasChildren && (
          <div className="space-y-1">
            {node.children.map((child) => renderTargetCategoryTreeRow(child))}
          </div>
        )}
      </div>
    );
  };

  const removeCategoryTarget = (id: number) => {
    setSelectedCategories((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const payload: any = { 
        ...formData,
        max_discount_amount: !formData.max_discount_amount ? null : Number(formData.max_discount_amount),
        shipping_max_value: !formData.shipping_max_value ? null : Number(formData.shipping_max_value),
        discount_value: Number(formData.discount_value),
        min_order_amount: Number(formData.min_order_amount),
        usage_limit: Number(formData.usage_limit),
      };

      // Build target payload list
      const targets: DiscountTarget[] = [];
      
      if (formData.promotion_type === "bundle") {
        selectedProducts.forEach((p) => {
          targets.push({
            target_type: "bundle_item",
            target_id: p.id,
            extra_value: p.extra_value ? Number(p.extra_value) : null,
          });
        });
      } else if (formData.promotion_type === "gift" && selectedGiftProduct) {
        targets.push({
          target_type: "gift_item",
          target_id: selectedGiftProduct.id,
        });
        // Gift target mapping
        if (formData.target_type === "specific_products") {
          selectedProducts.forEach(p => {
            targets.push({ target_type: "apply_product", target_id: p.id });
          });
        }
      } else {
        if (formData.target_type === "specific_products") {
          selectedProducts.forEach((p) => {
            targets.push({ target_type: "apply_product", target_id: p.id });
          });
        } else if (formData.target_type === "specific_categories") {
          selectedCategories.forEach((c) => {
            targets.push({ target_type: "apply_category", target_id: c.id });
          });
        }
      }

      payload.targets = targets;

      if (isEdit && promotion) {
        await updateAdminDiscount(promotion.id, payload);
      } else {
        await createAdminDiscount(payload);
      }
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Lưu cấu hình khuyến mãi thất bại");
    } finally {
      setLoading(false);
    }
  };

  const isAutoApply = formData.auto_apply;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      
      {/* ERROR MESSAGE */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-100 p-3 text-xs font-bold text-rose-600">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {/* 1. SELECT PROMOTION TYPE */}
      {!isEdit && (
        <div className="space-y-3">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">1. Loại Chương Trình Khuyến Mãi</label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PROMO_TYPES.map((type) => {
              const IconComp = type.icon;
              const isSelected = formData.promotion_type === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => selectPromoType(type.id)}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all ${
                    isSelected 
                      ? "border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-100 shadow-sm" 
                      : "border-slate-100 bg-white hover:border-slate-200 hover:shadow-sm"
                  }`}
                >
                  <div className={`rounded-xl p-2.5 ${type.color} mb-3`}>
                    <IconComp className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-black text-slate-800">{type.name}</span>
                  <p className="text-[10px] text-slate-400 mt-1 leading-normal font-medium">{type.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. GENERAL CAMPAIGN SETTINGS */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 space-y-4 shadow-sm">
        <h4 className="text-xs font-bold text-[#12372d] uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
          <Calendar className="h-4 w-4" />
          2. Cấu hình Chung Chiến dịch
        </h4>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Tên chương trình khuyến mãi *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              placeholder="Ví dụ: Giảm giá Hè 2026, Flash Sale Mỹ phẩm ngày 6/6..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-semibold"
            />
          </div>

          {!isAutoApply && (
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Mã giảm giá (Coupon Code) *</label>
              <input
                type="text"
                name="code"
                value={formData.code}
                onChange={handleChange}
                required={!isAutoApply}
                disabled={isEdit}
                placeholder="Ví dụ: SUMMERSALE15"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm uppercase font-black tracking-wider disabled:bg-slate-50 disabled:text-slate-400"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Đối tượng khách hàng áp dụng</label>
            <select
              name="customer_segment"
              value={formData.customer_segment}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-bold text-slate-600 cursor-pointer"
            >
              <option value="all">Tất cả khách hàng (Bán lẻ & Sỉ)</option>
              <option value="retail">Chỉ khách mua lẻ (Retail Segment)</option>
              <option value="wholesale">Chỉ khách mua sỉ (Wholesale Segment)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Hạng thành viên được áp dụng</label>
            <div className="flex flex-wrap items-center gap-4 mt-2 h-10">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.allowed_membership_levels === "all"}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setFormData(prev => ({ ...prev, allowed_membership_levels: "all" }));
                    } else {
                      setFormData(prev => ({ ...prev, allowed_membership_levels: "Silver,Gold,Platinum" }));
                    }
                  }}
                  className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d] h-4 w-4"
                />
                Tất cả hạng
              </label>

              {formData.allowed_membership_levels !== "all" && (
                <>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.allowed_membership_levels.split(",").includes("Silver")}
                      onChange={(e) => {
                        let levels = formData.allowed_membership_levels.split(",").filter(Boolean);
                        if (e.target.checked) {
                          levels.push("Silver");
                        } else {
                          levels = levels.filter(l => l !== "Silver");
                        }
                        setFormData(prev => ({ ...prev, allowed_membership_levels: levels.join(",") }));
                      }}
                      className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d] h-4 w-4"
                    />
                    Bạc (Silver)
                  </label>

                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.allowed_membership_levels.split(",").includes("Gold")}
                      onChange={(e) => {
                        let levels = formData.allowed_membership_levels.split(",").filter(Boolean);
                        if (e.target.checked) {
                          levels.push("Gold");
                        } else {
                          levels = levels.filter(l => l !== "Gold");
                        }
                        setFormData(prev => ({ ...prev, allowed_membership_levels: levels.join(",") }));
                      }}
                      className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d] h-4 w-4"
                    />
                    Vàng (Gold)
                  </label>

                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.allowed_membership_levels.split(",").includes("Platinum")}
                      onChange={(e) => {
                        let levels = formData.allowed_membership_levels.split(",").filter(Boolean);
                        if (e.target.checked) {
                          levels.push("Platinum");
                        } else {
                          levels = levels.filter(l => l !== "Platinum");
                        }
                        setFormData(prev => ({ ...prev, allowed_membership_levels: levels.join(",") }));
                      }}
                      className="rounded border-slate-300 text-[#12372d] focus:ring-[#12372d] h-4 w-4"
                    />
                    Bạch Kim (Platinum)
                  </label>
                </>
              )}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Thời gian bắt đầu *</label>
            <input
              type="date"
              name="start_date"
              value={formData.start_date}
              onChange={handleChange}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-semibold text-slate-600"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Thời gian kết thúc *</label>
            <input
              type="date"
              name="end_date"
              value={formData.end_date}
              onChange={handleChange}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-semibold text-slate-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Mô tả chi tiết</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={2}
              placeholder="Ghi chú điều kiện áp dụng cho khách hàng hoặc ghi chú nội bộ..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-semibold text-slate-600"
            />
          </div>
        </div>
      </div>

      {/* 3. DYNAMIC VALUE CONFIGURATION */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 space-y-4 shadow-sm">
        <h4 className="text-xs font-bold text-[#12372d] uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
          <Percent className="h-4 w-4" />
          3. Cấu hình Giá trị ưu đãi ({PROMO_TYPES.find(p => p.id === formData.promotion_type)?.name})
        </h4>

        <div className="grid gap-4 sm:grid-cols-2">
          {formData.promotion_type !== "free_shipping" && formData.promotion_type !== "bundle" && formData.promotion_type !== "gift" && (
            <>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Hình thức giảm giá</label>
                <select
                  name="discount_type"
                  value={formData.discount_type}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-bold text-slate-600 cursor-pointer"
                >
                  <option value="percentage">Theo phần trăm (%)</option>
                  <option value="fixed">Số tiền cố định (đ)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                  Giá trị giảm giá * ({formData.discount_type === "percentage" ? "%" : "đ"})
                </label>
                <input
                  type="number"
                  name="discount_value"
                  value={formData.discount_value}
                  onChange={handleChange}
                  required
                  min={0}
                  max={formData.discount_type === "percentage" ? 100 : undefined}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-bold text-slate-700"
                />
              </div>

              {formData.discount_type === "percentage" && (
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Số tiền giảm tối đa (đ)</label>
                  <input
                    type="number"
                    name="max_discount_amount"
                    value={formData.max_discount_amount || ""}
                    onChange={handleChange}
                    placeholder="Để trống nếu không giới hạn giảm"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-bold text-slate-700"
                  />
                </div>
              )}
            </>
          )}

          {formData.promotion_type === "free_shipping" && (
            <>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Số tiền hỗ trợ vận chuyển tối đa *</label>
                <input
                  type="number"
                  name="shipping_max_value"
                  value={formData.shipping_max_value || ""}
                  onChange={handleChange}
                  required
                  placeholder="Ví dụ: 30000 (Miễn phí tối đa 30k)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-bold text-slate-700"
                />
              </div>
            </>
          )}

          {formData.promotion_type === "bundle" && (
            <div className="sm:col-span-2">
              <div className="rounded-lg bg-indigo-50/50 border border-indigo-100 p-3 text-[11px] font-bold text-indigo-700 leading-relaxed">
                Tạo nhóm sản phẩm đi kèm. Khách mua toàn bộ các sản phẩm này sẽ được giảm trực tiếp hoặc mua với giá gói đặc biệt.
                Vui lòng tìm và thêm sản phẩm ở phần bên dưới, sau đó thiết lập mức giá ưu đãi cho từng món.
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Giá trị đơn hàng tối thiểu để áp dụng (đ)</label>
            <input
              type="number"
              name="min_order_amount"
              value={formData.min_order_amount}
              onChange={handleChange}
              min={0}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-bold text-slate-700"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Giới hạn tổng lượt sử dụng</label>
            <input
              type="number"
              name="usage_limit"
              value={formData.usage_limit}
              onChange={handleChange}
              min={0}
              placeholder="0 = Không giới hạn lượt dùng"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-[#12372d] shadow-sm font-bold text-slate-700"
            />
          </div>
        </div>
      </div>

      {/* 4. TARGET SELECTION (PRODUCTS / CATEGORIES / GIFT) */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 space-y-4 shadow-sm">
        <h4 className="text-xs font-bold text-[#12372d] uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
          <Users className="h-4 w-4" />
          4. Phạm vi Áp dụng
        </h4>

        {/* Gift Specific Selector */}
        {formData.promotion_type === "gift" && (
          <div className="space-y-2 border-b border-slate-100 pb-4">
            <label className="text-xs font-bold text-rose-600 uppercase tracking-wider block">Chọn Sản Phẩm Quà Tặng Đính Kèm *</label>
            
            {selectedGiftProduct ? (
              <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/20 px-3 py-2.5">
                <span className="text-xs font-black text-rose-800">{selectedGiftProduct.name}</span>
                <button
                  type="button"
                  onClick={() => setSelectedGiftProduct(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Search className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  placeholder="Gõ tên sản phẩm làm quà tặng (từ 2 ký tự)..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-4 text-xs font-medium text-slate-800 outline-none focus:border-[#12372d] shadow-sm"
                />
                
                {productsQuery.isLoading && (
                  <div className="absolute top-full left-0 z-10 w-full rounded-xl border border-slate-100 bg-white p-2 text-center text-[10px] text-slate-400 shadow-lg mt-1">Đang tìm...</div>
                )}
                
                {productsQuery.data && productsQuery.data.items.length > 0 && productSearch && (
                  <div className="absolute top-full left-0 z-10 w-full max-h-48 overflow-y-auto rounded-xl border border-slate-100 bg-white shadow-lg mt-1 divide-y divide-slate-50">
                    {productsQuery.data.items.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedGiftProduct({ id: p.id, name: p.name });
                          setProductSearch("");
                        }}
                        className="cursor-pointer px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between"
                      >
                        <span className="font-bold text-slate-700">{p.name}</span>
                        <span className="text-[10px] text-slate-400">SKU: {p.sku || "N/A"}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Product / Category Selection mode */}
        {formData.promotion_type !== "bundle" && (
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Áp dụng cho đối tượng sản phẩm</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="target_type"
                  value="all_products"
                  checked={formData.target_type === "all_products"}
                  onChange={handleChange}
                  className="text-[#12372d] focus:ring-[#12372d]"
                />
                Tất cả sản phẩm
              </label>

              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="target_type"
                  value="specific_products"
                  checked={formData.target_type === "specific_products"}
                  onChange={handleChange}
                  className="text-[#12372d] focus:ring-[#12372d]"
                />
                Theo sản phẩm cụ thể
              </label>

              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="target_type"
                  value="specific_categories"
                  checked={formData.target_type === "specific_categories"}
                  onChange={handleChange}
                  className="text-[#12372d] focus:ring-[#12372d]"
                />
                Theo danh mục sản phẩm
              </label>
            </div>
          </div>
        )}

        {/* Selected targeted list (Products) */}
        {(formData.target_type === "specific_products" || formData.promotion_type === "bundle") && (
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              {formData.promotion_type === "bundle" ? "Chọn các sản phẩm thuộc Combo" : "Chọn sản phẩm áp dụng"}
            </label>
            
            <div className="flex flex-col gap-2">
              <div className="grid gap-2 sm:grid-cols-3">
                {/* Search input */}
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Search className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    placeholder="Tìm theo tên sản phẩm..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs font-semibold text-slate-800 outline-none focus:border-[#12372d] shadow-sm"
                  />
                </div>

                {/* Category filter dropdown with tree hierarchy */}
                <div ref={categoryDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 outline-none focus:border-[#12372d] shadow-sm cursor-pointer"
                  >
                    <span className="truncate">
                      {filterCategory
                        ? allCategoriesQuery.data?.items.find((c: any) => String(c.id) === String(filterCategory))?.name || "Đã chọn"
                        : "Tất cả danh mục"}
                    </span>
                    <ChevronDown className="h-4 w-4 text-slate-400 ml-1.5 flex-shrink-0" />
                  </button>

                  {isCategoryDropdownOpen && (
                    <div className="absolute left-0 z-50 mt-1 max-h-60 w-64 overflow-y-auto rounded-xl border border-slate-100 bg-white p-2.5 shadow-xl ring-1 ring-black ring-opacity-5">
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setFilterCategory("");
                            setIsCategoryDropdownOpen(false);
                          }}
                          className={`flex w-full items-center px-2 py-1.5 text-xs rounded-lg transition-colors font-bold text-slate-700 hover:bg-slate-50 ${
                            filterCategory === "" ? "bg-[#e9f4f0] text-[#12372d]" : ""
                          }`}
                        >
                          Tất cả danh mục
                        </button>
                        <div className="border-t border-slate-100 my-1"></div>
                        <div className="space-y-0.5">
                          {categoryTree.map((node) => renderFilterCategoryNode(node))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Brand filter select */}
                <select
                  value={filterBrand}
                  onChange={(e) => setFilterBrand(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 outline-none focus:border-[#12372d] shadow-sm cursor-pointer"
                >
                  <option value="">Tất cả thương hiệu</option>
                  {allBrandsQuery.data?.map((br: any) => (
                    <option key={br.id} value={br.id}>
                      {br.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Hot selling products / suggestions tags */}
              {hotProducts.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 py-1">
                  <span className="text-[10px] font-black text-amber-600 uppercase tracking-wider flex items-center gap-0.5 mr-1">
                    🔥 Bán chạy:
                  </span>
                  {hotProducts.map((p) => {
                    const isAlreadySelected = selectedProducts.some((item) => item.id === p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={isAlreadySelected}
                        onClick={() => addProductTarget(p)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold transition-all ${
                          isAlreadySelected
                            ? "bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed"
                            : "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800"
                        }`}
                      >
                        {p.name} (+{p.sold_quantity})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Search/Filter Results Dropdown List */}
              {(productSearch.length > 1 || filterCategory !== "" || filterBrand !== "") && (
                <div className="relative">
                  {productsQuery.isLoading && (
                    <div className="absolute top-0 left-0 z-10 w-full rounded-xl border border-slate-100 bg-white p-3 text-center text-xs font-bold text-slate-400 shadow-lg">
                      Đang tải sản phẩm...
                    </div>
                  )}

                  {productsQuery.data && (
                    <div className="absolute top-0 left-0 z-10 w-full max-h-52 overflow-y-auto rounded-xl border border-slate-100 bg-white shadow-xl divide-y divide-slate-50">
                      {productsQuery.data.items.length > 0 ? (
                        productsQuery.data.items.map((p: any) => {
                          const isAlreadySelected = selectedProducts.some((item) => item.id === p.id);
                          return (
                            <div
                              key={p.id}
                              onClick={() => !isAlreadySelected && addProductTarget(p)}
                              className={`px-4 py-2.5 text-xs flex items-center justify-between transition-colors ${
                                isAlreadySelected 
                                  ? "bg-slate-50 text-slate-400 cursor-not-allowed" 
                                  : "cursor-pointer hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              <div className="flex flex-col">
                                <span className="font-extrabold">{p.name}</span>
                                <span className="text-[10px] text-slate-400 mt-0.5">
                                  SKU: {p.sku || "N/A"} • Danh mục: {p.category?.name || "Không"}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-right">
                                <span className="text-[10px] font-semibold text-slate-500">
                                  Tồn: {p.stock} | Đã bán: {p.sold_quantity}
                                </span>
                                <span className="font-bold text-slate-900">
                                  {p.price_retail?.toLocaleString()}đ
                                </span>
                                {isAlreadySelected && (
                                  <span className="rounded-full bg-emerald-50 p-0.5 text-emerald-600">
                                    <Check className="h-4.5 w-4.5" />
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-slate-400 text-xs font-medium">
                          Không tìm thấy sản phẩm nào khớp với bộ lọc.
                        </div>
                      )}
                      
                      {/* Close Results Button */}
                      <div className="p-1.5 bg-slate-50/50 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setProductSearch("");
                            setFilterCategory("");
                            setFilterBrand("");
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded px-2.5 py-1"
                        >
                          Đóng bảng kết quả
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {selectedProducts.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                {selectedProducts.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 rounded-lg bg-white border border-slate-100 px-3 py-2 text-xs">
                    <span className="font-bold text-slate-700 flex-1 line-clamp-1">{p.name}</span>
                    
                    {formData.promotion_type === "bundle" && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-400">Giá ưu đãi gói:</span>
                        <input
                          type="number"
                          value={p.extra_value || ""}
                          onChange={(e) => updateProductExtraValue(p.id, Number(e.target.value))}
                          placeholder="Nhập giá"
                          className="w-20 rounded-md border border-slate-200 p-1 text-[10px] font-bold text-indigo-600 text-center outline-none focus:border-indigo-400"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => removeProductTarget(p.id)}
                      className="text-slate-400 hover:text-rose-500 p-0.5 rounded"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[10px] text-slate-400 font-medium italic">Chưa chọn sản phẩm nào.</p>
            )}
          </div>
        )}

        {/* Selected targeted list (Categories) */}
        {formData.target_type === "specific_categories" && formData.promotion_type !== "bundle" && (
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Chọn danh mục áp dụng</label>
            
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 max-h-80 overflow-y-auto space-y-1 shadow-inner">
              {categoryTree.length > 0 ? (
                categoryTree.map((node) => renderTargetCategoryTreeRow(node))
              ) : (
                <p className="text-[11px] text-slate-400 font-medium italic">Không có danh mục nào.</p>
              )}
            </div>

            {selectedCategories.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center mr-1">
                  Đã chọn ({selectedCategories.length}):
                </span>
                {selectedCategories.map((c) => (
                  <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                    {c.name}
                    <button
                      type="button"
                      onClick={() => removeCategoryTarget(c.id)}
                      className="text-emerald-400 hover:text-emerald-600 rounded-full flex items-center justify-center"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[10px] text-slate-400 font-medium italic">Chưa chọn danh mục nào.</p>
            )}
          </div>
        )}
      </div>

      {/* FORM ACTIONS */}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-500 hover:bg-slate-50"
        >
          Hủy bỏ
        </button>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-[#12372d] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#18523f] disabled:opacity-50"
        >
          {loading ? "Đang lưu..." : isEdit ? "Cập nhật chiến dịch" : "Kích hoạt chiến dịch"}
        </button>
      </div>

    </form>
  );
}
