"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileBarChart2,
  KeyRound,
  Play,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Wifi,
  XCircle,
} from "lucide-react";
import {
  approveAiProposal,
  detectZaloBotChats,
  getZaloBotConfig,
  getZaloBotOverview,
  rejectAiProposal,
  runZaloBotDailyReport,
  testZaloBotConnection,
  updateZaloBotConfig,
} from "../api/admin.api";

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-blue-50 text-blue-700 border-blue-200",
  executed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-slate-100 text-slate-600 border-slate-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  expired: "bg-slate-100 text-slate-500 border-slate-200",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Chờ bạn duyệt",
  approved: "Đã duyệt",
  executed: "Đã thực thi",
  rejected: "Đã từ chối",
  failed: "Thực thi lỗi",
  expired: "Hết hạn 24h",
};

const getApiErrorMessage = (err: unknown, fallback: string) => {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || fallback;
};

export default function ZaloBotManagerPanel() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<"config" | "approvals" | "reports">("config");
  const [enabledDraft, setEnabledDraft] = useState<boolean | null>(null);
  const [modeDraft, setModeDraft] = useState<"polling" | "webhook" | null>(null);
  const [botToken, setBotToken] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [adminChatIdsDraft, setAdminChatIdsDraft] = useState<string | null>(null);
  const [dailyReportEnabledDraft, setDailyReportEnabledDraft] = useState<boolean | null>(null);
  const [dailyReportTimeDraft, setDailyReportTimeDraft] = useState<string | null>(null);
  const [realtimeAlertEnabledDraft, setRealtimeAlertEnabledDraft] = useState<boolean | null>(null);
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
  const webhookUrl = `${apiBase}/api/zalo-bot/webhook`;
  const [newChatIdInput, setNewChatIdInput] = useState("");
  const [expandedReportId, setExpandedReportId] = useState<number | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [detectedChats, setDetectedChats] = useState<
    Array<{ chat_id: string; chat_type: string; from_id: string; display_name: string; last_text: string }>
  >([]);

  const configQuery = useQuery({
    queryKey: ["zalo-bot-config"],
    queryFn: getZaloBotConfig,
  });

  const overviewQuery = useQuery({
    queryKey: ["zalo-bot-overview"],
    queryFn: getZaloBotOverview,
  });

  const cfg = configQuery.data;
  const enabled = enabledDraft ?? cfg?.enabled ?? false;
  const mode = modeDraft ?? cfg?.mode ?? "webhook";
  const adminChatIds = adminChatIdsDraft ?? cfg?.adminChatIdsRaw ?? "";
  const dailyReportEnabled = dailyReportEnabledDraft ?? cfg?.dailyReportEnabled ?? true;
  const dailyReportTime = dailyReportTimeDraft ?? cfg?.dailyReportTime ?? "21:00";
  const realtimeAlertEnabled = realtimeAlertEnabledDraft ?? cfg?.realtimeAlertEnabled ?? true;

  const refreshAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["zalo-bot-config"] }),
      qc.invalidateQueries({ queryKey: ["zalo-bot-overview"] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      updateZaloBotConfig({
        enabled,
        mode,
        ...(botToken.trim() ? { bot_token: botToken.trim() } : {}),
        ...(webhookSecret.trim() ? { webhook_secret: webhookSecret.trim() } : {}),
        admin_chat_ids: adminChatIds,
        daily_report_enabled: dailyReportEnabled,
        daily_report_time: dailyReportTime,
        realtime_alert_enabled: realtimeAlertEnabled,
      }),
    onSuccess: async () => {
      setBotToken("");
      setWebhookSecret("");
      setEnabledDraft(null);
      setModeDraft(null);
      setAdminChatIdsDraft(null);
      setDailyReportEnabledDraft(null);
      setDailyReportTimeDraft(null);
      setRealtimeAlertEnabledDraft(null);
      setFeedback({ type: "ok", text: "Đã lưu cấu hình Bot Zalo & lịch báo cáo." });
      await refreshAll();
    },
    onError: (err: unknown) => {
      setFeedback({ type: "err", text: getApiErrorMessage(err, "Không lưu được cấu hình Bot.") });
    },
  });

  const testMutation = useMutation({
    mutationFn: (sendTestMessage: boolean) => testZaloBotConnection({ send_test_message: sendTestMessage }),
    onSuccess: (res, sendTestMessage) => {
      const botName = String((res.bot as { first_name?: string; username?: string })?.first_name || "Bot ThuBui");
      setFeedback({
        type: "ok",
        text: sendTestMessage
          ? `Kết nối ${botName} thành công và đã gửi tin nhắn thử tới Chat ID Admin!`
          : `Kết nối thành công tới ${botName}!`,
      });
    },
    onError: (err: unknown) => setFeedback({ type: "err", text: getApiErrorMessage(err, "Kết nối Zalo Bot thất bại.") }),
  });

  const detectChatsMutation = useMutation({
    mutationFn: detectZaloBotChats,
    onSuccess: (data) => {
      setDetectedChats(data.chats || []);
      setFeedback({
        type: data.chats?.length ? "ok" : "err",
        text: data.chats?.length
          ? `Tìm thấy ${data.chats.length} cuộc trò chuyện gần nhất. Bấm "Chọn làm Admin" để thêm Chat ID.`
          : "Chưa thấy tin nhắn mới. Hãy mở Zalo nhắn cho Bot ThuBui wwb 1 tin (VD: hi) rồi bấm quét lại.",
      });
    },
    onError: (err: unknown) => setFeedback({ type: "err", text: getApiErrorMessage(err, "Không quét được Chat ID.") }),
  });

  const runReportMutation = useMutation({
    mutationFn: (sendToBot: boolean) => runZaloBotDailyReport({ send_to_bot: sendToBot }),
    onSuccess: async (data) => {
      setFeedback({
        type: "ok",
        text: `Đã tạo báo cáo #${data.report_id} (${data.proposals_count} đề xuất chờ duyệt) — trạng thái gửi Bot: ${data.delivery_status}.`,
      });
      setActiveTab("approvals");
      await refreshAll();
    },
    onError: (err: unknown) => setFeedback({ type: "err", text: getApiErrorMessage(err, "Không tạo được báo cáo.") }),
  });

  const approveMutation = useMutation({
    mutationFn: approveAiProposal,
    onSuccess: async (data) => {
      setFeedback({ type: "ok", text: data?.message || "Đã duyệt & thực thi đề xuất." });
      await refreshAll();
    },
    onError: (err: unknown) => setFeedback({ type: "err", text: getApiErrorMessage(err, "Không duyệt được đề xuất.") }),
  });

  const rejectMutation = useMutation({
    mutationFn: rejectAiProposal,
    onSuccess: async () => {
      setFeedback({ type: "ok", text: "Đã từ chối đề xuất." });
      await refreshAll();
    },
    onError: (err: unknown) => setFeedback({ type: "err", text: getApiErrorMessage(err, "Không từ chối được đề xuất.") }),
  });

  const proposals = overviewQuery.data?.proposals || [];
  const reports = overviewQuery.data?.reports || [];
  const errors = overviewQuery.data?.errors || [];
  const pendingCount = proposals.filter((p) => p.status === "pending").length;

  const adminChatIdList = adminChatIds
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const appendChatId = (chatId: string) => {
    const clean = chatId.trim();
    if (!clean) return;
    if (!adminChatIdList.includes(clean)) {
      setAdminChatIdsDraft([...adminChatIdList, clean].join(","));
    }
  };

  const removeChatId = (chatId: string) => {
    setAdminChatIdsDraft(adminChatIdList.filter((id) => id !== chatId).join(","));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-emerald-50 p-2.5 text-[#1f6a52]">
            <Bot className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Quản lý Bot Zalo & Cố vấn AI (Human-in-the-Loop)</h2>
            <p className="text-xs text-slate-500">
              AI chỉ tổng hợp lỗi hệ thống &amp; đề xuất chiến lược Marketing hằng ngày qua Zalo Bot. Mọi hành động chỉ chạy khi bạn nhắn <b>DUYET</b> hoặc bấm duyệt tại đây.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runReportMutation.mutate(true)}
            disabled={runReportMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#17513e] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            {runReportMutation.isPending ? "Đang tổng hợp..." : "Chạy & gửi báo cáo ngay"}
          </button>
          <button
            type="button"
            onClick={() => refreshAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Làm mới
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("config")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold ${
            activeTab === "config" ? "bg-[#1f6a52] text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <KeyRound className="h-4 w-4" />
          Cấu hình Bot & Lịch chạy
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("approvals")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold ${
            activeTab === "approvals" ? "bg-[#1f6a52] text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Đề xuất AI chờ duyệt ({pendingCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("reports")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold ${
            activeTab === "reports" ? "bg-[#1f6a52] text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <FileBarChart2 className="h-4 w-4" />
          Báo cáo & Log lỗi ({errors.length})
        </button>
      </div>

      {activeTab === "config" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">1. Thông tin kết nối Bot ThuBui</h3>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabledDraft(e.target.checked)}
                  className="h-4 w-4 accent-[#1f6a52]"
                />
                Bật Bot Zalo
              </label>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>URL nhận sự kiện (Copy dán sang Zalo Bot Manager)</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(webhookUrl);
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-[#1f6a52] hover:underline"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUrl ? "Đã copy" : "Copy URL"}
                </button>
              </div>
              <input
                type="text"
                readOnly
                value={webhookUrl}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Secret Token từ Zalo {cfg?.webhook_secret_set ? `(Đang lưu: ${cfg.webhook_secret_masked})` : "(Copy từ Zalo Bot Manager dán vào đây)"}
              </label>
              <div className="flex gap-2">
                <input
                  type={showSecret ? "text" : "password"}
                  autoComplete="new-password"
                  value={webhookSecret}
                  onChange={(e) => setWebhookSecret(e.target.value)}
                  placeholder="Dán Secret Token từ Zalo Bot Manager (để trống nếu giữ nguyên)"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  className="rounded-lg border border-slate-200 px-3 text-slate-600 hover:bg-slate-50"
                >
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Bot Token {cfg?.bot_token_set ? `(Đang lưu: ${cfg.bot_token_masked})` : "(Chưa lưu)"}
              </label>
              <div className="flex gap-2">
                <input
                  type={showToken ? "text" : "password"}
                  autoComplete="new-password"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder="Dán Bot Token từ Zalo Bot Manager (để trống nếu giữ nguyên)"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  className="rounded-lg border border-slate-200 px-3 text-slate-600 hover:bg-slate-50"
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Chế độ nhận tin</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModeDraft("webhook")}
                  className={`rounded-lg border p-2.5 text-left text-xs ${
                    mode === "webhook" ? "border-[#1f6a52] bg-emerald-50/70 text-[#1f6a52]" : "border-slate-200 text-slate-600"
                  }`}
                >
                  <div className="font-bold">Webhook (Mặc định)</div>
                  <div className="mt-0.5 text-[11px] opacity-80">Dùng URL nhận sự kiện &amp; Secret Token của Zalo.</div>
                </button>
                <button
                  type="button"
                  onClick={() => setModeDraft("polling")}
                  className={`rounded-lg border p-2.5 text-left text-xs ${
                    mode === "polling" ? "border-[#1f6a52] bg-emerald-50/70 text-[#1f6a52]" : "border-slate-200 text-slate-600"
                  }`}
                >
                  <div className="font-bold">Polling (Local)</div>
                  <div className="mt-0.5 text-[11px] opacity-80">Chỉ bật khi chạy máy local chưa có HTTPS.</div>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-4 py-2 text-xs font-bold text-white hover:bg-[#17513e] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                Lưu cấu hình
              </button>
              <button
                type="button"
                onClick={() => testMutation.mutate(false)}
                disabled={testMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Wifi className="h-4 w-4" />
                Kiểm tra Bot
              </button>
              <button
                type="button"
                onClick={() => testMutation.mutate(true)}
                disabled={testMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
              >
                <Send className="h-4 w-4" />
                Gửi tin nhắn thử
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800">2. Quyền Admin nhận báo cáo & Lịch chạy hằng ngày</h3>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">
                  Danh sách Admin được phép ra lệnh ({adminChatIdList.length} người)
                </label>
                <button
                  type="button"
                  onClick={() => detectChatsMutation.mutate()}
                  disabled={detectChatsMutation.isPending}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1f6a52] hover:underline"
                >
                  <Search className="h-3.5 w-3.5" />
                  {detectChatsMutation.isPending ? "Đang quét..." : "Quét lấy Chat ID mới nhắn"}
                </button>
              </div>

              {adminChatIdList.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {adminChatIdList.map((id, idx) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-semibold text-[#1f6a52]"
                    >
                      <span>Admin #{idx + 1}:</span>
                      <code className="font-mono text-[11px]">{id}</code>
                      <button
                        type="button"
                        onClick={() => removeChatId(id)}
                        className="ml-0.5 rounded px-1 text-rose-500 hover:bg-rose-100 hover:text-rose-700"
                        title="Xóa người này"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-amber-700">Chưa có Admin nào được thêm.</p>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newChatIdInput}
                  onChange={(e) => setNewChatIdInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      appendChatId(newChatIdInput);
                      setNewChatIdInput("");
                    }
                  }}
                  placeholder="Nhập thêm Chat ID / User ID người khác rồi bấm + Thêm"
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    appendChatId(newChatIdInput);
                    setNewChatIdInput("");
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  + Thêm người
                </button>
              </div>

              <p className="text-[11px] text-slate-500">
                Mẹo: Mỗi người mở Zalo nhắn cho <b>Bot ThuBui wwb</b> chữ <b>hi</b> rồi bấm &quot;Quét lấy Chat ID mới nhắn&quot; để thêm nhiều người cùng nhận báo cáo và ra lệnh, sau đó bấm <b>Lưu cấu hình</b>.
              </p>

              {detectedChats.length > 0 && (
                <div className="mt-2 space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  {detectedChats.map((c) => (
                    <div key={c.chat_id} className="flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold text-slate-800">{c.display_name}</span>{" "}
                        <span className="text-slate-500">({c.chat_id})</span>
                        {c.last_text ? <span className="ml-2 italic text-slate-500">&ldquo;{c.last_text}&rdquo;</span> : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => appendChatId(c.chat_id)}
                        className="rounded-md bg-[#1f6a52] px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        + Thêm Admin này
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={dailyReportEnabled}
                  onChange={(e) => setDailyReportEnabledDraft(e.target.checked)}
                  className="h-4 w-4 accent-[#1f6a52]"
                />
                Tự động gửi báo cáo mỗi ngày
              </label>

              <div className="rounded-xl border border-slate-200 p-3">
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Clock className="h-3.5 w-3.5" />
                  Giờ gửi báo cáo (Giờ VN)
                </label>
                <input
                  type="time"
                  value={dailyReportTime}
                  onChange={(e) => setDailyReportTimeDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={realtimeAlertEnabled}
                onChange={(e) => setRealtimeAlertEnabledDraft(e.target.checked)}
                className="h-4 w-4 accent-[#1f6a52]"
              />
              Ghi nhận & ưu tiên cảnh báo lỗi token / AI nghiêm trọng
            </label>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-800">Thao tác lệnh nhanh (bấm trực tiếp hoặc nhắn trên Zalo):</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => runReportMutation.mutate(true)}
                  disabled={runReportMutation.isPending}
                  className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-left text-xs hover:bg-emerald-50 disabled:opacity-60"
                >
                  <div className="font-bold text-[#1f6a52]">BAOCAO</div>
                  <div className="text-[11px] text-slate-500">Tạo &amp; gửi báo cáo về Bot</div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("approvals")}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-slate-100"
                >
                  <div className="font-bold text-slate-800">CHODUYET ({pendingCount})</div>
                  <div className="text-[11px] text-slate-500">Xem đề xuất AI chờ duyệt</div>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await refreshAll();
                    setActiveTab("reports");
                  }}
                  className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-left text-xs hover:bg-rose-50"
                >
                  <div className="font-bold text-rose-700">LOI ({errors.length})</div>
                  <div className="text-[11px] text-slate-500">Kiểm tra lỗi &amp; Zalo Token</div>
                </button>
                <button
                  type="button"
                  onClick={() => testMutation.mutate(true)}
                  disabled={testMutation.isPending}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-slate-100 disabled:opacity-60"
                >
                  <div className="font-bold text-slate-800">HELP / TEST</div>
                  <div className="text-[11px] text-slate-500">Gửi tin kiểm tra qua Bot</div>
                </button>
              </div>
              <div className="text-[11px] text-slate-500">
                Trên Zalo bạn cũng có thể nhắn: <b>DUYET &lt;mã&gt;</b> hoặc <b>TUCHOI &lt;mã&gt;</b> (VD: DUYET 12).
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "approvals" && (
        <div className="space-y-3">
          {!proposals.length ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Chưa có đề xuất nào. Bấm &quot;Chạy &amp; gửi báo cáo ngay&quot; để AI phân tích dữ liệu hôm nay và sinh đề xuất chờ bạn duyệt.
            </div>
          ) : (
            proposals.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">#{item.id}</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          item.category === "system"
                            ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {item.category === "system" ? "Hệ thống" : "Marketing"}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${STATUS_BADGE[item.status] || ""}`}>
                        {STATUS_LABEL[item.status] || item.status}
                      </span>
                      <span className="text-[11px] text-slate-400">Ngày {item.report_date}</span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                    <p className="text-xs text-slate-600">{item.summary}</p>
                    {item.execution_result && (
                      <div className="mt-1 rounded-lg bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600">
                        Kết quả: {item.execution_result}
                      </div>
                    )}
                  </div>

                  {item.status === "pending" && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => approveMutation.mutate(item.id)}
                        disabled={approveMutation.isPending}
                        className="rounded-lg bg-[#1f6a52] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#17513e] disabled:opacity-60"
                      >
                        Duyệt &amp; chạy
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectMutation.mutate(item.id)}
                        disabled={rejectMutation.isPending}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Từ chối
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "reports" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <FileBarChart2 className="h-4 w-4 text-[#1f6a52]" />
              Lịch sử báo cáo hằng ngày
            </h3>
            {!reports.length ? (
              <p className="text-xs text-slate-500">Chưa có báo cáo nào được tạo.</p>
            ) : (
              reports.map((r) => {
                let snap: {
                  orders?: { newCount?: number; revenue24h?: number };
                  system?: {
                    errorCount24h?: number;
                    zaloToken?: { status?: string; errorMessage?: string | null };
                  };
                } = {};
                try {
                  snap = r.metrics_snapshot ? JSON.parse(r.metrics_snapshot) : {};
                } catch {
                  snap = {};
                }
                const tokenStatus = snap.system?.zaloToken?.status || "unknown";
                const tokenBad = ["expired", "invalid", "missing"].includes(tokenStatus);
                const isExpanded = expandedReportId === r.id;

                return (
                  <div key={r.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2.5 bg-slate-50/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-800">
                        Báo cáo #{r.id} — {r.report_date}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {r.trigger_type}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            r.delivery_status === "sent"
                              ? "bg-emerald-100 text-[#1f6a52]"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {r.delivery_status === "sent" ? "Đã gửi Bot" : r.delivery_status}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded-lg border border-slate-200 bg-white p-2">
                        <div className="text-[10px] text-slate-400">Đơn mới (24h)</div>
                        <div className="text-sm font-bold text-slate-800">{snap.orders?.newCount ?? 0}</div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white p-2">
                        <div className="text-[10px] text-slate-400">Doanh thu</div>
                        <div className="text-sm font-bold text-[#1f6a52]">
                          {Math.round(Number(snap.orders?.revenue24h || 0)).toLocaleString("vi-VN")}đ
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white p-2">
                        <div className="text-[10px] text-slate-400">Lỗi hệ thống</div>
                        <div className={`text-sm font-bold ${(snap.system?.errorCount24h || 0) > 0 ? "text-rose-600" : "text-slate-800"}`}>
                          {snap.system?.errorCount24h ?? 0}
                        </div>
                      </div>
                      <div className={`rounded-lg border p-2 ${tokenBad ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50/50"}`}>
                        <div className="text-[10px] text-slate-500">Zalo ZNS Token</div>
                        <div className={`text-xs font-bold ${tokenBad ? "text-rose-700" : "text-[#1f6a52]"}`}>
                          {tokenStatus === "invalid"
                            ? "Hết hạn / Lỗi"
                            : tokenStatus === "expired"
                              ? "Đã hết hạn"
                              : tokenStatus === "ok"
                                ? "Còn hạn"
                                : tokenStatus}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedReportId(isExpanded ? null : r.id)}
                      className="text-[11px] font-bold text-[#1f6a52] hover:underline"
                    >
                      {isExpanded ? "Thu gọn nội dung tin nhắn" : "Xem chi tiết nội dung đã gửi Bot"}
                    </button>

                    {isExpanded && (
                      <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-[11px] leading-relaxed text-slate-700">
                        {r.summary_text}
                      </pre>
                    )}
                    {r.delivery_error && <div className="text-[11px] text-rose-600">Ghi chú gửi: {r.delivery_error}</div>}
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <ShieldAlert className="h-4 w-4 text-rose-600" />
              Log lỗi hệ thống gần nhất (API / Chatbot AI / Token / Bot)
            </h3>
            {!errors.length ? (
              <p className="text-xs text-slate-500">Chưa ghi nhận lỗi hệ thống nào.</p>
            ) : (
              <div className="space-y-2 max-h-[560px] overflow-y-auto">
                {errors.map((e) => (
                  <div key={e.id} className="rounded-xl border border-rose-100 bg-rose-50/30 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                        <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] uppercase text-rose-700">
                          {e.source}
                        </span>
                        <span className="truncate">{e.route || "-"}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {new Date(e.occurred_at).toLocaleString("vi-VN")}
                      </span>
                    </div>
                    <div className="text-slate-700 font-medium">{e.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
