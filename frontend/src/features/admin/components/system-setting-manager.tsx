"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getSystemSettings, updateSystemSettings, generateAiReviews } from "../api/admin.api";
import { Save, Bell, AlertCircle, Sparkles, MessageSquare, RefreshCw, Plus, Trash2 } from "lucide-react";

export default function SystemSettingManager() {
  const qc = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const [content, setContent] = useState("");
  const [reviewEnabled, setReviewEnabled] = useState(true);
  const [reviewCount, setReviewCount] = useState(3);
  const [aiCount, setAiCount] = useState(3);
  const [reviewsList, setReviewsList] = useState<any[]>([]);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiSuccess, setAiSuccess] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [freeshipTitle, setFreeshipTitle] = useState("Ưu đãi freeship toàn quốc");
  const [freeshipSubtitle, setFreeshipSubtitle] = useState("Đơn từ 399.000đ - Áp dụng cho tất cả ngành hàng.");
  const [freeshipEnabled, setFreeshipEnabled] = useState(true);
  const [primaryColor, setPrimaryColor] = useState("#1f6a52");

  const { data: settings, isLoading, error } = useQuery({
    queryKey: ["admin-system-settings"],
    queryFn: getSystemSettings,
  });

  useEffect(() => {
    if (settings) {
      setEnabled(settings.NOTIFICATION_ENABLED === "true");
      setContent(settings.NOTIFICATION_CONTENT || "");
      setReviewEnabled(settings.REVIEW_ENABLED !== "false");
      setReviewCount(Number(settings.REVIEW_COUNT || 3));
      setFreeshipTitle(settings.FREESHIP_TITLE || "Ưu đãi freeship toàn quốc");
      setFreeshipSubtitle(settings.FREESHIP_SUBTITLE || "Đơn từ 399.000đ - Áp dụng cho tất cả ngành hàng.");
      setFreeshipEnabled(settings.FREESHIP_ENABLED !== "false");
      setPrimaryColor(settings.THEME_PRIMARY_COLOR || "#1f6a52");

      // Parse AI reviews list
      if (settings.AI_GENERATED_REVIEWS) {
        try {
          const parsed = JSON.parse(settings.AI_GENERATED_REVIEWS);
          if (Array.isArray(parsed)) {
            setReviewsList(parsed);
          }
        } catch {
          setReviewsList([]);
        }
      } else {
        setReviewsList([]);
      }
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: async (payload: Record<string, string>) => updateSystemSettings(payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-system-settings"] });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    },
  });

  const aiGenMutation = useMutation({
    mutationFn: async (count: number) => generateAiReviews(count),
    onMutate: () => {
      setAiGenerating(true);
      setAiSuccess(false);
    },
    onSuccess: async () => {
      setAiGenerating(false);
      setAiSuccess(true);
      await qc.invalidateQueries({ queryKey: ["admin-system-settings"] });
      setTimeout(() => setAiSuccess(false), 3000);
    },
    onError: (err) => {
      setAiGenerating(false);
      alert("Lỗi khi tạo review bằng AI: " + (err as Error).message);
    }
  });

  const handleReviewChange = (index: number, field: string, value: any) => {
    setReviewsList((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r))
    );
  };

  const handleAddReview = () => {
    const newId = reviewsList.length > 0 ? Math.max(...reviewsList.map((r) => r.id)) + 1 : 1;
    setReviewsList((prev) => [
      ...prev,
      { id: newId, name: "Khách hàng mới", rating: 5, content: "Nội dung đánh giá mới..." },
    ]);
  };

  const handleDeleteReview = (index: number) => {
    setReviewsList((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({
      NOTIFICATION_ENABLED: String(enabled),
      NOTIFICATION_CONTENT: content.trim(),
      REVIEW_ENABLED: String(reviewEnabled),
      REVIEW_COUNT: String(reviewCount),
      AI_GENERATED_REVIEWS: JSON.stringify(reviewsList),
      FREESHIP_TITLE: freeshipTitle.trim(),
      FREESHIP_SUBTITLE: freeshipSubtitle.trim(),
      FREESHIP_ENABLED: String(freeshipEnabled),
      THEME_PRIMARY_COLOR: primaryColor,
    });
  };

  if (isLoading) {
    return (
      <div className="py-8 text-center text-sm text-slate-400">
        Đang tải cấu hình hệ thống...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-600">
        <AlertCircle className="h-5 w-5" />
        <span>Lỗi khi tải cấu hình: {(error as Error).message}</span>
      </div>
    );
  }

  return (
    <article className="space-y-6 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-xl font-bold text-[#12372d] flex items-center gap-2">
          <Bell className="h-5 w-5 text-emerald-600" />
          Cài đặt thông báo hệ thống (Popup)
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Cấu hình hiển thị hộp thoại thông báo quảng cáo, chương trình khuyến mãi khẩn cấp khi khách truy cập website.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Toggle Switch */}
        <div className="flex items-center justify-between rounded-xl bg-slate-50/50 p-4 border border-slate-100">
          <div className="space-y-0.5">
            <label className="text-sm font-bold text-slate-800 cursor-pointer select-none" htmlFor="toggle-notification">
              Kích hoạt Popup thông báo
            </label>
            <p className="text-xs text-slate-400">
              Bật hoặc tắt việc hiển thị popup giữa màn hình cho khách hàng khi vô website.
            </p>
          </div>
          <button
            type="button"
            id="toggle-notification"
            onClick={() => setEnabled(!enabled)}
            className={`relative inline-flex h-6.5 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out outline-none ${
              enabled ? "bg-emerald-600" : "bg-slate-200"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                enabled ? "translate-x-5.5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Content input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
            Nội dung hiển thị thông báo *
          </label>
          <textarea
            required
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nhập nội dung quảng cáo hoặc thông báo (hỗ trợ nhập văn bản thuần hoặc mã HTML cơ bản)..."
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium outline-none focus:border-[#12372d] focus:ring-2 focus:ring-[#e9f4f0]"
          />
        </div>
        {/* Review Settings Section */}
        <div className="border-t border-slate-100 pt-5 mt-5">
          <div className="flex items-center gap-2 mb-4">
            <MessageSquare className="h-5 w-5 text-emerald-600" />
            <h3 className="text-sm font-black text-slate-800">Cài đặt Review khách hàng (Trang chủ)</h3>
          </div>
          
          <div className="space-y-4">
            {/* Toggle Switch Review */}
            <div className="flex items-center justify-between rounded-xl bg-slate-50/50 p-4 border border-slate-100">
              <div className="space-y-0.5">
                <label className="text-sm font-bold text-slate-800 cursor-pointer select-none" htmlFor="toggle-review">
                  Hiển thị mục Review trên trang chủ
                </label>
                <p className="text-xs text-slate-400">
                  Bật hoặc tắt hoàn toàn khối "Review khách hàng" ở chân trang chủ.
                </p>
              </div>
              <button
                type="button"
                id="toggle-review"
                onClick={() => setReviewEnabled(!reviewEnabled)}
                className={`relative inline-flex h-6.5 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out outline-none ${
                  reviewEnabled ? "bg-emerald-600" : "bg-slate-200"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    reviewEnabled ? "translate-x-5.5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Review Count Selection */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                Số lượng review hiển thị trên trang chủ
              </label>
              <select
                value={reviewCount}
                onChange={(e) => setReviewCount(Number(e.target.value))}
                className="w-full md:w-64 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-[#12372d] cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <option key={num} value={num}>
                    {num} đánh giá
                  </option>
                ))}
              </select>
            </div>

            {/* AI Reviews Generation Tool */}
            <div className="rounded-2xl border border-slate-100 bg-[#e9f4f0]/30 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-emerald-500 p-1.5 text-white">
                  <RefreshCw className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-[#12372d]">Trình tạo đánh giá bằng trí tuệ nhân tạo (AI)</h4>
                  <p className="text-[10px] text-slate-500 leading-normal font-semibold">
                    Sử dụng Gemini AI để tự sinh nội dung review khách hàng bằng tiếng Việt cực kỳ thực tế và lưu trữ vào hệ thống.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">Số lượng tạo:</span>
                  <select
                    value={aiCount}
                    onChange={(e) => setAiCount(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-[#12372d] bg-white cursor-pointer"
                  >
                    {[3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                      <option key={num} value={num}>
                        {num} người
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={() => aiGenMutation.mutate(aiCount)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-bold text-white shadow-sm transition disabled:opacity-50"
                >
                  {aiGenerating ? (
                    <>
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border border-white border-t-transparent" />
                      <span>Đang xử lý bằng AI...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>TỰ ĐỘNG VIẾT ĐÁNH GIÁ BẰNG AI</span>
                    </>
                  )}
                </button>

                {aiSuccess && (
                  <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 animate-pulse">
                    <Sparkles className="h-3.5 w-3.5 fill-current" />
                    Đã cập nhật review AI thành công!
                  </span>
                )}
              </div>
            </div>

            {/* Reviews List Editor */}
            <div className="space-y-3 mt-4 border border-slate-100 bg-[#fafafa]/50 rounded-2xl p-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-black text-slate-600 uppercase tracking-wider">
                  Danh sách đánh giá hiện tại ({reviewsList.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddReview}
                  className="text-xs font-bold text-[#1f6a52] hover:text-[#12372d] flex items-center gap-1 cursor-pointer bg-white border border-slate-200 rounded-lg px-2.5 py-1 transition shadow-sm"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm đánh giá thủ công
                </button>
              </div>

              {reviewsList.length === 0 ? (
                <div className="text-center py-6 text-xs font-semibold text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
                  Chưa có đánh giá nào. Bấm nút "TỰ ĐỘNG VIẾT ĐÁNH GIÁ BẰNG AI" hoặc tự thêm thủ công.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 max-h-[350px] overflow-y-auto pr-1">
                  {reviewsList.map((review, idx) => (
                    <div key={review.id || idx} className="rounded-xl border border-slate-200/60 bg-white p-3.5 shadow-sm space-y-2.5 relative group hover:border-emerald-500/40 hover:shadow transition">
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(idx)}
                        className="absolute top-3 right-3 text-slate-300 hover:text-rose-500 transition-colors cursor-pointer"
                        title="Xóa đánh giá này"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>

                      <div className="grid gap-3 grid-cols-2">
                        {/* Name Input */}
                        <div>
                          <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">
                            Tên khách hàng
                          </label>
                          <input
                            type="text"
                            required
                            value={review.name}
                            onChange={(e) => handleReviewChange(idx, "name", e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-[#12372d]"
                          />
                        </div>

                        {/* Rating Input */}
                        <div className="pr-6">
                          <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">
                            Số sao
                          </label>
                          <select
                            value={review.rating}
                            onChange={(e) => handleReviewChange(idx, "rating", Number(e.target.value))}
                            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-[#12372d] cursor-pointer"
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <option key={star} value={star}>
                                {"★".repeat(star)} ({star} sao)
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Content Input */}
                      <div>
                        <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">
                          Nội dung đánh giá
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={review.content}
                          onChange={(e) => handleReviewChange(idx, "content", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 outline-none focus:border-[#12372d]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Freeship Offer Settings Section */}
        <div className="border-t border-slate-100 pt-5 mt-5">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="h-5 w-5 text-emerald-600 rotate-12" />
            <h3 className="text-sm font-black text-slate-800">Cài đặt banner ưu đãi Freeship (Trang chủ)</h3>
          </div>
          
          <div className="space-y-4">
            {/* Toggle Switch Freeship */}
            <div className="flex items-center justify-between rounded-xl bg-slate-50/50 p-4 border border-slate-100">
              <div className="space-y-0.5">
                <label className="text-sm font-bold text-slate-800 cursor-pointer select-none" htmlFor="toggle-freeship">
                  Hiển thị banner Freeship trên trang chủ
                </label>
                <p className="text-xs text-slate-400">
                  Bật hoặc tắt hoàn toàn khối banner quảng cáo Freeship nằm gần cuối trang chủ.
                </p>
              </div>
              <button
                type="button"
                id="toggle-freeship"
                onClick={() => setFreeshipEnabled(!freeshipEnabled)}
                className={`relative inline-flex h-6.5 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out outline-none ${
                  freeshipEnabled ? "bg-emerald-600" : "bg-slate-200"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    freeshipEnabled ? "translate-x-5.5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Tiêu đề banner Freeship *
                </label>
                <input
                  type="text"
                  required
                  value={freeshipTitle}
                  onChange={(e) => setFreeshipTitle(e.target.value)}
                  placeholder="Nhập tiêu đề ưu đãi..."
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-[#12372d]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Nội dung chi tiết (Mô tả) *
                </label>
                <input
                  type="text"
                  required
                  value={freeshipSubtitle}
                  onChange={(e) => setFreeshipSubtitle(e.target.value)}
                  placeholder="Ví dụ: Đơn từ 399.000đ - Áp dụng cho tất cả ngành hàng..."
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-[#12372d]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Theme Color Settings Section */}
        <div className="border-t border-slate-100 pt-5 mt-5">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="h-5 w-5 text-emerald-600" />
            <h3 className="text-sm font-black text-slate-800">Cài đặt màu sắc chủ đạo (Website Theme)</h3>
          </div>
          
          <div className="rounded-xl bg-slate-50/50 p-4 border border-slate-100">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-bold text-slate-800">Màu chủ đạo chính (Primary Color)</label>
                <p className="text-xs text-slate-400">
                  Lựa chọn tông màu chính cho toàn bộ website (nút bấm, tiêu đề, menu...). Các tông màu phụ (nền, chữ, đường viền) sẽ tự động được điều chỉnh thông minh để giữ bố cục hài hòa.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-20 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                />
                <input
                  type="text"
                  value={primaryColor.toUpperCase()}
                  onChange={(e) => {
                    if (e.target.value.startsWith("#") && e.target.value.length <= 7) {
                      setPrimaryColor(e.target.value);
                    }
                  }}
                  placeholder="#1F6A52"
                  className="w-28 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-[#12372d]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Save button and status message */}
        <div className="flex items-center gap-4 pt-4 border-t border-slate-100">
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="flex items-center gap-2 rounded-xl bg-[#12372d] hover:bg-[#1f6a52] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {updateMutation.isPending ? "Đang lưu..." : "Lưu cài đặt"}
          </button>

          {saveSuccess && (
            <span className="text-sm font-semibold text-emerald-600 flex items-center gap-1 animate-in fade-in duration-200">
              <Sparkles className="h-4 w-4 fill-current" />
              Lưu cấu hình hệ thống thành công!
            </span>
          )}

          {updateMutation.isError && (
            <span className="text-sm font-semibold text-rose-600">
              ❌ Lỗi khi lưu: {(updateMutation.error as Error).message}
            </span>
          )}
        </div>
      </form>
    </article>
  );
}
