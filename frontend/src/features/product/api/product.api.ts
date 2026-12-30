import type { ApiResponse } from "@/types";
import type { ProductItem, ProductListResult } from "../types/product.types";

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

const resolveProductImageUrl = (value: unknown) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  const normalized = raw.replace(/\\/g, "/");
  if (normalized.startsWith("/")) return `${apiBaseUrl}${normalized}`;
  return `${apiBaseUrl}/${normalized}`;
};

export const mapApiProductToProductItem = (item: Record<string, unknown>): ProductItem => {
  const id = Number(item.id || 0);
  const name = String(item.name || "Sản phẩm");
  const slug = toSlug(name);
  const priceRetail = Number(item.price_retail ?? item.price ?? 0);
  const priceWholesale = Number(item.price_wholesale ?? priceRetail);
  const baseRetailPrice = Number(item.base_price || priceRetail);
  const finalPrice = Number(item.price || baseRetailPrice);
  const imageFromApi = Array.isArray(item.images) ? resolveProductImageUrl(item.images[0]) : "";
  const coverImageFromApi = resolveProductImageUrl(item.cover_image);
  const imagesFromApi = Array.isArray(item.images)
    ? item.images.map((img: any) => resolveProductImageUrl(img))
    : [];
  const categoryObj = (item.category || {}) as { name?: string };

  let parsedVariants: ProductItem["variants"] = [];
  if (typeof item.variants === "string" && item.variants.trim()) {
    try {
      const raw = JSON.parse(item.variants);
      if (Array.isArray(raw)) {
        parsedVariants = raw
          .filter((g) => g && g.name && Array.isArray(g.options))
          .map((g) => ({
            name: String(g.name),
            options: g.options.map((o: unknown) => String(o)),
            ...(g.images && typeof g.images === "object"
              ? {
                  images: Object.fromEntries(
                    Object.entries(g.images).map(([k, v]) => [k, resolveProductImageUrl(v)]),
                  ),
                }
              : {}),
          }));
      }
    } catch {
      parsedVariants = [];
    }
  } else if (Array.isArray(item.variants)) {
    parsedVariants = item.variants;
  }

  const productVariants: ProductItem["product_variants"] = Array.isArray(item.product_variants)
    ? item.product_variants.map((pv: Record<string, unknown>) => ({
        id: Number(pv.id || 0),
        product_id: Number(pv.product_id || id),
        sku: pv.sku ? String(pv.sku) : null,
        option_values: Array.isArray(pv.option_values) ? pv.option_values.map(String) : [],
        retail_price: Number(pv.retail_price || 0),
        stock: Number(pv.stock || 0),
        image_url: pv.image_url ? resolveProductImageUrl(pv.image_url) : null,
        is_active: pv.is_active !== false,
      }))
    : [];

  return {
    id,
    slug: slug || `san-pham-${id}`,
    name,
    description: String(item.description || ""),
    content: item.content ? String(item.content) : null,
    image: coverImageFromApi || imageFromApi || "/file.svg",
    price: baseRetailPrice,
    price_retail: priceRetail,
    price_wholesale: priceWholesale,
    is_flash_sale: Boolean(item.is_flash_sale),
    flash_sale_percent: Number(item.flash_sale_percent || 0),
    apply_for_wholesale: item.apply_for_wholesale !== undefined ? Boolean(item.apply_for_wholesale) : true,
    apply_for_retail: item.apply_for_retail !== undefined ? Boolean(item.apply_for_retail) : true,
    salePrice: finalPrice < baseRetailPrice ? finalPrice : undefined,
    rating: 4.8,
    sold: Number(item.sold_quantity ?? 0),
    stock: Number(item.stock ?? 0),
    wishlist_count: Number(item.wishlist_count ?? 0),
    brand: String(item.brand || "Thu Bùi"),
    category: String(categoryObj.name || "Mỹ phẩm"),
    images: imagesFromApi.length > 0 ? imagesFromApi : [coverImageFromApi || imageFromApi || "/file.svg"],
    variants: parsedVariants,
    combo_rules: Array.isArray(item.combo_rules)
      ? item.combo_rules.map((c: Record<string, unknown>) => ({
          min_qty: Number(c.min_qty || 2),
          discount_percent: Number(c.discount_percent || 10),
          label: String(c.label || `Combo ${c.min_qty} giảm ${c.discount_percent}%`),
        }))
      : [],
    product_variants: productVariants,
  };
};

type ProductListPayload = {
  items?: Array<Record<string, unknown>>;
  pagination?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
};

type ProductDetailPayload = Record<string, unknown>;

export const extractProductIdFromSlug = (slug: string) => {
  const raw = String(slug || "").trim();
  if (!raw) return null;
  const match = raw.match(/^(\d+)/);
  if (!match) return null;
  const parsed = Number(match[1]);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
};

export const listPublicProducts = async (query: {
  page?: number;
  limit?: number;
  search?: string;
  category_id?: number;
  category_ids?: number[];
  brand_id?: number;
  brand_ids?: number[];
  min_price?: number;
  max_price?: number;
  is_flash_sale?: boolean;
  sort_by?: string;
}): Promise<ProductListResult> => {
  const page = query.page || 1;
  const limit = query.limit || 12;
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  if (query.search) params.set("search", query.search);
  if (query.category_ids && query.category_ids.length > 0) {
    query.category_ids.forEach((id) => params.append("category_ids[]", String(id)));
  } else if (query.category_id) {
    params.set("category_id", String(query.category_id));
  }
  if (query.brand_ids && query.brand_ids.length > 0) {
    query.brand_ids.forEach((id) => params.append("brand_ids[]", String(id)));
  } else if (query.brand_id) {
    params.set("brand_id", String(query.brand_id));
  }
  if (query.min_price !== undefined) params.set("min_price", String(query.min_price));
  if (query.max_price !== undefined) params.set("max_price", String(query.max_price));
  if (query.is_flash_sale !== undefined) params.set("is_flash_sale", query.is_flash_sale ? "1" : "0");
  if (query.sort_by) params.set("sort_by", query.sort_by);

  const res = await fetch(`${apiBaseUrl}/api/products?${params.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    return {
      items: [],
      pagination: { page, limit, total: 0, totalPages: 1 },
    };
  }

  const payload = (await res.json()) as ApiResponse<ProductListPayload>;
  if (!payload.success) {
    return {
      items: [],
      pagination: { page, limit, total: 0, totalPages: 1 },
    };
  }

  const items = (payload.data?.items || []).map(mapApiProductToProductItem);
  const pagination = payload.data?.pagination;

  return {
    items,
    pagination: {
      page: Number(pagination?.page || page),
      limit: Number(pagination?.limit || limit),
      total: Number(pagination?.total || items.length),
      totalPages: Number(pagination?.totalPages || 1),
    },
  };
};

export const getPublicProductBySlugOrId = async (slugOrId: string | number) => {
  const res = await fetch(`${apiBaseUrl}/api/products/${slugOrId}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    return {
      product: null as ProductItem | null,
      message: "Không tìm thấy sản phẩm",
    };
  }

  const payload = (await res.json()) as ApiResponse<ProductDetailPayload>;
  if (!payload.success || !payload.data) {
    return {
      product: null as ProductItem | null,
      message: payload.message || "Không thể tải chi tiết sản phẩm",
    };
  }

  return {
    product: mapApiProductToProductItem(payload.data),
    message: "",
  };
};
