"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, Copy, QrCode, Save } from "lucide-react";
import { getSystemSettings, updateSystemSettings } from "../api/admin.api";

const VN_BANKS = [
  { code: "MB", name: "MB Bank (Quân Đội)" },
  { code: "VCB", name: "Vietcombank" },
  { code: "TCB", name: "Techcombank" },
  { code: "ACB", name: "ACB (Á Châu)" },
  { code: "BIDV", name: "BIDV" },
  { code: "VPB", name: "VPBank" },
  { code: "TPB", name: "TPBank" },
  { code: "ICB", name: "VietinBank" },
  { code: "VBA", name: "Agribank" },
  { code: "STB", name: "Sacombank" },
];

export default function PaymentSettingsPanel() {
  const qc = useQueryClient();
  const [bankCode, setBankCode] = useState("MB");
  const [bankAccount, setBankAccount] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [webhookKey, setWebhookKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const { data: settings, isLoading } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: getSystemSettings,
  });

  useEffect(() => {
    if (!settings) return;
    setBankCode(settings.PAYMENT_BANK_CODE || "MB");
    setBankAccount(settings.PAYMENT_BANK_ACCOUNT || "");
    setBankAccountName(settings.PAYMENT_BANK_ACCOUNT_NAME || "");
  }, [settings]);

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
  const webhookUrl = `${apiBase}/api/payments/sepay-webhook`;

  const saveMutation = useMutation({
    mutationFn: updateSystemSettings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-settings"] });
      qc.invalidateQueries({ queryKey: ["public-system-settings"] });
      setWebhookKey("");
      setErrorMsg("");
      setSavedMsg("Đã lưu cấu hình thanh toán QR.");
    },
    onError: (err: Error) => {
      setSavedMsg("");
      setErrorMsg(err.message || "Không lưu được cấu hình.");
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankAccount.trim() || !bankAccountName.trim()) {
      setErrorMsg("Vui lòng nhập số tài khoản và tên chủ tài khoản.");
      return;
    }
    const payload: Record<string, string> = {
      PAYMENT_BANK_CODE: bankCode,
      PAYMENT_BANK_ACCOUNT: bankAccount.trim(),
      PAYMENT_BANK_ACCOUNT_NAME: bankAccountName.trim().toUpperCase(),
    };
    if (webhookKey.trim()) {
      payload.PAYMENT_WEBHOOK_API_KEY = webhookKey.trim();
    }
    setSavedMsg("");
    setErrorMsg("");
    saveMutation.mutate(payload);
  };

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Đang tải cấu hình thanh toán QR...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <QrCode className="h-5 w-5 text-[#1f6a52]" />
          Thanh toán VietQR tự động (SePay)
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Khách quét mã QR có sẵn số tiền & nội dung <code>STB&lt;mã đơn&gt;</code>. Khi tiền về, SePay gọi webhook tự động chuyển đơn sang <strong>Đã xác nhận</strong>.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-xs font-semibold text-slate-600">
          Ngân hàng *
          <select
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52]"
          >
            {VN_BANKS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs font-semibold text-slate-600">
          Số tài khoản *
          <input
            type="text"
            value={bankAccount}
            onChange={(e) => setBankAccount(e.target.value.replace(/\s+/g, ""))}
            placeholder="VD: 0123456789"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52]"
          />
        </label>

        <label className="space-y-1 text-xs font-semibold text-slate-600">
          Tên chủ tài khoản (in hoa không dấu) *
          <input
            type="text"
            value={bankAccountName}
            onChange={(e) => setBankAccountName(e.target.value)}
            placeholder="VD: BUI THI THU"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold uppercase text-slate-900 outline-none focus:border-[#1f6a52]"
          />
        </label>

        <label className="space-y-1 text-xs font-semibold text-slate-600">
          SePay Webhook API Key (để trống nếu giữ nguyên)
          <input
            type="password"
            value={webhookKey}
            onChange={(e) => setWebhookKey(e.target.value)}
            placeholder="Nhập API Key từ SePay..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52]"
          />
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
        <p className="text-xs font-bold text-slate-700">Webhook URL dán vào SePay:</p>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
            {webhookUrl}
          </code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(webhookUrl).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copied ? "Đã copy" : "Copy"}
          </button>
        </div>
        <p className="text-[11px] text-slate-500">
          Xác thực SePay: chọn kiểu <strong>API Key</strong> (header <code>Authorization: Apikey &lt;key&gt;</code>) khớp với key bạn nhập ở trên.
        </p>
      </div>

      {errorMsg ? <p className="text-xs font-semibold text-rose-600">{errorMsg}</p> : null}
      {savedMsg ? (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={saveMutation.isPending}
        className="inline-flex items-center gap-2 rounded-xl bg-[#1f6a52] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#16513e] disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        {saveMutation.isPending ? "Đang lưu..." : "Lưu cấu hình QR"}
      </button>
    </form>
  );
}
