import type { ApiResponse } from "@/types";
import type { Category } from "../types/category.types";

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

/**
 * Chuẩn hóa slug: bỏ dấu, thay khoảng trắng bằng gạch ngang.
 * Đảm bảo slug từ URL luôn khớp với slug được lưu trong DB.
 * Ví dụ: "Mỹ Phẩm" → "my-pham", "my phẩm" → "my-pham"
 */
const normalizeSlug = (text: string): string =>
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

/**
 * Lấy toàn bộ cây danh mục (dùng cho server-side fetch)
 */
export const getCategoryTree = async (): Promise<Category[]> => {
  const res = await fetch(`${apiBaseUrl}/api/categories/tree`, { cache: "no-store" });
  if (!res.ok) return [];
  const payload = (await res.json()) as ApiResponse<Category[]>;
  return payload.success ? (payload.data ?? []) : [];
};

/**
 * Tìm một category theo slug bằng cách duyệt qua category tree.
 * Tự động normalize slug đầu vào để khớp với slug trong DB.
 */
export const getCategoryBySlug = async (slug: string): Promise<Category | null> => {
  const normalized = normalizeSlug(slug);
  const tree = await getCategoryTree();

  const findInTree = (nodes: Category[]): Category | null => {
    for (const node of nodes) {
      if (normalizeSlug(node.slug) === normalized) return node;
      if (node.children?.length) {
        const found = findInTree(node.children);
        if (found) return found;
      }
    }
    return null;
  };

  return findInTree(tree);
};

