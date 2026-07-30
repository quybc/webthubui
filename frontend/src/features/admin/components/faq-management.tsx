"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { listAdminFaqs, createAdminFaq, updateAdminFaq, deleteAdminFaq, getAdminChatbotKey, updateAdminChatbotKey } from "../api/admin.api";
import type { AdminFAQ } from "../types/admin.types";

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

  const [geminiKey, setGeminiKey] = useState("");
  const [isSuccessMessage, setIsSuccessMessage] = useState(false);

  const { data: configData, isLoading: isLoadingConfig } = useQuery({
    queryKey: ["admin-chatbot-config"],
    queryFn: getAdminChatbotKey,
    enabled: canManageChatbot,
  });

  const updateKeyMutation = useMutation({
    mutationFn: updateAdminChatbotKey,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-chatbot-config"] });
      setIsSuccessMessage(true);
      setTimeout(() => setIsSuccessMessage(false), 3000);
    },
  });

  useEffect(() => {
    if (configData?.key) {
      setGeminiKey(configData.key);
    }
  }, [configData]);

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
      {/* Cấu hình Gemini API Key */}
      {canManageChatbot ? <div className="rounded-xl border border-dashed border-[#dbe7e4] bg-[#edf4f2]/40 p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#1e2f2a]">Cấu hình Gemini API Key (Chatbot)</h3>
        <p className="text-xs text-[#4b635c]">
          Khi Key hết hạn hoặc lỗi, bạn hãy nhập Key mới vào đây để kích hoạt lại Chatbot.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder={isLoadingConfig ? "Đang tải Key..." : "Nhập Gemini API Key mới tại đây"}
            className="flex-1 min-w-[300px] rounded-lg border border-[#dbe7e4] px-3 py-2 text-sm bg-white focus:border-[#1f6a52] focus:outline-none"
            disabled={isLoadingConfig}
          />
          <button
            type="button"
            onClick={() => updateKeyMutation.mutate(geminiKey)}
            disabled={updateKeyMutation.isPending || isLoadingConfig}
            className="rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#18523f] disabled:opacity-50"
          >
            {updateKeyMutation.isPending ? "Đang lưu..." : "Cập nhật Key"}
          </button>
        </div>
        {isSuccessMessage && (
          <p className="text-xs font-semibold text-green-600">✓ Cập nhật Gemini API Key thành công!</p>
        )}
      </div> : null}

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
