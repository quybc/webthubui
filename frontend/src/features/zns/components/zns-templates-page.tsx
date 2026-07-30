"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, RefreshCw, Send } from "lucide-react";
import { templateTestSchema, type TemplateTestFormValues } from "../schemas/zns.schemas";
import type { ZnsTemplate } from "../types/zns.types";
import { useSendZnsTemplateTest, useSyncZnsTemplates, useZnsTemplates } from "../hooks/use-zns";
import { useZnsToast } from "./zns-toast";
import { ZnsConfirmModal, ZnsEmptyState, ZnsErrorState, ZnsPageHeader, ZnsSkeleton, ZnsStatusBadge, ZnsTableShell } from "./zns-ui";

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
                          <Link href={`/admin/zns/messages?templateId=${item.templateId}`} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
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
