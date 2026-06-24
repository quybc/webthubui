import type { BannerItem } from "@/features/admin/types/admin.types";

export const MAX_BANNER_ITEMS = 5;
export const MAX_BANNER_FILE_SIZE_BYTES = 300 * 1024 * 1024; // 300MB
export const ALLOWED_BANNER_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime"
] as const;
export const MIN_BANNER_WIDTH = 0;
export const MIN_BANNER_HEIGHT = 0;

export const validateBannerFilesBasic = (existingCount: number, files: File[]) => {
  if (existingCount + files.length > MAX_BANNER_ITEMS) {
    return `Tối đa ${MAX_BANNER_ITEMS} banner`;
  }
  for (const file of files) {
    if (!ALLOWED_BANNER_MIME_TYPES.includes(file.type as (typeof ALLOWED_BANNER_MIME_TYPES)[number])) {
      return "Chỉ chấp nhận ảnh JPEG, PNG, WebP hoặc Video MP4, WebM, MOV";
    }
    if (file.size > MAX_BANNER_FILE_SIZE_BYTES) {
      return "Mỗi banner tối đa 300MB";
    }
  }
  return "";
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const validateBannerImageResolution = async (_file: File) => {
  // Không giới hạn kích thước ảnh — chấp nhận mọi độ phân giải
  return "";
};

export const selectVisibleBanners = (items: BannerItem[]) =>
  items
    .filter((item) => item.is_active)
    .sort((a, b) => a.order_index - b.order_index)
    .slice(0, MAX_BANNER_ITEMS);

export const isVideoUrl = (url: string): boolean => {
  if (!url) return false;
  const videoExtensions = [".mp4", ".webm", ".ogg", ".mov", ".m4v"];
  const cleanUrl = url.split("?")[0];
  return videoExtensions.some((ext) => cleanUrl.toLowerCase().endsWith(ext));
};

export const nextBannerIndex = (current: number, total: number) =>
  total <= 0 ? 0 : (current + 1) % total;

export const prevBannerIndex = (current: number, total: number) =>
  total <= 0 ? 0 : (current - 1 + total) % total;
