"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteAdminBanner,
  listAdminBanners,
  updateAdminBanner,
  uploadAdminBanners,
} from "../api/admin.api";
import {
  MAX_BANNER_ITEMS,
  validateBannerFilesBasic,
  validateBannerImageResolution,
  isVideoUrl,
} from "@/features/banner/banner.contract";
import { resolveApiImageUrl } from "@/lib/utils";
import type { BannerItem } from "../types/admin.types";

function BannerItemCard({
  item,
  onDelete,
  onUpdate,
}: {
  item: BannerItem;
  onDelete: (id: number) => void;
  onUpdate: (id: number, payload: Partial<BannerItem>) => Promise<void>;
}) {
  const [title, setTitle] = useState(item.title || "");
  const [subtitle, setSubtitle] = useState(item.subtitle || "");
  const [ctaText, setCtaText] = useState(item.cta_text || "");
  const [ctaLink, setCtaLink] = useState(item.cta_link || "");
  const [orderIndex, setOrderIndex] = useState(item.order_index);
  const [isActive, setIsActive] = useState(item.is_active);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Sync state with incoming database query updates
  useEffect(() => {
    setTitle(item.title || "");
    setSubtitle(item.subtitle || "");
    setCtaText(item.cta_text || "");
    setCtaLink(item.cta_link || "");
    setOrderIndex(item.order_index);
    setIsActive(item.is_active);
  }, [item]);

  const hasChanges = useMemo(() => {
    return (
      title !== (item.title || "") ||
      subtitle !== (item.subtitle || "") ||
      ctaText !== (item.cta_text || "") ||
      ctaLink !== (item.cta_link || "") ||
      orderIndex !== item.order_index ||
      isActive !== item.is_active
    );
  }, [item, title, subtitle, ctaText, ctaLink, orderIndex, isActive]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onUpdate(item.id, {
        title,
        subtitle,
        cta_text: ctaText,
        cta_link: ctaLink,
        order_index: Number(orderIndex),
        is_active: isActive,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error(err);
      alert("Lỗi khi lưu banner: " + (err as Error).message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-[#dbe7e4] bg-white p-5 shadow-sm transition hover:shadow-md lg:flex-row">
      {/* Media Preview Column */}
      <div className="relative flex aspect-[3/1] w-full items-center justify-center overflow-hidden rounded-xl bg-[#f7faf9] lg:w-[320px] lg:shrink-0 lg:self-start">
        {isVideoUrl(item.image_url) ? (
          <video
            src={resolveApiImageUrl(item.image_url)}
            muted
            autoPlay
            loop
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <img
            src={resolveApiImageUrl(item.image_url)}
            alt={item.title || "banner"}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
        )}
      </div>

      {/* Editing Form Column */}
      <div className="flex flex-1 flex-col justify-between gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#12372d]">Tiêu đề banner</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#dbe7e4] bg-white px-3 py-1.5 text-sm text-[#12372d] outline-none focus:border-[#1f6a52]"
              placeholder="Nhập tiêu đề chính..."
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#12372d]">Phụ đề (Subtitle)</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#dbe7e4] bg-white px-3 py-1.5 text-sm text-[#12372d] outline-none focus:border-[#1f6a52]"
              placeholder="Nhập phụ đề ngắn..."
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#12372d]">Nhãn nút bấm (CTA Text)</label>
            <input
              type="text"
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#dbe7e4] bg-white px-3 py-1.5 text-sm text-[#12372d] outline-none focus:border-[#1f6a52]"
              placeholder="Ví dụ: Mua ngay, Xem chi tiết..."
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#12372d]">Đường dẫn liên kết (CTA Link)</label>
            <input
              type="text"
              value={ctaLink}
              onChange={(e) => setCtaLink(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#dbe7e4] bg-white px-3 py-1.5 text-sm text-[#12372d] outline-none focus:border-[#1f6a52]"
              placeholder="Ví dụ: /category/my-pham..."
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#12372d]">Thứ tự sắp xếp</label>
            <input
              type="number"
              value={orderIndex}
              onChange={(e) => setOrderIndex(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#dbe7e4] bg-white px-3 py-1.5 text-sm text-[#12372d] outline-none focus:border-[#1f6a52]"
              min={0}
            />
          </div>

          <div className="flex items-center gap-2 pt-6">
            <input
              type="checkbox"
              id={`isActive-${item.id}`}
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#dbe7e4] text-[#1f6a52] focus:ring-[#1f6a52] cursor-pointer"
            />
            <label htmlFor={`isActive-${item.id}`} className="text-sm font-semibold text-[#12372d] cursor-pointer select-none">
              Hoạt động (Hiển thị)
            </label>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 border-t border-[#f0f4f3] pt-3">
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="rounded-full bg-red-50 px-4 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-100"
          >
            Xóa banner
          </button>
          
          <button
            type="button"
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
            className={`rounded-full px-5 py-1.5 text-xs font-bold text-white transition ${
              hasChanges 
                ? "bg-[#1f6a52] hover:bg-[#154b3a]" 
                : "bg-gray-200 text-gray-400 cursor-not-allowed"
            }`}
          >
            {isSaving ? "Đang lưu..." : saveSuccess ? "Đã lưu ✓" : "Lưu thay đổi"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BannerManager() {
  const qc = useQueryClient();
  const [uploadError, setUploadError] = useState("");

  const bannersQuery = useQuery({
    queryKey: ["admin-banners"],
    queryFn: listAdminBanners,
  });

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => uploadAdminBanners(files),
    onSuccess: async () => {
      setUploadError("");
      await qc.invalidateQueries({ queryKey: ["admin-banners"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAdminBanner(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-banners"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<BannerItem> }) =>
      updateAdminBanner(id, payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-banners"] });
    },
  });

  const handleUpdate = async (id: number, payload: Partial<BannerItem>) => {
    await updateMutation.mutateAsync({ id, payload });
  };

  const banners = bannersQuery.data || [];
  const activeCount = useMemo(() => banners.filter((item) => item.is_active).length, [banners]);

  const handleUpload = async (list: FileList | null) => {
    if (!list) return;
    const files = Array.from(list);
    const basicError = validateBannerFilesBasic(activeCount, files);
    if (basicError) {
      setUploadError(basicError);
      return;
    }
    for (const file of files) {
      const dimError = await validateBannerImageResolution(file);
      if (dimError) {
        setUploadError(dimError);
        return;
      }
    }
    uploadMutation.mutate(files);
  };

  return (
    <article className="space-y-4 rounded-2xl border border-[#dbe7e4] bg-white p-6">
      <div className="flex items-center justify-between gap-3 border-b border-[#f0f4f3] pb-4">
        <div>
          <h2 className="text-xl font-bold text-[#12372d]">Quản lý banner trang chủ</h2>
          <p className="text-xs text-[#48625b]">Tối đa {MAX_BANNER_ITEMS} banner • Ảnh/Video (JPEG/PNG/WebP/MP4/MOV) • Tối đa 300MB • Tỷ lệ tối ưu 3:1 (VD: 1500x500px, 1920x640px)</p>
        </div>
        <label className="cursor-pointer rounded-full bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#154b3a] transition">
          Upload banner
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/ogg,video/quicktime"
            multiple
            className="hidden"
            onChange={(event) => void handleUpload(event.target.files)}
          />
        </label>
      </div>

      {uploadError ? <p className="text-sm text-red-600 font-medium">{uploadError}</p> : null}
      {(uploadMutation.error as Error | null)?.message ? (
        <p className="text-sm text-red-600 font-medium">{(uploadMutation.error as Error).message}</p>
      ) : null}

      {!banners.length ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#dbe7e4] bg-gray-50/50 py-10 text-center">
          <p className="text-sm text-[#48625b]">Chưa có banner nào được tạo.</p>
          <p className="text-xs text-gray-400 mt-1">Hãy tải ảnh hoặc video banner lên bằng nút "Upload banner" ở góc trên.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {banners.map((item) => (
            <BannerItemCard
              key={item.id}
              item={item}
              onDelete={(id) => {
                if (confirm("Bạn có chắc chắn muốn xóa banner này?")) {
                  deleteMutation.mutate(id);
                }
              }}
              onUpdate={handleUpdate}
            />
          ))}
        </div>
      )}
    </article>
  );
}
