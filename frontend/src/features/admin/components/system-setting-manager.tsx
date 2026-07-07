"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSystemSettings,
  updateSystemSettings,
  generateAiReviews,
  uploadFavicon,
  testEmailSettings,
  testZaloSettings,
  getZaloTemplates,
  listCustomerMasters,
  previewZaloRecipients,
  listZaloTemplateBindings,
  saveZaloTemplateBinding,
  deleteZaloTemplateBinding,
  previewZaloBindingPayload,
  sendZaloCampaign,
  updateCustomerMaster,
} from "../api/admin.api";
import {
  Save,
  Bell,
  AlertCircle,
  Sparkles,
  MessageSquare,
  RefreshCw,
  Plus,
  Trash2,
  UploadCloud,
  Globe,
  Link,
  Mail,
  Phone,
  Settings2,
  FileStack,
  SendHorizonal,
} from "lucide-react";

type ZaloStepKey = "connection" | "template" | "campaign";

type ZaloSetupStatus = {
  isConnectionReady: boolean;
  hasAnyTemplate: boolean;
  hasCampaignBinding: boolean;
  selectedRecipientsCount: number;
};

function ZaloStepCard({
  icon,
  title,
  description,
  status,
  active,
  disabled = false,
  onClick,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  status: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  return (
    <section
      className={`rounded-2xl border transition-all ${
        active
          ? "border-[#1f6a52] bg-white shadow-sm"
          : "border-slate-200 bg-slate-50/70"
      } ${disabled ? "opacity-70" : ""}`}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left hover:cursor-pointer disabled:opacity-50"
      >
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 rounded-xl p-2 ${
              active ? "bg-emerald-50 text-emerald-700" : "bg-white text-slate-500"
            }`}
          >
            {icon}
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-800">{title}</h3>
            <p className="text-xs text-slate-500">{description}</p>
          </div>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-[11px] font-bold ${
            active ? "bg-emerald-100 text-emerald-700" : "bg-white text-slate-500"
          }`}
        >
          {status}
        </span>
      </button>

      {active && children && <div className="border-t border-slate-100 px-5 py-5">{children}</div>}
    </section>
  );
}

export default function SystemSettingManager({ activeTab }: { activeTab: "notifications" | "reviews" | "theme" | "footer" | "email" | "zalo" }) {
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

  // SMTP Settings
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("465");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpFromEmail, setSmtpFromEmail] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; message: string } | null>(null);

  // Zalo Settings
  const [zaloAppId, setZaloAppId] = useState("");
  const [zaloAppSecret, setZaloAppSecret] = useState("");
  const [zaloOaId, setZaloOaId] = useState("");
  const [zaloAccessToken, setZaloAccessToken] = useState("");
  const [zaloRefreshToken, setZaloRefreshToken] = useState("");
  const [zaloTemplateIdOtp, setZaloTemplateIdOtp] = useState("");
  const [zaloTemplateIdOrderSuccess, setZaloTemplateIdOrderSuccess] = useState("");
  const [zaloNotifyOnOrderSuccess, setZaloNotifyOnOrderSuccess] = useState(true);
  const [testPhone, setTestPhone] = useState("");
  const [testingZalo, setTestingZalo] = useState(false);
  const [testZaloResult, setTestZaloResult] = useState<{ success: boolean; message: string } | null>(null);

  // Zalo Development Mode state
  const [zaloModeDevelopment, setZaloModeDevelopment] = useState(true);

  const [customerSearch, setCustomerSearch] = useState("");
  const [customerSource, setCustomerSource] = useState("all");
  const [customerHasWebAccount, setCustomerHasWebAccount] = useState("all");
  const [customerOptInStatus, setCustomerOptInStatus] = useState("all");
  const [customerTag, setCustomerTag] = useState("");
  const [customerIsActive, setCustomerIsActive] = useState("all");
  const [customerPage, setCustomerPage] = useState(1);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<number[]>([]);
  const [campaignBindingCode, setCampaignBindingCode] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [campaignRuntimeJson, setCampaignRuntimeJson] = useState("{\n  \"promotion_name\": \"\",\n  \"voucher_code\": \"\"\n}");
  const [previewPayloadResult, setPreviewPayloadResult] = useState<string>("");
  const [previewRecipientsResult, setPreviewRecipientsResult] = useState<{ total: number; eligible: number } | null>(null);
  const [activeZaloStep, setActiveZaloStep] = useState<ZaloStepKey>("connection");
  const [isBindingEditorOpen, setIsBindingEditorOpen] = useState(false);
  const [bindingDraft, setBindingDraft] = useState<{
    code: string;
    name: string;
    category: "campaign" | "transactional";
    zalo_template_id: string;
    variable_mapping: string;
    default_values: string;
    is_active: boolean;
  }>({
    code: "",
    name: "",
    category: "campaign",
    zalo_template_id: "",
    variable_mapping: "{\n  \"customer_name\": \"customer.full_name\"\n}",
    default_values: "{}",
    is_active: true,
  });
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<{
    success: boolean;
    message: string;
    total?: number;
    successCount?: number;
    stubCount?: number;
    failCount?: number;
  } | null>(null);

  const { data: settings, isLoading, error } = useQuery({
    queryKey: ["admin-system-settings"],
    queryFn: getSystemSettings,
  });

  const { data: zaloTemplates, isLoading: isLoadingTemplates, refetch: refetchTemplates } = useQuery({
    queryKey: ["admin-zalo-templates"],
    queryFn: getZaloTemplates,
    enabled: activeTab === "zalo" && (!!zaloAccessToken || !!zaloRefreshToken),
    retry: false,
  });

  const { data: customerMasterData, isLoading: isLoadingCustomerMasters, refetch: refetchCustomerMasters } = useQuery({
    queryKey: [
      "admin-customer-masters",
      customerPage,
      customerSearch,
      customerSource,
      customerHasWebAccount,
      customerOptInStatus,
      customerTag,
      customerIsActive,
    ],
    queryFn: () =>
      listCustomerMasters({
        page: customerPage,
        limit: 10,
        search: customerSearch,
        source: customerSource,
        has_web_account: customerHasWebAccount,
        zalo_opt_in_status: customerOptInStatus,
        tag: customerTag,
        is_active: customerIsActive,
      }),
    enabled: activeTab === "zalo",
  });

  const { data: zaloBindings, refetch: refetchZaloBindings } = useQuery({
    queryKey: ["admin-zalo-bindings"],
    queryFn: listZaloTemplateBindings,
    enabled: activeTab === "zalo",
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

      // SMTP configs
      if (settings.SMTP_HOST !== undefined) setSmtpHost(settings.SMTP_HOST);
      if (settings.SMTP_PORT !== undefined) setSmtpPort(settings.SMTP_PORT);
      if (settings.SMTP_USER !== undefined) setSmtpUser(settings.SMTP_USER);
      if (settings.SMTP_PASS !== undefined) setSmtpPass(settings.SMTP_PASS);
      if (settings.SMTP_SECURE !== undefined) setSmtpSecure(settings.SMTP_SECURE === "true");
      if (settings.SMTP_FROM_EMAIL !== undefined) setSmtpFromEmail(settings.SMTP_FROM_EMAIL);

      // Zalo configs
      if (settings.ZALO_APP_ID !== undefined) setZaloAppId(settings.ZALO_APP_ID);
      if (settings.ZALO_APP_SECRET !== undefined) setZaloAppSecret(settings.ZALO_APP_SECRET);
      if (settings.ZALO_OA_ID !== undefined) setZaloOaId(settings.ZALO_OA_ID);
      if (settings.ZALO_ACCESS_TOKEN !== undefined) setZaloAccessToken(settings.ZALO_ACCESS_TOKEN);
      if (settings.ZALO_REFRESH_TOKEN !== undefined) setZaloRefreshToken(settings.ZALO_REFRESH_TOKEN);
      if (settings.ZALO_TEMPLATE_ID_OTP !== undefined) setZaloTemplateIdOtp(settings.ZALO_TEMPLATE_ID_OTP);
      if (settings.ZALO_TEMPLATE_ID_ORDER_SUCCESS !== undefined) setZaloTemplateIdOrderSuccess(settings.ZALO_TEMPLATE_ID_ORDER_SUCCESS);
      if (settings.ZALO_NOTIFY_ON_ORDER_SUCCESS !== undefined) setZaloNotifyOnOrderSuccess(settings.ZALO_NOTIFY_ON_ORDER_SUCCESS === "true");
      if (settings.ZALO_MODE_DEVELOPMENT !== undefined) setZaloModeDevelopment(settings.ZALO_MODE_DEVELOPMENT === "true");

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
      SMTP_HOST: smtpHost.trim(),
      SMTP_PORT: smtpPort.trim(),
      SMTP_USER: smtpUser.trim(),
      SMTP_PASS: smtpPass.trim(),
      SMTP_SECURE: String(smtpSecure),
      SMTP_FROM_EMAIL: smtpFromEmail.trim(),
      ZALO_APP_ID: zaloAppId.trim(),
      ZALO_APP_SECRET: zaloAppSecret.trim(),
      ZALO_OA_ID: zaloOaId.trim(),
      ZALO_ACCESS_TOKEN: zaloAccessToken.trim(),
      ZALO_REFRESH_TOKEN: zaloRefreshToken.trim(),
      ZALO_TEMPLATE_ID_OTP: zaloTemplateIdOtp.trim(),
      ZALO_TEMPLATE_ID_ORDER_SUCCESS: zaloTemplateIdOrderSuccess.trim(),
      ZALO_NOTIFY_ON_ORDER_SUCCESS: String(zaloNotifyOnOrderSuccess),
      ZALO_MODE_DEVELOPMENT: String(zaloModeDevelopment),
    });
  };

  const parseJsonInput = <T,>(raw: string, fallback: T): T => {
    try {
      return JSON.parse(raw) as T;
    } catch (_err) {
      return fallback;
    }
  };

  const toggleSelectedCustomer = (id: number) => {
    setSelectedCustomerIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const currentCustomerItems = customerMasterData?.items || [];
  const selectedBinding = (zaloBindings || []).find((item) => item.code === campaignBindingCode) || null;
  const campaignBindings = (zaloBindings || []).filter((item) => item.category === "campaign");
  const transactionalBindings = (zaloBindings || []).filter((item) => item.category === "transactional");
  const zaloSetupStatus: ZaloSetupStatus = {
    isConnectionReady: Boolean(
      zaloAppId.trim() &&
      zaloAppSecret.trim() &&
      zaloOaId.trim() &&
      (zaloAccessToken.trim() || zaloRefreshToken.trim()),
    ),
    hasAnyTemplate:
      campaignBindings.length + transactionalBindings.length > 0 ||
      Boolean(zaloTemplateIdOtp.trim() || zaloTemplateIdOrderSuccess.trim()),
    hasCampaignBinding: campaignBindings.some((item) => item.is_active),
    selectedRecipientsCount: selectedCustomerIds.length,
  };

  const resetBindingDraft = () => {
    setBindingDraft({
      code: "",
      name: "",
      category: "campaign",
      zalo_template_id: "",
      variable_mapping: "{\n  \"customer_name\": \"customer.full_name\"\n}",
      default_values: "{}",
      is_active: true,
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

  const renderZaloConnectionStep = () => (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Zalo App ID</label>
          <input
            type="text"
            value={zaloAppId}
            onChange={(e) => setZaloAppId(e.target.value)}
            placeholder="Nhập App ID"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#12372d]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">App Secret</label>
          <input
            type="password"
            value={zaloAppSecret}
            onChange={(e) => setZaloAppSecret(e.target.value)}
            placeholder="Nhập App Secret"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#12372d]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">OA ID</label>
          <input
            type="text"
            value={zaloOaId}
            onChange={(e) => setZaloOaId(e.target.value)}
            placeholder="Nhập OA ID"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#12372d]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Access Token</label>
          <input
            type="text"
            value={zaloAccessToken}
            onChange={(e) => setZaloAccessToken(e.target.value)}
            placeholder="Nhập Access Token"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#12372d]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Refresh Token</label>
          <input
            type="text"
            value={zaloRefreshToken}
            onChange={(e) => setZaloRefreshToken(e.target.value)}
            placeholder="Nhập Refresh Token để tự gia hạn"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#12372d]"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Hệ thống sẽ dùng refresh token để tự gia hạn access token khi gần hết hạn.
          </p>
        </div>
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
        <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div>
            <div className="text-sm font-bold text-slate-700">Tự gửi đơn hàng</div>
            <div className="text-xs text-slate-500">Dùng Zalo cho thông báo đơn hàng thành công.</div>
          </div>
          <input type="checkbox" checked={zaloNotifyOnOrderSuccess} onChange={(e) => setZaloNotifyOnOrderSuccess(e.target.checked)} />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div>
            <div className="text-sm font-bold text-slate-700">Development mode</div>
            <div className="text-xs text-slate-500">Dùng để test trước khi gửi thật.</div>
          </div>
          <input type="checkbox" checked={zaloModeDevelopment} onChange={(e) => setZaloModeDevelopment(e.target.checked)} />
        </label>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-800">Kiểm tra gửi OTP</h4>
            <p className="text-xs text-slate-500">Test nhanh kết nối Zalo trước khi cấu hình bước sau.</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${zaloSetupStatus.isConnectionReady ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
            {zaloSetupStatus.isConnectionReady ? "Sẵn sàng" : "Chưa đủ cấu hình"}
          </span>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            placeholder="Nhập số điện thoại nhận test"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#12372d]"
          />
          <button
            type="button"
            disabled={testingZalo || !testPhone}
            onClick={async () => {
              setTestingZalo(true);
              setTestZaloResult(null);
              try {
                const res = await testZaloSettings(testPhone);
                setTestZaloResult({ success: true, message: res.message || "Gửi test thành công." });
              } catch (err: any) {
                const msg = err.response?.data?.message || err.message || "Lỗi gửi test";
                setTestZaloResult({ success: false, message: msg });
              } finally {
                setTestingZalo(false);
              }
            }}
            className="rounded-xl bg-[#12372d] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1f6a52] hover:cursor-pointer disabled:opacity-50"
          >
            {testingZalo ? "Đang gửi..." : "Gửi OTP test"}
          </button>
        </div>
        {testZaloResult && (
          <div className={`mt-3 rounded-xl border px-3 py-2 text-xs font-bold ${testZaloResult.success ? "border-emerald-100 bg-emerald-50 text-emerald-700" : "border-rose-100 bg-rose-50 text-rose-700"}`}>
            {testZaloResult.message}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-800">Template đã duyệt từ Zalo</h4>
            <p className="text-xs text-slate-500">Chỉ hiển thị để tham khảo nhanh và map ở bước 2.</p>
          </div>
          <button type="button" onClick={() => refetchTemplates()} className="text-xs font-bold text-emerald-700 hover:underline hover:cursor-pointer">
            Tải lại
          </button>
        </div>
        <div className="space-y-2">
          {isLoadingTemplates ? (
            <div className="text-xs text-slate-500">Đang tải template...</div>
          ) : (zaloTemplates || []).length === 0 ? (
            <div className="text-xs text-slate-500">Chưa lấy được template nào từ Zalo.</div>
          ) : (
            (zaloTemplates || []).slice(0, 6).map((item: any) => (
              <div key={item.templateId} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <div className="font-semibold text-slate-700">{item.templateName}</div>
                <div className="text-slate-500">ID: {item.templateId}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  const renderZaloTemplateStep = () => (
    <div className={`space-y-5 ${!zaloSetupStatus.isConnectionReady ? "pointer-events-none opacity-70" : ""}`}>
      {!zaloSetupStatus.isConnectionReady && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-700">
          Hãy hoàn tất cấu hình kết nối Zalo ở bước 1 trước khi map template và binding.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-800">Template hệ thống</h4>
                <p className="text-xs text-slate-500">Dùng cho OTP và đơn hàng thành công.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">OTP quên mật khẩu</div>
                <input
                  type="text"
                  value={zaloTemplateIdOtp}
                  onChange={(e) => setZaloTemplateIdOtp(e.target.value)}
                  placeholder="Template ID OTP"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                />
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Đơn hàng thành công</div>
                <input
                  type="text"
                  value={zaloTemplateIdOrderSuccess}
                  onChange={(e) => setZaloTemplateIdOrderSuccess(e.target.value)}
                  placeholder="Template ID đơn hàng"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-[#12372d]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-800">Binding campaign</h4>
                <p className="text-xs text-slate-500">Chọn template đã duyệt và map biến cho chiến dịch marketing.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetBindingDraft();
                  setIsBindingEditorOpen(true);
                }}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:cursor-pointer"
              >
                Tạo mới
              </button>
            </div>

            <div className="space-y-3">
              {campaignBindings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                  Chưa có binding campaign nào.
                </div>
              ) : (
                campaignBindings.map((binding) => (
                  <div key={binding.code} className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-slate-800">{binding.name}</div>
                        <div className="text-xs text-slate-500">
                          {binding.code} · template {binding.zalo_template_id}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${binding.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"}`}>
                          {binding.is_active ? "Đang bật" : "Tắt"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setBindingDraft({
                              code: binding.code,
                              name: binding.name,
                              category: binding.category,
                              zalo_template_id: binding.zalo_template_id,
                              variable_mapping: JSON.stringify(binding.variable_mapping, null, 2),
                              default_values: JSON.stringify(binding.default_values, null, 2),
                              is_active: binding.is_active,
                            });
                            setIsBindingEditorOpen(true);
                          }}
                          className="rounded-lg px-2 py-1 text-xs font-bold text-emerald-700 hover:bg-white hover:cursor-pointer"
                        >
                          Sửa
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-slate-800">Editor binding</h4>
              <p className="text-xs text-slate-500">Chỉ mở khi cần tạo mới hoặc chỉnh sửa.</p>
            </div>
            {isBindingEditorOpen && (
              <button type="button" onClick={() => setIsBindingEditorOpen(false)} className="text-xs font-bold text-slate-500 hover:underline hover:cursor-pointer">
                Thu gọn
              </button>
            )}
          </div>

          {!isBindingEditorOpen ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-xs text-slate-500">
              Chọn “Tạo mới” hoặc “Sửa” để mở form binding.
            </div>
          ) : (
            <div className="space-y-3">
              <input value={bindingDraft.code} onChange={(e) => setBindingDraft((prev) => ({ ...prev, code: e.target.value }))} placeholder="code" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700" />
              <input value={bindingDraft.name} onChange={(e) => setBindingDraft((prev) => ({ ...prev, name: e.target.value }))} placeholder="Tên hiển thị" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700" />
              <select value={bindingDraft.category} onChange={(e) => setBindingDraft((prev) => ({ ...prev, category: e.target.value as "campaign" | "transactional" }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
                <option value="campaign">campaign</option>
                <option value="transactional">transactional</option>
              </select>
              <input value={bindingDraft.zalo_template_id} onChange={(e) => setBindingDraft((prev) => ({ ...prev, zalo_template_id: e.target.value }))} placeholder="Zalo template ID" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700" />
              <textarea value={bindingDraft.variable_mapping} onChange={(e) => setBindingDraft((prev) => ({ ...prev, variable_mapping: e.target.value }))} rows={6} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-700" />
              <textarea value={bindingDraft.default_values} onChange={(e) => setBindingDraft((prev) => ({ ...prev, default_values: e.target.value }))} rows={5} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-700" />
              <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <input type="checkbox" checked={bindingDraft.is_active} onChange={(e) => setBindingDraft((prev) => ({ ...prev, is_active: e.target.checked }))} />
                Kích hoạt binding
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await saveZaloTemplateBinding({
                      code: bindingDraft.code.trim(),
                      name: bindingDraft.name.trim(),
                      category: bindingDraft.category,
                      zalo_template_id: bindingDraft.zalo_template_id.trim(),
                      variable_mapping: parseJsonInput(bindingDraft.variable_mapping, {}),
                      default_values: parseJsonInput(bindingDraft.default_values, {}),
                      is_active: bindingDraft.is_active,
                    });
                    await refetchZaloBindings();
                    setIsBindingEditorOpen(false);
                  }}
                  className="rounded-xl bg-[#12372d] px-4 py-2 text-xs font-bold text-white hover:cursor-pointer"
                >
                  Lưu binding
                </button>
                {bindingDraft.code && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteZaloTemplateBinding(bindingDraft.code);
                      await refetchZaloBindings();
                      resetBindingDraft();
                      setIsBindingEditorOpen(false);
                    }}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:cursor-pointer"
                  >
                    Xóa
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderZaloCampaignStep = () => (
    <div className={`space-y-5 ${!zaloSetupStatus.isConnectionReady ? "pointer-events-none opacity-70" : ""}`}>
      {!zaloSetupStatus.isConnectionReady && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-700">
          Bước gửi chiến dịch sẽ mở đầy đủ sau khi kết nối Zalo hoàn tất.
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-800">Lọc khách và chọn người nhận</h4>
            <p className="text-xs text-slate-500">Lọc trước, tick chọn sau. Đây là luồng gửi chính.</p>
          </div>
          <div className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
            Đã chọn {zaloSetupStatus.selectedRecipientsCount} khách
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} placeholder="Tìm tên / SĐT" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700" />
          <select value={customerSource} onChange={(e) => setCustomerSource(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700">
            <option value="all">Tất cả nguồn</option>
            <option value="PANCAKE">PANCAKE</option>
            <option value="WEB">WEB</option>
            <option value="MERGED">MERGED</option>
          </select>
          <select value={customerHasWebAccount} onChange={(e) => setCustomerHasWebAccount(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700">
            <option value="all">Tài khoản web: tất cả</option>
            <option value="true">Có tài khoản web</option>
            <option value="false">Chưa có</option>
          </select>
          <select value={customerOptInStatus} onChange={(e) => setCustomerOptInStatus(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700">
            <option value="all">Opt-in: tất cả</option>
            <option value="unknown">unknown</option>
            <option value="opted_in">opted_in</option>
            <option value="opted_out">opted_out</option>
          </select>
          <input value={customerTag} onChange={(e) => setCustomerTag(e.target.value)} placeholder="Tag: vip, new_pancake..." className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700" />
          <select value={customerIsActive} onChange={(e) => setCustomerIsActive(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700">
            <option value="all">Trạng thái: tất cả</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={async () => {
              const res = await previewZaloRecipients({
                search: customerSearch,
                source: customerSource,
                has_web_account: customerHasWebAccount,
                zalo_opt_in_status: customerOptInStatus,
                tag: customerTag,
                is_active: customerIsActive,
              });
              setPreviewRecipientsResult(res);
            }}
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 hover:cursor-pointer"
          >
            Preview người nhận
          </button>
          <button type="button" onClick={() => refetchCustomerMasters()} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:cursor-pointer">
            Tải lại danh sách
          </button>
          {previewRecipientsResult && (
            <span className="text-xs font-bold text-slate-600">
              Tổng {previewRecipientsResult.total} · Hợp lệ {previewRecipientsResult.eligible}
            </span>
          )}
        </div>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 text-left">
                  <input
                    type="checkbox"
                    checked={currentCustomerItems.length > 0 && currentCustomerItems.every((item) => selectedCustomerIds.includes(item.id))}
                    onChange={(e) => setSelectedCustomerIds(e.target.checked ? currentCustomerItems.map((item) => item.id) : [])}
                  />
                </th>
                <th className="px-3 py-2 text-left">Khách</th>
                <th className="px-3 py-2 text-left">Nguồn</th>
                <th className="px-3 py-2 text-left">Tags</th>
                <th className="px-3 py-2 text-left">Campaign</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingCustomerMasters ? (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-sm text-slate-500">Đang tải khách hàng...</td></tr>
              ) : currentCustomerItems.length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-sm text-slate-500">Không có khách phù hợp bộ lọc.</td></tr>
              ) : (
                currentCustomerItems.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-3 py-3">
                      <input type="checkbox" checked={selectedCustomerIds.includes(item.id)} onChange={() => toggleSelectedCustomer(item.id)} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-800">{item.full_name || "Khách chưa có tên"}</div>
                      <div className="text-xs text-slate-500">{item.phone}{item.has_web_account ? " · web account" : ""}</div>
                    </td>
                    <td className="px-3 py-3 text-xs font-bold text-slate-600">{item.source}</td>
                    <td className="px-3 py-3 text-xs text-slate-500">{item.customer_tags.join(", ") || "-"}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateCustomerMaster(item.id, { can_receive_zalo_campaign: !item.can_receive_zalo_campaign });
                            await refetchCustomerMasters();
                          }}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold hover:cursor-pointer ${item.can_receive_zalo_campaign ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                        >
                          {item.can_receive_zalo_campaign ? "Eligible" : "Blocked"}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateCustomerMaster(item.id, { do_not_contact: !item.do_not_contact });
                            await refetchCustomerMasters();
                          }}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold hover:cursor-pointer ${item.do_not_contact ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-500"}`}
                        >
                          {item.do_not_contact ? "DNC" : "Cho phép"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <button type="button" disabled={customerPage <= 1} onClick={() => setCustomerPage((prev) => Math.max(1, prev - 1))} className="hover:underline disabled:opacity-40 hover:cursor-pointer">Trang trước</button>
          <span>Trang {customerMasterData?.pagination.page || 1} / {customerMasterData?.pagination.totalPages || 1}</span>
          <button type="button" disabled={(customerMasterData?.pagination.page || 1) >= (customerMasterData?.pagination.totalPages || 1)} onClick={() => setCustomerPage((prev) => prev + 1)} className="hover:underline disabled:opacity-40 hover:cursor-pointer">Trang sau</button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-800">Gửi chiến dịch</h4>
            <p className="text-xs text-slate-500">Chọn binding, nhập context, preview và gửi cho số khách đã chọn.</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${zaloSetupStatus.hasCampaignBinding ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
            {zaloSetupStatus.hasCampaignBinding ? "Có binding campaign" : "Thiếu binding campaign"}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input value={campaignName} onChange={(e) => setCampaignName(e.target.value)} placeholder="Tên chiến dịch" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700" />
          <select value={campaignBindingCode} onChange={(e) => setCampaignBindingCode(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700">
            <option value="">Chọn binding campaign</option>
            {campaignBindings.map((item) => (
              <option key={item.code} value={item.code}>
                {item.code} · {item.name}
              </option>
            ))}
          </select>
          <textarea value={campaignRuntimeJson} onChange={(e) => setCampaignRuntimeJson(e.target.value)} rows={5} className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-xs text-slate-700" />
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!campaignBindingCode || selectedCustomerIds.length === 0}
            onClick={async () => {
              const preview = await previewZaloBindingPayload({
                binding_code: campaignBindingCode,
                customer_id: selectedCustomerIds[0],
                runtime_context: parseJsonInput(campaignRuntimeJson, {}),
              });
              setPreviewPayloadResult(JSON.stringify(preview, null, 2));
            }}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:cursor-pointer disabled:opacity-50"
          >
            Preview payload
          </button>
          <button
            type="button"
            disabled={broadcasting || !campaignBindingCode || selectedCustomerIds.length === 0}
            onClick={async () => {
              setBroadcasting(true);
              setBroadcastResult(null);
              try {
                const res = await sendZaloCampaign({
                  name: campaignName,
                  binding_code: campaignBindingCode,
                  customer_ids: selectedCustomerIds,
                  runtime_context: parseJsonInput(campaignRuntimeJson, {}),
                });
                setBroadcastResult({
                  success: true,
                  message: `Đã xử lý ${res.total} khách. Thành công: ${res.successCount}, Stub: ${res.stubCount}, Lỗi: ${res.failCount}.`,
                });
                await refetchCustomerMasters();
              } catch (err: any) {
                setBroadcastResult({
                  success: false,
                  message: err.response?.data?.message || err.message || "Gửi campaign thất bại.",
                });
              } finally {
                setBroadcasting(false);
              }
            }}
            className="rounded-xl bg-[#12372d] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1f6a52] hover:cursor-pointer disabled:opacity-50"
          >
            {broadcasting ? "Đang gửi..." : `Gửi cho ${selectedCustomerIds.length} khách`}
          </button>
        </div>

        {selectedBinding && (
          <div className="mt-3 text-xs text-slate-500">
            Binding đang chọn: <span className="font-bold text-slate-700">{selectedBinding.name}</span> · template {selectedBinding.zalo_template_id}
          </div>
        )}

        {previewPayloadResult && (
          <pre className="mt-4 overflow-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700">
            {previewPayloadResult}
          </pre>
        )}

        {broadcastResult && (
          <div className={`mt-4 rounded-2xl border px-4 py-3 text-sm font-semibold ${broadcastResult.success ? "border-emerald-100 bg-emerald-50 text-emerald-700" : "border-rose-100 bg-rose-50 text-rose-700"}`}>
            {broadcastResult.message}
          </div>
        )}
      </div>
    </div>
  );

  const renderZaloTab = () => (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[#12372d]">
          <Phone className="h-5 w-5 text-emerald-600" />
          Zalo CRM
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Làm theo 3 bước rõ ràng: kết nối Zalo, chuẩn bị template, rồi chọn khách để gửi chiến dịch.
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <ZaloStepCard
          icon={<Settings2 className="h-4 w-4" />}
          title="Bước 1: Kết nối Zalo"
          description="Thiết lập token, chế độ test và kiểm tra gửi OTP."
          status={zaloSetupStatus.isConnectionReady ? "Kết nối OK" : "Chưa cấu hình"}
          active={activeZaloStep === "connection"}
          onClick={() => setActiveZaloStep("connection")}
        />

        <ZaloStepCard
          icon={<FileStack className="h-4 w-4" />}
          title="Bước 2: Template & Kịch bản"
          description="Quản lý template hệ thống và binding campaign."
          status={zaloSetupStatus.hasAnyTemplate ? "Có template" : "Chưa có"}
          active={activeZaloStep === "template"}
          disabled={!zaloSetupStatus.isConnectionReady}
          onClick={() => setActiveZaloStep("template")}
        />

        <ZaloStepCard
          icon={<SendHorizonal className="h-4 w-4" />}
          title="Bước 3: Chọn khách & Gửi"
          description="Lọc khách trước rồi tick chọn để gửi campaign."
          status={zaloSetupStatus.selectedRecipientsCount > 0 ? `Đã chọn ${zaloSetupStatus.selectedRecipientsCount}` : "Chưa chọn khách"}
          active={activeZaloStep === "campaign"}
          disabled={!zaloSetupStatus.isConnectionReady}
          onClick={() => setActiveZaloStep("campaign")}
        />
      </div>

      {/* Full width panel below displaying active step contents */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm mt-3 transition-all">
        {activeZaloStep === "connection" && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2 mb-4">
              <h3 className="text-base font-bold text-[#12372d] flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-emerald-600" />
                Cấu hình Kết nối Zalo OA
              </h3>
            </div>
            {renderZaloConnectionStep()}
          </div>
        )}
        {activeZaloStep === "template" && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2 mb-4">
              <h3 className="text-base font-bold text-[#12372d] flex items-center gap-2">
                <FileStack className="h-4 w-4 text-emerald-600" />
                Quản lý Template & Kịch bản
              </h3>
            </div>
            {renderZaloTemplateStep()}
          </div>
        )}
        {activeZaloStep === "campaign" && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2 mb-4">
              <h3 className="text-base font-bold text-[#12372d] flex items-center gap-2">
                <SendHorizonal className="h-4 w-4 text-emerald-600" />
                Gửi chiến dịch & Chọn Khách Hàng
              </h3>
            </div>
            {renderZaloCampaignStep()}
          </div>
        )}
      </div>

      {renderSaveButton()}
    </form>
  );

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

      {activeTab === "email" && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-xl font-bold text-[#12372d] flex items-center gap-2">
              <Mail className="h-5 w-5 text-emerald-600" />
              Cấu hình gửi Email (SMTP)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Điền thông tin máy chủ SMTP để gửi các email xác thực (ví dụ như mã sỉ, thông báo hệ thống hoặc tin nhắn Admin).
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">SMTP HOST (Máy chủ)</label>
              <input
                type="text"
                placeholder="smtp.gmail.com"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">SMTP PORT (Cổng kết nối)</label>
              <input
                type="text"
                placeholder="465 hoặc 587"
                value={smtpPort}
                onChange={(e) => setSmtpPort(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">SMTP USER (Tên đăng nhập / Email)</label>
              <input
                type="text"
                placeholder="username@gmail.com"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">SMTP PASSWORD (Mật khẩu ứng dụng)</label>
              <input
                type="password"
                placeholder="••••••••••••••••"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">EMAIL NGƯỜI GỬI (From Email)</label>
              <input
                type="text"
                placeholder="noreply@shopthubui.vn"
                value={smtpFromEmail}
                onChange={(e) => setSmtpFromEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
              />
            </div>
            <div className="flex items-center pt-6">
              <label className="inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={smtpSecure}
                  onChange={(e) => setSmtpSecure(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="relative w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                <span className="ms-3 text-xs font-bold text-slate-500 uppercase tracking-wider">Kích hoạt bảo mật SSL/TLS</span>
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-[#fafafa]/50 p-4 space-y-3">
            <span className="text-xs font-black text-slate-600 uppercase tracking-wider block">KIỂM TRA GỬI EMAIL THỬ (TEST CONNECTION)</span>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                placeholder="Nhập email nhận test..."
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#12372d]"
              />
              <button
                type="button"
                disabled={testingEmail || !testEmail}
                onClick={async () => {
                  setTestingEmail(true);
                  setTestEmailResult(null);
                  try {
                    const res = await testEmailSettings(testEmail);
                    setTestEmailResult({ success: true, message: res.message || "Gửi email test thành công!" });
                  } catch (err: any) {
                    const msg = err.response?.data?.message || err.message || "Lỗi gửi test";
                    setTestEmailResult({ success: false, message: msg });
                  } finally {
                    setTestingEmail(false);
                  }
                }}
                className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-4 py-2 text-xs flex items-center justify-center gap-1.5 transition shadow-sm hover:cursor-pointer disabled:opacity-50"
              >
                {testingEmail && <RefreshCw size={12} className="animate-spin" />}
                Gửi Email Test
              </button>
            </div>

            {testEmailResult && (
              <div className={`text-xs font-bold rounded-lg p-2.5 border ${
                testEmailResult.success ? "border-emerald-100 bg-emerald-50 text-emerald-700" : "border-red-100 bg-red-50 text-red-700"
              }`}>
                {testEmailResult.message}
              </div>
            )}
          </div>

          {/* Action Row */}
          {renderSaveButton()}
        </form>
      )}

            {activeTab === "zalo" && renderZaloTab()}
    </article>
  );
}

