"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Settings2 } from "lucide-react";
import { automationFormSchema, type AutomationFormSubmitValues, type AutomationFormValues } from "../schemas/zns.schemas";
import type { ZnsAutomation } from "../types/zns.types";
import { useSaveZnsAutomation, useZnsAutomations, useZnsTemplates } from "../hooks/use-zns";
import { useZnsToast } from "./zns-toast";
import { ZnsEmptyState, ZnsErrorState, ZnsPageHeader, ZnsSkeleton, ZnsStatusBadge, ZnsTableShell } from "./zns-ui";

const defaultMapping = "{\n  \"otp_code\": \"context.otp_code\",\n  \"expiry_minutes\": \"context.expiry_minutes\"\n}";

export function ZnsAutomationsPage() {
  const automations = useZnsAutomations();
  const templates = useZnsTemplates();
  const saveAutomation = useSaveZnsAutomation();
  const { showToast } = useZnsToast();
  const [editing, setEditing] = useState<ZnsAutomation | null>(null);
  const approvedTemplates = templates.data?.filter((template) => template.status === "approved") || [];
  const { register, handleSubmit, reset, formState: { errors } } = useForm<AutomationFormValues, unknown, AutomationFormSubmitValues>({
    resolver: zodResolver(automationFormSchema),
    defaultValues: {
      name: "",
      eventCode: "",
      templateId: "",
      enabled: true,
      delaySeconds: 0,
      retryCount: 1,
      fallbackChannel: "manual_cskh",
      variableMappingText: defaultMapping,
    },
  });

  const openEditor = (item: ZnsAutomation) => {
    setEditing(item);
    reset({
      id: item.id,
      name: item.name,
      eventCode: item.eventCode,
      templateId: item.templateId,
      enabled: item.enabled,
      delaySeconds: item.delaySeconds,
      retryCount: item.retryCount,
      fallbackChannel: item.fallbackChannel,
      variableMappingText: JSON.stringify(item.variableMapping, null, 2),
    });
  };

  return (
    <div className="space-y-5">
      <ZnsPageHeader title="Luồng gửi tự động" />
      {automations.isLoading ? <ZnsSkeleton rows={4} /> : null}
      {automations.isError ? <ZnsErrorState message="Không tải được danh sách luồng tự động." onRetry={() => automations.refetch()} /> : null}

      {automations.data ? (
        automations.data.length === 0 ? <ZnsEmptyState title="Chua co luong tu dong nao dang dung template Zalo da duyet" /> : (
          <ZnsTableShell>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="bg-slate-50 dark:bg-[#1a382e]/50 text-left text-xs font-bold uppercase text-slate-500 dark:text-emerald-400">
                  <tr>
                    <th className="px-4 py-3">Tên luồng</th>
                    <th className="px-4 py-3">Event code</th>
                    <th className="px-4 py-3">Template ID</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Số lần gửi</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {automations.data.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-[#1f3f38]/30">
                      <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-100">{item.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">{item.eventCode}</td>
                      <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">{item.templateId}</td>
                      <td className="px-4 py-3"><ZnsStatusBadge status={item.status} /></td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{item.sentCount.toLocaleString("vi-VN")}</td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => openEditor(item)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                          <Settings2 className="h-4 w-4" />
                          Cấu hình
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ZnsTableShell>
        )
      ) : null}

      {editing ? (
        <section className="rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-sm">
          <div className="mb-4 text-base font-bold text-slate-900 dark:text-white">Cấu hình: {editing.name}</div>
          <form
            className="grid gap-4 lg:grid-cols-2"
            onSubmit={handleSubmit(async (values) => {
              try {
                if (!approvedTemplates.some((template) => template.templateId === values.templateId)) {
                  showToast("Chi duoc cau hinh bang template Zalo da duyet", "error");
                  return;
                }
                await saveAutomation.mutateAsync(values);
                showToast("Đã lưu cấu hình luồng tự động", "success");
                setEditing(null);
              } catch (error) {
                showToast(error instanceof Error ? error.message : "Không lưu được luồng tự động", "error");
              }
            })}
          >
            <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Tên luồng
              <input {...register("name")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" />
              {errors.name ? <span className="text-xs text-rose-600">{errors.name.message}</span> : null}
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Event code
              <input {...register("eventCode")} readOnly className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-xs text-slate-700 dark:text-slate-300" />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Mẫu ZNS đã duyệt
              <select {...register("templateId")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white">
                {approvedTemplates.map((template) => (
                  <option key={template.id} value={template.templateId}>{template.name} - {template.templateId}</option>
                ))}
              </select>
              {approvedTemplates.length === 0 ? <span className="text-xs text-rose-600">Chua co template Zalo nao o trang thai Da duyet.</span> : null}
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Kênh dự phòng
              <select {...register("fallbackChannel")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white">
                <option value="none">Không dùng</option>
                <option value="manual_cskh">CSKH xác minh thủ công</option>
                <option value="email">Email</option>
                <option value="sms">SMS</option>
              </select>
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Thời gian chờ (giây)
              <input type="number" {...register("delaySeconds")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Số lần thử lại (Retry)
              <input type="number" {...register("retryCount")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" />
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
              <input type="checkbox" {...register("enabled")} className="rounded border-slate-300 text-[#1f6a52]" />
              Bật tự động
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200 lg:col-span-2">
              Ánh xạ biến
              <textarea rows={7} {...register("variableMappingText")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white" />
              {errors.variableMappingText ? <span className="text-xs text-rose-600">{errors.variableMappingText.message}</span> : null}
            </label>
            <div className="flex gap-2 lg:col-span-2">
              <button disabled={saveAutomation.isPending || approvedTemplates.length === 0} className="rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-bold text-white hover:bg-[#16513e] disabled:opacity-60">
                Lưu cấu hình
              </button>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                Hủy
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
