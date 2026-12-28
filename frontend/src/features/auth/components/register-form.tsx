"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Info, ShieldCheck } from "lucide-react";
import {
  loginWithPassword,
  registerCustomer,
  sendRegisterOtp,
  verifyRegisterOtp,
} from "@/features/auth/api/auth.api";
import {
  buildRegisterPayload,
  registerSchema,
  type RegisterFormValues,
} from "@/features/auth/register.contract";
import { setAuthSession } from "@/lib/auth";
import { useAuthStore } from "@/features/auth/store/use-auth-store";

export default function RegisterForm() {
  const router = useRouter();
  const { login } = useAuthStore();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<"form" | "verify">("form");
  const [pendingValues, setPendingValues] = useState<RegisterFormValues | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [verifyMessage, setVerifyMessage] = useState("");

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema) as any,
    defaultValues: {
      full_name: "",
      email: "",
      password: "",
      confirm_password: "",
      phone: "",
      customer_type: "retail",
      company_name: "",
      tax_code: "",
      otp_code: "",
    },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const sendOtpMutation = useMutation({
    mutationFn: (phone: string) => sendRegisterOtp(phone),
    onSuccess: (data) => {
      setOtpSent(true);
      setCooldown(data?.retry_after_seconds || 60);
      setVerifyMessage("Đã gửi mã OTP qua Zalo. Quý khách vui lòng kiểm tra tin nhắn Zalo.");
    },
    onError: () => {
      setVerifyMessage("");
    },
  });

  const completeRegisterMutation = useMutation({
    mutationFn: async () => {
      if (!pendingValues) throw new Error("Thiếu thông tin đăng ký");
      const trimmedOtp = otpCode.trim();
      if (trimmedOtp.length !== 6) {
        throw new Error("Vui lòng nhập đủ 6 chữ số mã OTP");
      }
      await verifyRegisterOtp({ phone: pendingValues.phone.trim(), otp_code: trimmedOtp });
      await registerCustomer(buildRegisterPayload(pendingValues));
      return loginWithPassword({ phone: pendingValues.phone.trim(), password: pendingValues.password });
    },
    onSuccess: (data) => {
      if (!data.token || !data.user) {
        router.replace("/login");
        return;
      }
      setAuthSession(
        data.token,
        data.user.role,
        Boolean(data.user.wholesale_approved),
        data.user.permissions || [],
        Boolean(data.user.is_super_admin),
      );
      queryClient.clear();
      login();
      router.replace("/");
    },
  });

  const handleFormSubmit = (values: RegisterFormValues) => {
    setPendingValues(values);
    setOtpCode("");
    setOtpSent(false);
    setVerifyMessage("");
    sendOtpMutation.reset();
    completeRegisterMutation.reset();
    setStep("verify");
  };

  if (step === "verify" && pendingValues) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setStep("form")}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-primary"
        >
          <ArrowLeft size={16} />
          Quay lại chỉnh sửa
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Xác thực số điện thoại</h1>
            <p className="text-xs text-neutral-500">Số đăng ký: <strong>{pendingValues.phone}</strong></p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
          <Info size={16} className="mt-0.5 shrink-0 text-amber-600" />
          <p>
            <strong>Lưu ý:</strong> Quý khách vui lòng lấy <strong>số điện thoại đang đăng nhập Zalo</strong> để nhận mã
            xác thực OTP.
          </p>
        </div>

        <button
          type="button"
          onClick={() => sendOtpMutation.mutate(pendingValues.phone.trim())}
          disabled={sendOtpMutation.isPending || cooldown > 0}
          className="w-full rounded-full border border-primary bg-white py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5 disabled:opacity-50"
        >
          {sendOtpMutation.isPending
            ? "Đang gửi mã..."
            : cooldown > 0
              ? `Gửi lại mã xác thực (${cooldown}s)`
              : otpSent
                ? "Gửi lại mã xác thực qua Zalo"
                : "Xác thực (Gửi mã OTP qua Zalo)"}
        </button>

        {verifyMessage ? <p className="text-xs font-medium text-emerald-700">{verifyMessage}</p> : null}
        {(sendOtpMutation.error as Error | null)?.message ? (
          <p className="text-xs text-red-600">{(sendOtpMutation.error as Error).message}</p>
        ) : null}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Mã OTP (6 chữ số)</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Nhập mã OTP từ Zalo"
            className="w-full rounded-xl border border-border px-4 py-3 text-center text-base font-semibold tracking-widest focus:border-primary focus:outline-none"
          />
        </div>

        {(completeRegisterMutation.error as Error | null)?.message ? (
          <p className="text-sm text-red-600">{(completeRegisterMutation.error as Error).message}</p>
        ) : null}

        <button
          type="button"
          onClick={() => completeRegisterMutation.mutate()}
          disabled={completeRegisterMutation.isPending || otpCode.trim().length !== 6}
          className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white transition-all hover:bg-primary/95 disabled:opacity-50"
        >
          {completeRegisterMutation.isPending ? "Đang xác thực..." : "Xác thực & Hoàn tất đăng ký"}
        </button>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={form.handleSubmit(handleFormSubmit)}>
      <h1 className="text-2xl font-bold text-foreground">Tạo tài khoản mới</h1>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">Họ và tên *</label>
        <input
          {...form.register("full_name")}
          placeholder="Nguyễn Văn A"
          className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
        />
        <p className="mt-1 text-xs text-red-600">{form.formState.errors.full_name?.message}</p>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">Email (Tùy chọn)</label>
        <input
          type="email"
          {...form.register("email")}
          placeholder="you@example.com"
          className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
        />
        <p className="mt-1 text-xs text-red-600">{form.formState.errors.email?.message}</p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-foreground">Số điện thoại *</label>
        <input
          type="text"
          {...form.register("phone")}
          placeholder="Ví dụ: 0987654321"
          className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
        />
        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800">
          <Info size={14} className="mt-0.5 shrink-0 text-amber-600" />
          <span>Lưu ý: Quý khách vui lòng lấy số điện thoại đang đăng nhập Zalo để nhận mã xác thực.</span>
        </p>
        <p className="mt-1 text-xs text-red-600">{form.formState.errors.phone?.message}</p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-foreground">Mật khẩu *</label>
        <input
          type="password"
          {...form.register("password")}
          placeholder="Tối thiểu 6 ký tự"
          className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
        />
        <p className="mt-1 text-xs text-red-600">{form.formState.errors.password?.message}</p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-foreground">Xác nhận mật khẩu *</label>
        <input
          type="password"
          {...form.register("confirm_password")}
          placeholder="Nhập lại mật khẩu"
          className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
        />
        <p className="mt-1 text-xs text-red-600">{form.formState.errors.confirm_password?.message}</p>
      </div>

      <button
        type="submit"
        className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white transition-all hover:bg-primary/95 disabled:opacity-50"
      >
        Tạo tài khoản
      </button>

      <p className="text-sm text-neutral-600">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
