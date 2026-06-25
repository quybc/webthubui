"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getSystemSettings, updateSystemSettings, generateAiReviews, uploadFavicon } from "../api/admin.api";
import { Save, Bell, AlertCircle, Sparkles, MessageSquare, RefreshCw, Plus, Trash2, UploadCloud, Globe, Link } from "lucide-react";

export default function SystemSettingManager({ activeTab }: { activeTab: "notifications" | "reviews" | "theme" | "footer" }) {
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

  // Footer & Favicon settings
  const [footerColaTitle, setFooterColaTitle] = useState("SHOP THU BÙI");
  const [footerColaDesc, setFooterColaDesc] = useState("Chuyên mỹ phẩm và đồ gia dụng chính hãng, ưu đãi mỗi ngày.");
  const [footerColaBadges, setFooterColaBadges] = useState("Chính hãng, Freeship, Đổi trả 7 ngày");
  const [footerColbTitle, setFooterColbTitle] = useState("Chính sách");
  const [footerColbContent, setFooterColbContent] = useState("Chính sách đổi trả\nChính sách vận chuyển\nChính sách bảo mật");
  const [footerColcTitle, setFooterColcTitle] = useState("Liên hệ");
  const [footerColcContent, setFooterColcContent] = useState("Hotline: 0900 123 456\nEmail: hello@shopthubui.vn\nĐịa chỉ: TP. Hồ Chí Minh");
  const [footerColdTitle, setFooterColdTitle] = useState("Mạng xã hội");
  const [socialFbLink, setSocialFbLink] = useState("");
  const [socialIgLink, setSocialIgLink] = useState("");
  const [socialTtLink, setSocialTtLink] = useState("");
  const [socialZlLink, setSocialZlLink] = useState("");
  const [footerCopyright, setFooterCopyright] = useState("© {year} SHOP THU BÙI. All rights reserved.");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [uploadingFavicon, setUploadingFavicon] = useState(false);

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

      // Footer & Favicon settings
      if (settings.FOOTER_COLA_TITLE !== undefined) setFooterColaTitle(settings.FOOTER_COLA_TITLE);
      if (settings.FOOTER_COLA_DESC !== undefined) setFooterColaDesc(settings.FOOTER_COLA_DESC);
      if (settings.FOOTER_COLA_BADGES !== undefined) setFooterColaBadges(settings.FOOTER_COLA_BADGES);
      if (settings.FOOTER_COLB_TITLE !== undefined) setFooterColbTitle(settings.FOOTER_COLB_TITLE);
      if (settings.FOOTER_COLB_CONTENT !== undefined) setFooterColbContent(settings.FOOTER_COLB_CONTENT);
      if (settings.FOOTER_COLC_TITLE !== undefined) setFooterColcTitle(settings.FOOTER_COLC_TITLE);
      if (settings.FOOTER_COLC_CONTENT !== undefined) setFooterColcContent(settings.FOOTER_COLC_CONTENT);
      if (settings.FOOTER_COLD_TITLE !== undefined) setFooterColdTitle(settings.FOOTER_COLD_TITLE);
      if (settings.SOCIAL_FB_LINK !== undefined) setSocialFbLink(settings.SOCIAL_FB_LINK);
      if (settings.SOCIAL_IG_LINK !== undefined) setSocialIgLink(settings.SOCIAL_IG_LINK);
      if (settings.SOCIAL_TT_LINK !== undefined) setSocialTtLink(settings.SOCIAL_TT_LINK);
      if (settings.SOCIAL_ZL_LINK !== undefined) setSocialZlLink(settings.SOCIAL_ZL_LINK);
      if (settings.FOOTER_COPYRIGHT !== undefined) setFooterCopyright(settings.FOOTER_COPYRIGHT);
      if (settings.FAVICON_URL !== undefined) setFaviconUrl(settings.FAVICON_URL);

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

  const handleFaviconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingFavicon(true);
      const res = await uploadFavicon(file);
      setFaviconUrl(res.url);
      alert("Tải lên favicon thành công!");
    } catch (err) {
      alert("Lỗi tải favicon: " + (err as Error).message);
    } finally {
      setUploadingFavicon(false);
    }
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
      FOOTER_COLA_TITLE: footerColaTitle.trim(),
      FOOTER_COLA_DESC: footerColaDesc.trim(),
      FOOTER_COLA_BADGES: footerColaBadges.trim(),
      FOOTER_COLB_TITLE: footerColbTitle.trim(),
      FOOTER_COLB_CONTENT: footerColbContent.trim(),
      FOOTER_COLC_TITLE: footerColcTitle.trim(),
      FOOTER_COLC_CONTENT: footerColcContent.trim(),
      FOOTER_COLD_TITLE: footerColdTitle.trim(),
      SOCIAL_FB_LINK: socialFbLink.trim(),
      SOCIAL_IG_LINK: socialIgLink.trim(),
      SOCIAL_TT_LINK: socialTtLink.trim(),
      SOCIAL_ZL_LINK: socialZlLink.trim(),
      FOOTER_COPYRIGHT: footerCopyright.trim(),
      FAVICON_URL: faviconUrl.trim(),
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

  const renderSaveButton = () => {
    return (
      <div className="flex items-center gap-4 pt-4 border-t border-slate-100">
        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="flex items-center gap-2 rounded-xl bg-[#12372d] hover:bg-[#1f6a52] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all disabled:opacity-50 hover:cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {updateMutation.isPending ? "Đang lưu..." : "Lưu cấu hình"}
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
    );
  };

  return (
    <article className="space-y-6 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      {activeTab === "notifications" && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-bold text-[#12372d] flex items-center gap-2">
              <Bell className="h-5 w-5 text-emerald-600" />
              Cài đặt thông báo hệ thống (Popup)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Cấu hình hiển thị hộp thoại thông báo quảng cáo, chương trình khuyến mãi khẩn cấp khi khách truy cập website.
            </p>
          </div>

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

          {/* Action Row */}
          {renderSaveButton()}
        </form>
      )}

      {activeTab === "reviews" && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-bold text-[#12372d] flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-emerald-600" />
              Cài đặt Review khách hàng (Trang chủ)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Cấu hình hiển thị các ý kiến đóng góp, review của khách hàng nổi bật trên trang chủ website.
            </p>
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
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-bold text-white shadow-sm transition disabled:opacity-50 hover:cursor-pointer"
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

          {/* Action Row */}
          {renderSaveButton()}
        </form>
      )}

      {activeTab === "theme" && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-bold text-[#12372d] flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              Cấu hình Giao diện & Favicon
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Cài đặt tông màu chủ đạo cho website và ảnh biểu tượng Favicon hiển thị trên tab trình duyệt.
            </p>
          </div>
          
          <div className="space-y-6">
            {/* Color section */}
            <div className="rounded-xl bg-slate-50/50 p-4 border border-slate-100">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                  <label className="text-sm font-bold text-slate-800">Màu chủ đạo chính (Primary Color)</label>
                  <p className="text-xs text-slate-400">
                    Lựa chọn tông màu chính cho toàn bộ website (nút bấm, tiêu đề, menu...). Các tông màu phụ sẽ tự động được đồng bộ hài hòa.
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

            {/* Favicon section */}
            <div className="rounded-xl bg-slate-50/50 p-4 border border-slate-100">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between">
                <div className="space-y-0.5">
                  <label className="text-sm font-bold text-slate-800">Ảnh biểu tượng (Favicon)</label>
                  <p className="text-xs text-slate-400">
                    Biểu tượng hiển thị trên tab của trình duyệt web. Khuyên dùng file ảnh định dạng PNG/ICO vuông (size 32x32 hoặc 48x48 pixel).
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  {faviconUrl && (
                    <div className="relative border border-slate-200 bg-white rounded-lg p-2 h-14 w-14 flex items-center justify-center">
                      <img
                        src={faviconUrl.startsWith("http") ? faviconUrl : `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"}${faviconUrl}`}
                        alt="Favicon preview"
                        className="h-10 w-10 object-contain"
                      />
                    </div>
                  )}
                  <label className="flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 outline-none hover:bg-slate-50 transition cursor-pointer hover:cursor-pointer">
                    <UploadCloud className="h-4 w-4" />
                    {uploadingFavicon ? "Đang tải lên..." : "Tải ảnh mới"}
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/x-icon, image/vnd.microsoft.icon, image/svg+xml"
                      onChange={handleFaviconUpload}
                      disabled={uploadingFavicon}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Action Row */}
          {renderSaveButton()}
        </form>
      )}

      {activeTab === "footer" && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-bold text-[#12372d] flex items-center gap-2">
              <Link className="h-5 w-5 text-emerald-600" />
              Cấu hình Footer (Chân trang)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Chỉnh sửa thông tin liên hệ, chính sách, mạng xã hội và bản quyền hiển thị dưới chân trang web.
            </p>
          </div>

          <div className="space-y-4">
            {/* Column 1 settings */}
            <div className="rounded-xl bg-slate-50/50 p-4 border border-slate-100 space-y-3">
              <h4 className="text-xs font-bold text-[#12372d] uppercase">Cột 1: Thông tin Shop</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">TÊN CỬA HÀNG</label>
                  <input
                    type="text"
                    required
                    value={footerColaTitle}
                    onChange={(e) => setFooterColaTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">MÔ TẢ NGẮN</label>
                  <input
                    type="text"
                    required
                    value={footerColaDesc}
                    onChange={(e) => setFooterColaDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">CÁC NHÃN ĐẶC ĐIỂM (BADGES) (ngăn cách bằng dấu phẩy)</label>
                <input
                  type="text"
                  required
                  value={footerColaBadges}
                  onChange={(e) => setFooterColaBadges(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  placeholder="Ví dụ: Chính hãng, Freeship, Đổi trả 7 ngày"
                />
              </div>
            </div>

            {/* Column 2 & 3 settings */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50/50 p-4 border border-slate-100 space-y-3">
                <h4 className="text-xs font-bold text-[#12372d] uppercase">Cột 2: Danh sách chính sách</h4>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">TIÊU ĐỀ CỘT</label>
                  <input
                    type="text"
                    required
                    value={footerColbTitle}
                    onChange={(e) => setFooterColbTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">NỘI DUNG (mỗi mục một dòng)</label>
                  <textarea
                    rows={4}
                    required
                    value={footerColbContent}
                    onChange={(e) => setFooterColbContent(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50/50 p-4 border border-slate-100 space-y-3">
                <h4 className="text-xs font-bold text-[#12372d] uppercase">Cột 3: Thông tin liên hệ</h4>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">TIÊU ĐỀ CỘT</label>
                  <input
                    type="text"
                    required
                    value={footerColcTitle}
                    onChange={(e) => setFooterColcTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">NỘI DUNG (mỗi mục một dòng)</label>
                  <textarea
                    rows={4}
                    required
                    value={footerColcContent}
                    onChange={(e) => setFooterColcContent(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
              </div>
            </div>

            {/* Column 4 settings */}
            <div className="rounded-xl bg-slate-50/50 p-4 border border-slate-100 space-y-3">
              <h4 className="text-xs font-bold text-[#12372d] uppercase">Cột 4: Mạng xã hội</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">TIÊU ĐỀ CỘT</label>
                <input
                  type="text"
                  required
                  value={footerColdTitle}
                  onChange={(e) => setFooterColdTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">LINK FACEBOOK</label>
                  <input
                    type="text"
                    value={socialFbLink}
                    onChange={(e) => setSocialFbLink(e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">LINK INSTAGRAM</label>
                  <input
                    type="text"
                    value={socialIgLink}
                    onChange={(e) => setSocialIgLink(e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">LINK TIKTOK</label>
                  <input
                    type="text"
                    value={socialTtLink}
                    onChange={(e) => setSocialTtLink(e.target.value)}
                    placeholder="https://tiktok.com/@..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">LINK ZALO</label>
                  <input
                    type="text"
                    value={socialZlLink}
                    onChange={(e) => setSocialZlLink(e.target.value)}
                    placeholder="https://zalo.me/..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                  />
                </div>
              </div>
            </div>

            {/* Copyright settings */}
            <div className="rounded-xl bg-slate-50/50 p-4 border border-slate-100">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">DÒNG CHỮ BẢN QUYỀN (Hỗ trợ biến {"{year}"} để tự động hiển thị năm hiện tại)</label>
              <input
                type="text"
                required
                value={footerCopyright}
                onChange={(e) => setFooterCopyright(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
              />
            </div>
          </div>

          {/* Action Row */}
          {renderSaveButton()}
        </form>
      )}
    </article>
  );
}
