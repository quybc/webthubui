"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Pause, Play, Plus, SquareX } from "lucide-react";
import { campaignWizardSchema, type CampaignWizardValues } from "../schemas/zns.schemas";
import type { ZnsCampaign } from "../types/zns.types";
import { useCreateZnsCampaign, useExportZnsCampaign, useZnsCampaignAction, useZnsCampaigns, useZnsTemplates } from "../hooks/use-zns";
import { useZnsToast } from "./zns-toast";
import { ZnsConfirmModal, ZnsEmptyState, ZnsErrorState, ZnsPageHeader, ZnsSkeleton, ZnsStatusBadge, ZnsTableShell } from "./zns-ui";

const steps = ["Mẫu", "Phân khúc", "Dữ liệu", "Gửi thử", "Kiểm tra", "Đặt lịch"];

const parseMapping = (value: string) => {
  try {
    return JSON.parse(value || "{}") as Record<string, string>;
  } catch {
    return {};
  }
};

export function ZnsCampaignsPage() {
  const campaigns = useZnsCampaigns();
  const templates = useZnsTemplates();
  const createCampaign = useCreateZnsCampaign();
  const campaignAction = useZnsCampaignAction();
  const exportCampaign = useExportZnsCampaign();
  const { showToast } = useZnsToast();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [confirm, setConfirm] = useState<{ campaign: ZnsCampaign; action: "pause" | "resume" | "cancel" } | null>(null);
  const { register, handleSubmit, control, formState: { errors } } = useForm<CampaignWizardValues>({
    resolver: zodResolver(campaignWizardSchema),
    defaultValues: {
      name: "",
      templateId: "",
      segment: "vip_customers",
      variableMappingText: "{\n  \"customer_name\": \"customer.full_name\",\n  \"voucher_code\": \"campaign.voucher_code\"\n}",
      testPhone: "",
      scheduledAt: "",
    },
  });
  const segment = useWatch({ control, name: "segment" });
  const preview = {
    valid: segment === "all_customers" ? 1280 : 420,
    duplicate: segment === "all_customers" ? 42 : 12,
    missing: segment === "all_customers" ? 76 : 18,
  };
  const estimatedCost = preview.valid * 200;

  const handleExport = async (campaign: ZnsCampaign) => {
    const blob = await exportCampaign.mutateAsync(campaign.id);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${campaign.name || campaign.id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Đã xuất kết quả chiến dịch", "success");
  };

  return (
    <div className="space-y-5">
      <ZnsPageHeader
        title="Chiến dịch ZNS"
        action={
          <button type="button" onClick={() => setWizardOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#16513e] shadow-sm">
            <Plus className="h-4 w-4" />
            Tạo chiến dịch
          </button>
        }
      />

      {campaigns.isLoading ? <ZnsSkeleton rows={5} /> : null}
      {campaigns.isError ? <ZnsErrorState message="Không tải được danh sách chiến dịch." onRetry={() => campaigns.refetch()} /> : null}
      {campaigns.data ? (
        campaigns.data.length === 0 ? <ZnsEmptyState title="Chưa có chiến dịch ZNS nào" /> : (
          <ZnsTableShell>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1080px] text-sm">
                <thead className="bg-slate-50 dark:bg-[#1a382e]/50 text-left text-xs font-bold uppercase text-slate-500 dark:text-emerald-400">
                  <tr>
                    <th className="px-4 py-3">Chiến dịch</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Template</th>
                    <th className="px-4 py-3">Phân khúc</th>
                    <th className="px-4 py-3">Hợp lệ</th>
                    <th className="px-4 py-3">Trùng</th>
                    <th className="px-4 py-3">Thiếu dữ liệu</th>
                    <th className="px-4 py-3">Chi phí</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {campaigns.data.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-[#1f3f38]/30">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-800 dark:text-slate-100">{item.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.scheduledAt ? new Date(item.scheduledAt).toLocaleString("vi-VN") : new Date(item.createdAt).toLocaleString("vi-VN")}</div>
                      </td>
                      <td className="px-4 py-3"><ZnsStatusBadge status={item.status} /></td>
                      <td className="px-4 py-3 text-slate-800 dark:text-slate-200">{item.templateName} <span className="text-xs text-slate-400">#{item.templateId}</span></td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{item.segmentName}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{item.validRecipients}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{item.duplicateRecipients}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{item.missingDataRecipients}</td>
                      <td className="px-4 py-3 font-semibold text-[#1f6a52] dark:text-emerald-400">{item.estimatedCost.toLocaleString("vi-VN")}đ</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          {item.status === "paused" ? (
                            <button type="button" onClick={() => setConfirm({ campaign: item, action: "resume" })} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Tiếp tục">
                              <Play className="h-4 w-4" />
                            </button>
                          ) : (
                            <button type="button" onClick={() => setConfirm({ campaign: item, action: "pause" })} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Tạm dừng">
                              <Pause className="h-4 w-4" />
                            </button>
                          )}
                          <button type="button" onClick={() => setConfirm({ campaign: item, action: "cancel" })} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Hủy phần chưa gửi">
                            <SquareX className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => handleExport(item)} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Xuất Excel">
                            <Download className="h-4 w-4" />
                          </button>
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

      {wizardOpen ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs px-4">
          <form
            className="w-full max-w-3xl rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-xl"
            onSubmit={handleSubmit(async (values) => {
              try {
                await createCampaign.mutateAsync({
                  name: values.name,
                  templateId: values.templateId,
                  segment: values.segment,
                  variableMapping: parseMapping(values.variableMappingText),
                  testPhone: values.testPhone,
                  scheduledAt: values.scheduledAt,
                });
                showToast("Đã tạo chiến dịch thành công", "success");
                setWizardOpen(false);
                setStep(0);
              } catch (error) {
                showToast(error instanceof Error ? error.message : "Tạo chiến dịch thất bại", "error");
              }
            })}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="text-base font-bold text-slate-900 dark:text-white">Wizard tạo chiến dịch</div>
              <button type="button" onClick={() => setWizardOpen(false)} className="text-sm font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400">Đóng</button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {steps.map((label, index) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(index)}
                  className={`rounded-lg border px-2 py-2 text-xs font-bold transition-all ${step === index ? "border-[#1f6a52] bg-[#1f6a52] text-white" : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-5 min-h-72 rounded-xl border border-slate-200 dark:border-[#2b4c43] p-4 bg-slate-50/50 dark:bg-[#11221e]/50">
              {step === 0 ? (
                <div className="grid gap-3">
                  <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Tên chiến dịch
                    <input {...register("name")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" />
                    {errors.name ? <span className="text-xs text-rose-600">{errors.name.message}</span> : null}
                  </label>
                  <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Mẫu ZNS
                    <select {...register("templateId")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white">
                      <option value="">Chọn template</option>
                      {templates.data?.map((template) => (
                        <option key={template.id} value={template.templateId}>{template.name} - {template.templateId}</option>
                      ))}
                    </select>
                    {errors.templateId ? <span className="text-xs text-rose-600">{errors.templateId.message}</span> : null}
                  </label>
                </div>
              ) : null}
              {step === 1 ? (
                <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Phân khúc khách hàng
                  <select {...register("segment")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white">
                    <option value="vip_customers">Khách VIP</option>
                    <option value="all_customers">Tất cả khách nhận Zalo</option>
                    <option value="birthday_month">Sinh nhật trong tháng</option>
                    <option value="inactive_60_days">Khách 60 ngày chưa mua</option>
                  </select>
                </label>
              ) : null}
              {step === 2 ? (
                <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Ánh xạ dữ liệu
                  <textarea rows={10} {...register("variableMappingText")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white" />
                  {errors.variableMappingText ? <span className="text-xs text-rose-600">{errors.variableMappingText.message}</span> : null}
                </label>
              ) : null}
              {step === 3 ? (
                <div className="grid gap-3">
                  <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Số điện thoại gửi thử
                    <input {...register("testPhone")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" />
                  </label>
                  <button type="button" onClick={() => showToast("Đã gửi yêu cầu gửi thử", "success")} className="w-fit rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 px-3 py-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    Gửi thử
                  </button>
                </div>
              ) : null}
              {step === 4 ? (
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3"><div className="text-xs text-slate-500 dark:text-slate-400">Hợp lệ</div><div className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">{preview.valid}</div></div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3"><div className="text-xs text-slate-500 dark:text-slate-400">Bị trùng</div><div className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">{preview.duplicate}</div></div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3"><div className="text-xs text-slate-500 dark:text-slate-400">Thiếu dữ liệu</div><div className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">{preview.missing}</div></div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3"><div className="text-xs text-slate-500 dark:text-slate-400">Chi phí</div><div className="mt-1 text-xl font-bold text-slate-800 dark:text-slate-100">{estimatedCost.toLocaleString("vi-VN")}đ</div></div>
                </div>
              ) : null}
              {step === 5 ? (
                <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Thời gian đặt lịch
                  <input type="datetime-local" {...register("scheduledAt")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" />
                </label>
              ) : null}
            </div>
            <div className="mt-5 flex justify-between gap-2">
              <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                Lùi
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep((value) => Math.min(steps.length - 1, value + 1))} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                  Tiếp
                </button>
                <button disabled={createCampaign.isPending} className="rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-bold text-white hover:bg-[#16513e] disabled:opacity-60">
                  Lưu chiến dịch
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}

      <ZnsConfirmModal
        open={Boolean(confirm)}
        title="Xác nhận thao tác chiến dịch"
        description={confirm ? `${confirm.action === "pause" ? "Tạm dừng" : confirm.action === "resume" ? "Tiếp tục" : "Hủy"} chiến dịch ${confirm.campaign.name}?` : ""}
        confirmText="Xác nhận"
        busy={campaignAction.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (!confirm) return;
          await campaignAction.mutateAsync({ id: confirm.campaign.id, action: confirm.action });
          showToast("Đã cập nhật trạng thái chiến dịch", "success");
          setConfirm(null);
        }}
      />
    </div>
  );
}
