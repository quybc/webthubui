"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, RefreshCw, Send } from "lucide-react";
import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";
import { templateTestSchema, type TemplateTestFormValues } from "../schemas/zns.schemas";
import type { ZnsTemplate } from "../types/zns.types";
import { useSendZnsTemplateTest, useSyncZnsTemplates, useZnsTemplates } from "../hooks/use-zns";
import { useZnsToast } from "./zns-toast";
import { ZnsConfirmModal, ZnsEmptyState, ZnsErrorState, ZnsPageHeader, ZnsSkeleton, ZnsStatusBadge, ZnsTableShell } from "./zns-ui";

const NOTES_STORAGE_KEY = "zns_template_notes";

const getDefaultNote = (item: ZnsTemplate) =>
  item.templateId === "615725" || item.name.toLowerCase().includes("xác nhận đơn hàng")
    ? "Dùng để gửi mã OTP"
    : "";

const getBindingCodeForTemplate = (item: ZnsTemplate) => {
  if (item.templateId === "615725" || item.name.toLowerCase().includes("xác nhận đơn hàng")) {
    return "forgot_password_otp";
  }
  if (item.templateId === "605774" || item.type === "loyalty") {
    return "delivery_completed_points";
  }
  return null;
};

type BindingRecord = {
  code: string;
  name?: string;
  category?: string;
  trigger_type?: string;
  zalo_template_id?: string;
  description?: string;
  send_mode?: string;
  is_auto_enabled?: boolean;
  is_active?: boolean;
  variable_mapping?: Record<string, string>;
  default_values?: Record<string, string>;
};

const parseVariables = (value: string) => {
  try {
    return JSON.parse(value || "{}") as Record<string, string>;
  } catch {
    return {};
  }
};

export function ZnsTemplatesPage() {
  const templates = useZnsTemplates();
  const syncTemplates = useSyncZnsTemplates();
  const sendTest = useSendZnsTemplateTest();
  const { showToast } = useZnsToast();
  const [preview, setPreview] = useState<ZnsTemplate | null>(null);
  const [testing, setTesting] = useState<ZnsTemplate | null>(null);
  // shortcut: lưu ghi chú ở localStorage, chuyển sang API nếu cần đồng bộ nhiều máy admin
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [bindings, setBindings] = useState<Record<string, BindingRecord>>({});
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadBindings = async () => {
    try {
      const res = await api.get<ApiResponse<BindingRecord[]>>("/api/admin/zalo/template-bindings");
      if (res.data?.success && Array.isArray(res.data.data)) {
        const map: Record<string, BindingRecord> = {};
        res.data.data.forEach((b) => {
          map[b.code] = b;
        });
        setBindings(map);
      }
    } catch {}
  };

  useEffect(() => {
    loadBindings();
  }, []);

  const handleToggleActive = async (item: ZnsTemplate) => {
    const code = getBindingCodeForTemplate(item);
    if (!code) {
      showToast("Mẫu này chưa gắn luồng gửi tự động.", "error");
      return;
    }
    const existing = bindings[code];
    const isCurrentlyOn =
      Boolean(existing?.is_active) &&
      Boolean(existing?.is_auto_enabled) &&
      String(existing?.zalo_template_id || "") === item.templateId;
    const nextState = !isCurrentlyOn;

    const payload: BindingRecord =
      code === "delivery_completed_points"
        ? {
            code,
            name: existing?.name || "Đã giao hàng + nhận điểm",
            category: "transactional",
            trigger_type: "delivery_completed",
            zalo_template_id: item.templateId,
            description: "Tự động gửi điểm tích lũy tới Zalo khi đơn hàng hoàn thành.",
            send_mode: "production",
            is_active: nextState,
            is_auto_enabled: nextState,
            variable_mapping: {
              customer_name: "context.customer_name",
              customer_code: "context.customer_code",
              order_code: "context.order_code",
              order_date: "context.order_date",
              price: "context.price",
              point: "context.point",
              total_point: "context.total_point",
              note: "context.note",
            },
            default_values: existing?.default_values || {
              note: "Cảm ơn quý khách!",
            },
          }
        : {
            code,
            name: existing?.name || "OTP quên mật khẩu & đăng ký",
            category: "transactional",
            trigger_type: "otp",
            zalo_template_id: item.templateId,
            description: "Template ZBS dùng gửi mã OTP.",
            send_mode: "production",
            is_active: nextState,
            is_auto_enabled: nextState,
            variable_mapping: existing?.variable_mapping || {
              otp: "context.otp",
              code: "context.code",
              otp_code: "context.otp_code",
              expiry_minutes: "context.expiry_minutes",
            },
            default_values: existing?.default_values || {},
          };

    setTogglingId(item.templateId);
    try {
      await api.post("/api/admin/zalo/template-bindings", payload);
      await loadBindings();
      showToast(
        nextState
          ? `Đã BẬT tự động gửi mẫu ${item.name} (${item.templateId})`
          : `Đã TẮT tự động gửi mẫu ${item.name} (${item.templateId})`,
        "success",
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không cập nhật được trạng thái", "error");
    } finally {
      setTogglingId(null);
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(NOTES_STORAGE_KEY);
      if (raw) setNotes(JSON.parse(raw));
    } catch {}
  }, []);

  const updateNote = (templateId: string, value: string) => {
    setNotes((prev) => {
      const next = { ...prev, [templateId]: value };
      try {
        localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const { register, handleSubmit, reset, formState: { errors } } = useForm<TemplateTestFormValues>({
    resolver: zodResolver(templateTestSchema),
    defaultValues: {
      phone: "",
      templateId: "",
      variablesText: "{\n  \"customer_name\": \"Khách test\"\n}",
    },
  });

  const openTest = (template: ZnsTemplate) => {
    setTesting(template);
    reset({
      phone: "",
      templateId: template.templateId,
      variablesText: JSON.stringify(Object.fromEntries(template.variables.map((key) => [key, key.toLowerCase().includes("otp") ? "123456" : "Test"])), null, 2),
    });
  };

  return (
    <div className="space-y-5">
      <ZnsPageHeader
        title="Mẫu Template ZNS"
        action={
          <button
            type="button"
            onClick={async () => {
              try {
                await syncTemplates.mutateAsync();
                showToast("Đã đồng bộ template từ Zalo", "success");
              } catch (error) {
                showToast(error instanceof Error ? error.message : "Đồng bộ thất bại", "error");
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#16513e] shadow-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Đồng bộ từ Zalo
          </button>
        }
      />

      {templates.isLoading ? <ZnsSkeleton rows={5} /> : null}
      {templates.isError ? <ZnsErrorState message="Không tải được danh sách template." onRetry={() => templates.refetch()} /> : null}

      {templates.data ? (
        templates.data.length === 0 ? <ZnsEmptyState title="Chưa có template ZNS đã đồng bộ" /> : (
          <ZnsTableShell>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="bg-slate-50 dark:bg-[#1a382e]/50 text-left text-xs font-bold uppercase text-slate-500 dark:text-emerald-400">
                  <tr>
                    <th className="px-4 py-3">Template ID</th>
                    <th className="px-4 py-3">Tên mẫu</th>
                    <th className="px-4 py-3">Loại</th>
                    <th className="px-4 py-3">Duyệt</th>
                    <th className="px-4 py-3">Hoạt động</th>
                    <th className="px-4 py-3">Ghi chú</th>
                    <th className="px-4 py-3">Biến dữ liệu</th>
                    <th className="px-4 py-3">Luồng dùng</th>
                    <th className="px-4 py-3">Đồng bộ cuối</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {templates.data.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-[#1f3f38]/30">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700 dark:text-slate-200">{item.templateId}</td>
                      <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-100">{item.name}</td>
                      <td className="px-4 py-3"><ZnsStatusBadge status={item.type} /></td>
                      <td className="px-4 py-3"><ZnsStatusBadge status={item.status} /></td>
                      <td className="px-4 py-3">
                        {(() => {
                          const code = getBindingCodeForTemplate(item);
                          const existing = code ? bindings[code] : undefined;
                          const isOn =
                            Boolean(existing?.is_active) &&
                            Boolean(existing?.is_auto_enabled) &&
                            String(existing?.zalo_template_id || "") === item.templateId;
                          const disabled = !code || item.status !== "approved" || togglingId === item.templateId;
                          return (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isOn}
                              disabled={disabled}
                              onClick={() => handleToggleActive(item)}
                              title={
                                item.status !== "approved"
                                  ? "Mẫu chưa được Zalo duyệt"
                                  : isOn
                                    ? "Đang bật — bấm để tắt"
                                    : "Đang tắt — bấm để bật"
                              }
                              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                isOn ? "bg-[#1f6a52]" : "bg-slate-200"
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                  isOn ? "translate-x-6" : "translate-x-1"
                                }`}
                              />
                            </button>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3 min-w-[200px]">
                        <input
                          type="text"
                          value={notes[item.templateId] ?? getDefaultNote(item)}
                          onChange={(e) => updateNote(item.templateId, e.target.value)}
                          placeholder="Thêm ghi chú..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#1f6a52] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{item.variables.join(", ") || "-"}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{item.usedByCount}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{new Date(item.lastSyncedAt).toLocaleString("vi-VN")}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => setPreview(item)} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Xem trước">
                            <Eye className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => openTest(item)} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Gửi thử">
                            <Send className="h-4 w-4" />
                          </button>
                          <Link href={`/quan-li-thu-bui-shop/zns/messages?templateId=${item.templateId}`} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                            Lịch sử
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ZnsTableShell>
        )
      ) : null}

      <ZnsConfirmModal
        open={Boolean(preview)}
        title={preview?.name || "Xem trước template"}
        description={preview?.previewText || ""}
        confirmText="Đóng"
        onClose={() => setPreview(null)}
        onConfirm={() => setPreview(null)}
      />

      {testing ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs px-4">
          <form
            className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-xl"
            onSubmit={handleSubmit(async (values) => {
              try {
                await sendTest.mutateAsync({
                  phone: values.phone,
                  templateId: values.templateId,
                  variables: parseVariables(values.variablesText),
                });
                showToast("Đã gửi tin test thành công", "success");
                setTesting(null);
              } catch (error) {
                showToast(error instanceof Error ? error.message : "Gửi test thất bại", "error");
              }
            })}
          >
            <div className="text-base font-bold text-slate-900 dark:text-white">Gửi thử: {testing.name}</div>
            <div className="mt-4 grid gap-3">
              <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
                Số điện thoại
                <input {...register("phone")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" />
                {errors.phone ? <span className="text-xs text-rose-600">{errors.phone.message}</span> : null}
              </label>
              <input type="hidden" {...register("templateId")} />
              <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
                Biến gửi test
                <textarea rows={8} {...register("variablesText")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white" />
                {errors.variablesText ? <span className="text-xs text-rose-600">{errors.variablesText.message}</span> : null}
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setTesting(null)} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                Đóng
              </button>
              <button disabled={sendTest.isPending} className="rounded-lg bg-[#1f6a52] px-3 py-2 text-sm font-bold text-white hover:bg-[#16513e] disabled:opacity-60">
                Gửi test
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
