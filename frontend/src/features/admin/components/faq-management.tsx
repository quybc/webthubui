"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Edit2, ExternalLink, Eye, EyeOff, KeyRound, Plus, RefreshCw, Trash2, Wifi, XCircle } from "lucide-react";
import {
  listAdminFaqs,
  createAdminFaq,
  updateAdminFaq,
  deleteAdminFaq,
  getAdminChatbotKey,
  updateAdminChatbotKey,
  testAdminChatbotKey,
  listAdminChatbotModels,
  type ChatbotProvider,
} from "../api/admin.api";
import type { AdminFAQ } from "../types/admin.types";

const PROVIDER_META: Record<
  ChatbotProvider,
  { label: string; defaultUrl: string; defaultModel: string; hint: string; docsUrl?: string }
> = {
  claude: {
    label: "Claude API (bên thứ 3)",
    defaultUrl: "https://api.anthropic.com",
    defaultModel: "claude-sonnet-4-20250514",
    hint: "Tự động nối /v1/messages nếu URL chưa có.",
  },
  openai: {
    label: "OpenAI-compatible",
    defaultUrl: "https://api.openai.com",
    defaultModel: "gpt-4o-mini",
    hint: "Dùng cho proxy Claude/GPT chuẩn /v1/chat/completions.",
  },
  gemini: {
    label: "Google Gemini",
    defaultUrl: "https://generativelanguage.googleapis.com",
    defaultModel: "gemini-2.5-flash",
    hint: "Lấy key miễn phí tại Google AI Studio.",
    docsUrl: "https://aistudio.google.com/app/apikey",
  },
};

/**
 * FAQ Management Tab - Quản lý câu hỏi gợi ý Chatbot cho Admin
 */
export default function FaqManagement({
  canManageFaqs = true,
  canManageChatbot = true,
}: {
  canManageFaqs?: boolean;
  canManageChatbot?: boolean;
}) {
  const qc = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<AdminFAQ | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [provider, setProvider] = useState<ChatbotProvider>("claude");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState(PROVIDER_META.claude.defaultModel);
  const [geminiKey, setGeminiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [isSuccessMessage, setIsSuccessMessage] = useState(false);
  const [keyError, setKeyError] = useState("");
  const [testResult, setTestResult] = useState<{ connected: boolean; message: string } | null>(null);
  const [availableModels, setAvailableModels] = useState<Array<{ id: string; label: string }>>([]);
  const [manualModelMode, setManualModelMode] = useState(false);

  const { data: configData, isLoading: isLoadingConfig } = useQuery({
    queryKey: ["admin-chatbot-config"],
    queryFn: getAdminChatbotKey,
    enabled: canManageChatbot,
  });

  const loadModelsMutation = useMutation({
    mutationFn: (override?: Partial<{ provider: ChatbotProvider; base_url: string; key: string }>) =>
      listAdminChatbotModels({
        provider: override?.provider ?? provider,
        base_url: override?.base_url ?? baseUrl.trim(),
        ...((override?.key ?? geminiKey.trim()) ? { key: override?.key ?? geminiKey.trim() } : {}),
      }),
    onSuccess: (res) => {
      const list = Array.isArray(res?.models) ? res.models : [];
      setAvailableModels(list);
      if (list.length > 0) setManualModelMode(false);
    },
    onError: (err: unknown) => {
      setKeyError(err instanceof Error ? err.message : "Không tải được danh sách model.");
    },
  });

  useEffect(() => {
    if (!configData) return;
    const p: ChatbotProvider = configData.provider || "gemini";
    setProvider(p);
    setBaseUrl(configData.base_url || "");
    setModel(configData.model || PROVIDER_META[p].defaultModel);
    if (configData.is_set) {
      loadModelsMutation.mutate({ provider: p, base_url: configData.base_url || "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configData]);

  const updateKeyMutation = useMutation({
    mutationFn: () =>
      updateAdminChatbotKey({
        provider,
        base_url: baseUrl.trim(),
        model: model.trim() || PROVIDER_META[provider].defaultModel,
        ...(geminiKey.trim() ? { key: geminiKey.trim() } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-chatbot-config"] });
      setGeminiKey("");
      setKeyError("");
      setTestResult(null);
      setIsSuccessMessage(true);
      setTimeout(() => setIsSuccessMessage(false), 3000);
    },
    onError: (err: unknown) => {
      setKeyError(err instanceof Error ? err.message : "Không thể lưu cấu hình API.");
    },
  });

  const testKeyMutation = useMutation({
    mutationFn: () =>
      testAdminChatbotKey({
        provider,
        base_url: baseUrl.trim(),
        model: model.trim() || PROVIDER_META[provider].defaultModel,
        ...(geminiKey.trim() ? { key: geminiKey.trim() } : {}),
      }),
    onSuccess: (res) => {
      setKeyError("");
      setTestResult({ connected: Boolean(res?.connected), message: res?.message || "Đã kiểm tra kết nối." });
    },
    onError: (err: unknown) => {
      setTestResult({
        connected: false,
        message: err instanceof Error ? err.message : "Không thể kiểm tra kết nối API.",
      });
    },
  });

  const isKeySet = Boolean(configData?.is_set);
  const maskedKey = configData?.key || "";
  const activeMeta = PROVIDER_META[provider];

  const handleSelectProvider = (next: ChatbotProvider) => {
    setProvider(next);
    setModel(PROVIDER_META[next].defaultModel);
    if (next === "gemini") setBaseUrl("");
    setAvailableModels([]);
    setManualModelMode(false);
    setTestResult(null);
    setKeyError("");
  };

  const { data: faqs = [], isLoading } = useQuery({
    queryKey: ["admin-faqs"],
    queryFn: listAdminFaqs,
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = { question, answer, is_active: isActive };
      if (editingFaq) {
        return updateAdminFaq(editingFaq.id, payload);
      }
      return createAdminFaq(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-faqs"] });
      closeModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminFaq,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-faqs"] }),
  });

  const openModal = (faq: AdminFAQ | null = null) => {
    setEditingFaq(faq);
    setQuestion(faq ? faq.question : "");
    setAnswer(faq ? faq.answer : "");
    setIsActive(faq ? faq.is_active : true);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setEditingFaq(null);
    setQuestion("");
    setAnswer("");
    setIsActive(true);
    setIsModalOpen(false);
  };

  return (
    <article className="space-y-6 rounded-2xl border border-[#dbe7e4] bg-white p-5 shadow-sm">
      {/* Cấu hình API AI (Chatbot) */}
      {canManageChatbot ? (
        <div className="space-y-4 rounded-2xl border border-[#dbe7e4] bg-[#f8fbfa] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6f2ee] text-[#1f6a52]">
                <KeyRound size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1e2f2a]">Kết nối AI Chatbot (API URL &amp; Key)</h3>
                <p className="text-xs text-[#4b635c]">
                  Hỗ trợ Claude API bên thứ 3, OpenAI-compatible proxy hoặc Google Gemini.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                  testResult
                    ? testResult.connected
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                    : isKeySet
                      ? "border-[#cfe2dc] bg-white text-[#1f6a52]"
                      : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    testResult
                      ? testResult.connected
                        ? "bg-emerald-500"
                        : "bg-rose-500"
                      : isKeySet
                        ? "bg-[#1f6a52]"
                        : "bg-amber-500"
                  }`}
                />
                {testResult
                  ? testResult.connected
                    ? "Đã kết nối"
                    : "Lỗi kết nối"
                  : isKeySet
                    ? "Đã lưu Key"
                    : "Chưa cấu hình"}
              </span>

              <button
                type="button"
                onClick={() => testKeyMutation.mutate()}
                disabled={testKeyMutation.isPending || isLoadingConfig}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1f6a52]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#1f6a52] transition hover:bg-[#edf4f2] disabled:opacity-50"
              >
                <Wifi size={14} />
                {testKeyMutation.isPending ? "Đang kiểm tra..." : "Kiểm tra kết nối"}
              </button>
            </div>
          </div>

          {/* Chọn nhà cung cấp */}
          <div className="flex flex-wrap gap-2">
            {(["claude", "openai", "gemini"] as ChatbotProvider[]).map((key) => {
              const active = provider === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectProvider(key)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "border-[#1f6a52] bg-[#1f6a52] text-white"
                      : "border-[#dbe7e4] bg-white text-[#4b635c] hover:border-[#1f6a52]/50"
                  }`}
                >
                  {PROVIDER_META[key].label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wide text-[#5d736c]">
                  API Base URL
                </label>
                {activeMeta.docsUrl ? (
                  <a
                    href={activeMeta.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1f6a52] hover:underline"
                  >
                    Lấy key <ExternalLink size={11} />
                  </a>
                ) : null}
              </div>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => {
                  setBaseUrl(e.target.value);
                  setTestResult(null);
                  setKeyError("");
                }}
                placeholder={activeMeta.defaultUrl}
                disabled={isLoadingConfig || provider === "gemini"}
                className="w-full rounded-lg border border-[#dbe7e4] bg-white px-3 py-2 text-xs text-neutral-800 focus:border-[#1f6a52] focus:outline-none disabled:bg-neutral-100 disabled:text-neutral-500"
              />
              <p className="text-[10px] text-[#6d827b]">{activeMeta.hint}</p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wide text-[#5d736c]">
                  Model {availableModels.length > 0 ? `(${availableModels.length})` : ""}
                </label>
                <div className="flex items-center gap-2">
                  {availableModels.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setManualModelMode((v) => !v)}
                      className="text-[11px] font-semibold text-neutral-500 hover:text-[#1f6a52]"
                    >
                      {manualModelMode ? "Chọn từ danh sách" : "Nhập tay"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => loadModelsMutation.mutate(undefined)}
                    disabled={loadModelsMutation.isPending || isLoadingConfig}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1f6a52] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw size={11} className={loadModelsMutation.isPending ? "animate-spin" : ""} />
                    {loadModelsMutation.isPending ? "Đang tải..." : "Tải model"}
                  </button>
                </div>
              </div>
              {availableModels.length > 0 && !manualModelMode ? (
                <select
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    setTestResult(null);
                  }}
                  disabled={isLoadingConfig}
                  className="w-full rounded-lg border border-[#dbe7e4] bg-white px-3 py-2 text-xs font-medium text-neutral-800 focus:border-[#1f6a52] focus:outline-none"
                >
                  {model && !availableModels.some((m) => m.id === model) && (
                    <option value={model}>{model} (hiện tại)</option>
                  )}
                  {availableModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    setTestResult(null);
                  }}
                  placeholder={activeMeta.defaultModel}
                  disabled={isLoadingConfig}
                  className="w-full rounded-lg border border-[#dbe7e4] bg-white px-3 py-2 text-xs text-neutral-800 focus:border-[#1f6a52] focus:outline-none"
                />
              )}
              <p className="text-[10px] text-[#6d827b]">
                {availableModels.length > 0 && !manualModelMode
                  ? "Chọn model bạn thích rồi bấm Lưu cấu hình hoặc Kiểm tra kết nối."
                  : `Ví dụ: ${activeMeta.defaultModel} (bấm "Tải model" để lấy danh sách từ key)`}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wide text-[#5d736c]">
              API Key{" "}
              {isKeySet && maskedKey ? (
                <span className="font-normal normal-case text-neutral-500">(Hiện tại: {maskedKey})</span>
              ) : null}
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[260px] flex-1">
                <input
                  type={showKey ? "text" : "password"}
                  autoComplete="new-password"
                  value={geminiKey}
                  onChange={(e) => {
                    setGeminiKey(e.target.value);
                    setKeyError("");
                  }}
                  placeholder={
                    isLoadingConfig
                      ? "Đang tải trạng thái..."
                      : isKeySet
                        ? "Để trống nếu giữ nguyên Key cũ, hoặc dán Key mới..."
                        : "Dán API Key (sk-... / AIza...) vào đây"
                  }
                  className="w-full rounded-lg border border-[#dbe7e4] bg-white py-2 pl-3 pr-10 text-sm focus:border-[#1f6a52] focus:outline-none"
                  disabled={isLoadingConfig}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? "Ẩn API Key" : "Hiện API Key"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => updateKeyMutation.mutate()}
                disabled={updateKeyMutation.isPending || isLoadingConfig}
                className="rounded-lg bg-[#1f6a52] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#18523f] disabled:opacity-50"
              >
                {updateKeyMutation.isPending ? "Đang lưu..." : "Lưu cấu hình"}
              </button>
            </div>
          </div>

          {isSuccessMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              <CheckCircle2 size={14} className="shrink-0" />
              <span>Đã lưu cấu hình AI Chatbot! Bấm &quot;Kiểm tra kết nối&quot; để xác nhận hoạt động.</span>
            </div>
          )}

          {keyError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <XCircle size={14} className="shrink-0" />
              <span>{keyError}</span>
            </div>
          )}

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                testResult.connected
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {testResult.connected ? (
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
              ) : (
                <XCircle size={14} className="mt-0.5 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>
      ) : null}

      <hr className="border-t border-[#edf2f7]" />

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e2f2a]">Quản lý Gợi Ý Chatbot (FAQ)</h2>
          <p className="text-sm text-[#4b635c]">Cấu hình các câu hỏi nhanh hiển thị trên khung chat cho khách hàng.</p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#18523f]"
        >
          <Plus size={16} />
          Thêm Câu Hỏi
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-neutral-500">Đang tải danh sách...</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#edf2f7]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-[#f8fafc] text-left text-xs uppercase text-[#7a8f88]">
                <th className="px-4 py-3">Câu hỏi</th>
                <th className="px-4 py-3">Câu trả lời tự động</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {faqs.map((faq) => (
                <tr key={faq.id} className="border-b border-[#edf2f7] hover:bg-neutral-50 last:border-0">
                  <td className="px-4 py-3 font-medium text-[#1e2f2a]">{faq.question}</td>
                  <td className="px-4 py-3 text-neutral-600 max-w-xs truncate">{faq.answer}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        faq.is_active ? "bg-green-100 text-green-700" : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {faq.is_active ? "Kích hoạt" : "Mất kính"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openModal(faq)}
                        className="inline-flex items-center rounded-md p-1.5 text-blue-600 hover:bg-blue-50"
                        title="Chỉnh sửa"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => confirm("Xác nhận xóa câu hỏi này?") && deleteMutation.mutate(faq.id)}
                        className="inline-flex items-center rounded-md p-1.5 text-red-600 hover:bg-red-50"
                        title="Xóa"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!faqs.length && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-neutral-500">
                    Chưa có câu hỏi gợi ý nào được tạo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-[480px] rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#1e2f2a] mb-4">
              {editingFaq ? "Chỉnh Sửa Câu Hỏi" : "Thêm Câu Hỏi Mới"}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-600">Câu hỏi gợi ý</label>
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ví dụ: Phí vận chuyển thế nào?"
                  className="mt-1 w-full rounded-xl border border-[#dbe7e4] px-3 py-2 text-sm focus:border-[#1f6a52] focus:outline-none focus:ring-1 focus:ring-[#1f6a52]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-600">Câu trả lời tự động</label>
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  rows={4}
                  placeholder="Nội dung sẽ dán trả lời lại cho khách..."
                  className="mt-1 w-full rounded-xl border border-[#dbe7e4] px-3 py-2 text-sm focus:border-[#1f6a52] focus:outline-none focus:ring-1 focus:ring-[#1f6a52]"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Kích hoạt hiển thị cho người dùng
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-[#dbe7e4] px-4 py-2 text-sm font-medium hover:bg-neutral-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => mutation.mutate()}
                disabled={mutation.isPending || !question.trim() || !answer.trim()}
                className="rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#18523f] disabled:opacity-50"
              >
                {mutation.isPending ? "Đang lưu..." : "Lưu lại"}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
