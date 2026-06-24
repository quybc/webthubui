export const cn = (...values: Array<string | undefined | null | false>) => {
  return values.filter(Boolean).join(" ");
};

/**
 * Chuyển đổi đường dẫn ảnh từ backend (relative /uploads/...) sang URL đầy đủ.
 * Nếu đã là URL tuyệt đối (http/https) thì giữ nguyên.
 */
export const resolveApiImageUrl = (value: unknown): string => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
  const normalized = raw.replace(/\\/g, "/");
  return normalized.startsWith("/") ? `${base}${normalized}` : `${base}/${normalized}`;
};
