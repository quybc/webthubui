"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Save, Wifi, XCircle } from "lucide-react";
import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";
import { znsSettingsSchema, type ZnsSettingsFormValues, type ZnsSettingsSubmitValues } from "../schemas/zns.schemas";
import { useSaveZnsSettings, useZnsSettings } from "../hooks/use-zns";
import { useZnsToast } from "./zns-toast";
import { ZnsErrorState, ZnsPageHeader, ZnsSkeleton, ZnsStatusBadge } from "./zns-ui";

export function ZnsSettingsPage() {
  const settings = useZnsSettings();
  const saveSettings = useSaveZnsSettings();
  const { showToast } = useZnsToast();
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionTest, setConnectionTest] = useState<{ ok: boolean; message: string } | null>(null);

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionTest(null);
    try {
      const res = await api.get<ApiResponse<unknown[]> & { error?: boolean }>("/api/admin/settings/zalo-templates");
      if (!res.data?.success || res.data?.error) {
        const msg = res.data?.message || "Không kết nối được tới Zalo OA.";
        setConnectionTest({ ok: false, message: msg });
        showToast(msg, "error");
        return;
      }
      const count = Array.isArray(res.data.data) ? res.data.data.length : 0;
      const msg = `Kết nối Zalo OA thành công! Tìm thấy ${count} mẫu template.`;
      setConnectionTest({ ok: true, message: msg });
      showToast(msg, "success");
    } catch (err: unknown) {
      const apiMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : "Kết nối Zalo OA thất bại.");
      setConnectionTest({ ok: false, message: apiMsg });
      showToast(apiMsg, "error");
    } finally {
      setTestingConnection(false);
    }
  };
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ZnsSettingsFormValues, unknown, ZnsSettingsSubmitValues>({
    resolver: zodResolver(znsSettingsSchema),
    defaultValues: {
      oaId: "",
      appId: "",
      accessToken: "",
      refreshToken: "",
      otpExpiryMinutes: 5,
      otpResendSeconds: 60,
      otpRequestLimit: 5,
      otpMaxWrongAttempts: 5,
      otpFallbackChannel: "manual_cskh",
      retryCount: 2,
      retryDelaySeconds: 60,
      rateLimitPerMinute: 120,
      campaignApprovalRequired: true,
    },
  });

  useEffect(() => {
    if (!settings.data) return;
    reset({
      oaId: settings.data.oaId,
      appId: settings.data.appId,
      accessToken: "",
      refreshToken: "",
      otpExpiryMinutes: settings.data.otpExpiryMinutes,
      otpResendSeconds: settings.data.otpResendSeconds,
      otpRequestLimit: settings.data.otpRequestLimit,
      otpMaxWrongAttempts: settings.data.otpMaxWrongAttempts,
      otpFallbackChannel: settings.data.otpFallbackChannel,
      retryCount: settings.data.retryCount,
      retryDelaySeconds: settings.data.retryDelaySeconds,
      rateLimitPerMinute: settings.data.rateLimitPerMinute,
      campaignApprovalRequired: settings.data.campaignApprovalRequired,
    });
  }, [reset, settings.data]);

  return (
    <div className="space-y-5">
      <ZnsPageHeader title="Cấu hình ZNS" />
      {settings.isLoading ? <ZnsSkeleton rows={5} /> : null}
      {settings.isError ? <ZnsErrorState message="Không tải được cấu hình ZNS." onRetry={() => settings.refetch()} /> : null}

      {settings.data ? (
        <form
          className="space-y-4"
          onSubmit={handleSubmit(async (values) => {
            try {
              await saveSettings.mutateAsync(values);
              showToast("Đã lưu cấu hình ZNS thành công", "success");
            } catch (error) {
              showToast(error instanceof Error ? error.message : "Không lưu được cấu hình ZNS", "error");
            }
          })}
        >
          <section className="rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">Kết nối Zalo Official Account (OA)</div>
              <div className="flex items-center gap-2">
                <ZnsStatusBadge status={connectionTest ? (connectionTest.ok ? "connected" : "error") : settings.data.connectionStatus} />
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testingConnection}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1f6a52] bg-white px-3 py-1.5 text-xs font-bold text-[#1f6a52] transition hover:bg-emerald-50 disabled:opacity-60"
                >
                  {testingConnection ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
                  {testingConnection ? "Đang kiểm tra..." : "Kiểm tra kết nối"}
                </button>
              </div>
            </div>
            {connectionTest ? (
              <div
                className={`mb-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                  connectionTest.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {connectionTest.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{connectionTest.message}</span>
              </div>
            ) : null}
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="OA ID" error={errors.oaId?.message}><input {...register("oaId")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" /></Field>
              <Field label="App ID" error={errors.appId?.message}><input {...register("appId")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" /></Field>
              <Field label={`Access token mới (${settings.data.tokenMasked})`}><input type="password" autoComplete="new-password" {...register("accessToken")} placeholder="Chỉ nhập khi cần đổi token" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" /></Field>
              <Field label={`Refresh token mới (${settings.data.refreshTokenMasked})`}><input type="password" autoComplete="new-password" {...register("refreshToken")} placeholder="Chỉ nhập khi cần đổi token" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" /></Field>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-sm text-slate-600 dark:text-slate-300 md:col-span-2 bg-slate-50/50 dark:bg-slate-900/50">
                Hết hạn token: <span className="font-bold text-slate-800 dark:text-slate-100">{settings.data.tokenExpiresAt ? new Date(settings.data.tokenExpiresAt).toLocaleString("vi-VN") : "Chưa có dữ liệu"}</span>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-5 shadow-sm">
            <div className="mb-4 text-sm font-bold text-slate-800 dark:text-slate-100">Cấu hình OTP Zalo</div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Hết hạn OTP (phút)" error={errors.otpExpiryMinutes?.message}><input type="number" {...register("otpExpiryMinutes")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" /></Field>
              <Field label="Gửi lại sau (giây)" error={errors.otpResendSeconds?.message}><input type="number" {...register("otpResendSeconds")} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-white" /></Field>
            </div>
          </section>

          <button disabled={saveSettings.isPending} className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#16513e] disabled:opacity-60 shadow-sm">
            <Save className="h-4 w-4" />
            Lưu cấu hình
          </button>
        </form>
      ) : null}
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
      {label}
      {children}
      {error ? <span className="text-xs text-rose-600">{error}</span> : null}
    </label>
  );
}
