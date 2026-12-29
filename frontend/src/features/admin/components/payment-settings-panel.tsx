"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, Copy, Eye, EyeOff, KeyRound, QrCode, Save, Sparkles } from "lucide-react";
import {
  getPaymentWebhookStatus,
  getSystemSettings,
  savePaymentWebhookKey,
  updateSystemSettings,
} from "../api/admin.api";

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
  const [showKey, setShowKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const { data: settings, isLoading } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: getSystemSettings,
  });

  const webhookStatusQuery = useQuery({
    queryKey: ["payment-webhook-status"],
    queryFn: getPaymentWebhookStatus,
  });

  useEffect(() => {
    if (!settings) return;
    setBankCode(settings.PAYMENT_BANK_CODE || "MB");
    setBankAccount(settings.PAYMENT_BANK_ACCOUNT || "");
    setBankAccountName(settings.PAYMENT_BANK_ACCOUNT_NAME || "");
  }, [settings]);

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
  const webhookUrl = `${apiBase}/api/payments/sepay-webhook`;

  const generateKeyMutation = useMutation({
    mutationFn: () => savePaymentWebhookKey({ generate: true }),
    onSuccess: async (data) => {
      if (data?.generated_key) {
        setWebhookKey(data.generated_key);
        setShowKey(true);
      }
      setErrorMsg("");
      setSavedMsg("Đã tạo và lưu Khóa bảo mật Webhook trên web! Hãy copy khóa này dán sang mục Bảo mật → API Key của SePay.");
      await qc.invalidateQueries({ queryKey: ["payment-webhook-status"] });
    },
    onError: (err: Error) => {
      setSavedMsg("");
      setErrorMsg(err.message || "Không thể tạo khóa bảo mật.");
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: { bank: Record<string, string>; newKey?: string }) => {
      await updateSystemSettings(payload.bank);
      if (payload.newKey) {
        await savePaymentWebhookKey({ key: payload.newKey });
      }
    },
    onSuccess: async (_res, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-settings"] }),
        qc.invalidateQueries({ queryKey: ["public-system-settings"] }),
        qc.invalidateQueries({ queryKey: ["payment-webhook-status"] }),
      ]);
      setErrorMsg("");
      setSavedMsg(
        vars.newKey
          ? "Đã lưu tài khoản ngân hàng & Khóa bảo mật Webhook! Hãy copy khóa vừa đặt dán sang mục Bảo mật → API Key của SePay."
          : "Đã lưu thông tin tài khoản nhận QR."
      );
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
    const trimmedKey = webhookKey.trim();
    if (trimmedKey && /^https?:\/\//i.test(trimmedKey)) {
      setErrorMsg("Không dán đường dẫn URL vào ô Khóa bảo mật. Hãy tự đặt mật khẩu bí mật (hoặc bấm Tạo khóa ngẫu nhiên).");
      return;
    }
    if (trimmedKey && trimmedKey.length < 8) {
      setErrorMsg("Khóa bảo mật Webhook cần ít nhất 8 ký tự.");
      return;
    }
    setSavedMsg("");
    setErrorMsg("");
    saveMutation.mutate({
      bank: {
        PAYMENT_BANK_CODE: bankCode,
        PAYMENT_BANK_ACCOUNT: bankAccount.trim(),
        PAYMENT_BANK_ACCOUNT_NAME: bankAccountName.trim().toUpperCase(),
      },
      newKey: trimmedKey || undefined,
    });
  };

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Đang tải cấu hình thanh toán QR...
      </div>
    );
  }

  const isKeySet = Boolean(webhookStatusQuery.data?.is_key_set);
  const maskedKey = webhookStatusQuery.data?.masked_key || "";

  return (
    <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <QrCode className="h-5 w-5 text-[#1f6a52]" />
            Thanh toán VietQR tự động (SePay)
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Khách quét mã QR có sẵn số tiền &amp; nội dung <code>STB&lt;mã đơn&gt;</code>. Khi tiền về, SePay gọi webhook tự động chuyển đơn sang <strong>Đã xác nhận</strong>.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
            isKeySet
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          <KeyRound size={13} />
          {isKeySet ? `Đã đặt Key (${maskedKey})` : "Chưa đặt Khóa Webhook"}
        </span>
      </div>

      {/* 1. Tài khoản ngân hàng hiển thị QR */}
      <div className="grid gap-4 md:grid-cols-3">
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
            placeholder="VD: BUI CAO QUY"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold uppercase text-slate-900 outline-none focus:border-[#1f6a52]"
          />
        </label>
      </div>

      {/* 2. Đặt Key trên web mình trước -> Dán sang SePay */}
      <div className="space-y-4 rounded-2xl border border-[#dbe7e4] bg-[#f8fbfa] p-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#1e2f2a]">
              Bước 1 — Đặt Khóa bảo mật Webhook trên web mình trước
            </label>
            <button
              type="button"
              onClick={() => generateKeyMutation.mutate()}
              disabled={generateKeyMutation.isPending}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-[#1f6a52] hover:bg-emerald-100 disabled:opacity-50"
            >
              <Sparkles size={13} />
              {generateKeyMutation.isPending ? "Đang tạo..." : "Tạo khóa ngẫu nhiên & Lưu ngay"}
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            Khóa này <strong>do web bạn tự đặt</strong> (tối thiểu 8 ký tự, hoặc bấm nút tạo tự động ở trên), sau đó copy khóa này dán vào ô <strong>Bảo mật → API Key</strong> bên SePay.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[240px] flex-1">
              <input
                type={showKey ? "text" : "password"}
                autoComplete="new-password"
                value={webhookKey}
                onChange={(e) => setWebhookKey(e.target.value)}
                placeholder={
                  isKeySet
                    ? `Đang dùng khóa ${maskedKey} (nhập mới nếu muốn đổi)`
                    : "Tự đặt khóa bí mật (VD: stb_secret_2026...) hoặc bấm Tạo khóa ngẫu nhiên"
                }
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52]"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "Ẩn khóa" : "Hiện khóa"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {webhookKey.trim() ? (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(webhookKey.trim()).catch(() => {});
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 1800);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#1f6a52] hover:bg-emerald-50"
              >
                {copiedKey ? <Check size={14} /> : <Copy size={14} />}
                {copiedKey ? "Đã copy Key" : "Copy Key"}
              </button>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-[#dbe7e4] pt-3">
          <p className="text-xs font-bold text-[#1e2f2a]">
            Bước 2 — Dán thông tin sang SePay (Sửa Webhook):
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
              {webhookUrl}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(webhookUrl).catch(() => {});
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 1800);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              {copiedUrl ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              {copiedUrl ? "Đã copy URL" : "Copy URL"}
            </button>
          </div>
          <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
            <li>Tab <strong>Cơ bản → Gọi đến URL</strong>: dán <strong>Webhook URL</strong> ở trên.</li>
            <li>Tab <strong>Bảo mật → Phương thức xác thực</strong>: chọn <strong>API Key</strong>, dán <strong>Khóa bảo mật ở Bước 1</strong> vào ô <em>API Key</em> (tuyệt đối không dán link URL vào ô API Key).</li>
          </ul>
        </div>
      </div>

      {errorMsg ? <p className="text-xs font-semibold text-rose-600">{errorMsg}</p> : null}
      {savedMsg ? (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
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
