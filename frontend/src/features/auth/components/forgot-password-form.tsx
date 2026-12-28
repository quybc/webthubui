"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, KeyRound, Loader2, Lock, MessageCircleQuestion, Phone } from "lucide-react";
import { ApiClientError, forgotPassword, resetPassword, verifyResetOtp } from "@/features/auth/api/auth.api";
import { setAuthSession } from "@/lib/auth";
import { useAuthStore } from "@/features/auth/store/use-auth-store";

const ZALO_OA_URL = "https://zalo.me/3940307219464861732";

const step1Schema = z.object({
  phone: z.string().regex(/^[0-9+]{9,15}$/, "Số điện thoại không hợp lệ"),
});

const step2Schema = z.object({
  otp_code: z.string().length(6, "Mã OTP phải gồm 6 chữ số"),
});

const step3Schema = z
  .object({
    new_password: z.string().min(6, "Mật khẩu mới phải có tối thiểu 6 ký tự"),
    confirm_password: z.string().min(6, "Mật khẩu mới phải có tối thiểu 6 ký tự"),
  })
  .superRefine((data, ctx) => {
    if (data.new_password !== data.confirm_password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Mật khẩu xác nhận không khớp",
        path: ["confirm_password"],
      });
    }
  });

type Step1Values = z.infer<typeof step1Schema>;
type Step2Values = z.infer<typeof step2Schema>;
type Step3Values = z.infer<typeof step3Schema>;

const getSupportMessage = (error: ApiClientError | Error) => {
  if (error instanceof ApiClientError && typeof error.details?.support_message === "string") {
    return error.details.support_message;
  }
  return "Nếu chưa nhận được OTP qua Zalo, vui lòng ấn vào khung này để liên hệ CSKH qua Zalo OA để được hỗ trợ.";
};

export default function ForgotPasswordForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { login } = useAuthStore();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [supportMsg, setSupportMsg] = useState("");
  const [activationUrl, setActivationUrl] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const step1Form = useForm<Step1Values>({
    resolver: zodResolver(step1Schema),
    defaultValues: { phone: "" },
  });

  const step2Form = useForm<Step2Values>({
    resolver: zodResolver(step2Schema),
    defaultValues: { otp_code: "" },
  });

  const step3Form = useForm<Step3Values>({
    resolver: zodResolver(step3Schema),
    defaultValues: { new_password: "", confirm_password: "" },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendOtpMutation = useMutation({
    mutationFn: forgotPassword,
    onSuccess: (_, variables) => {
      setPhone(variables);
      setStep(2);
      setErrorMsg("");
      setSupportMsg("");
      setActivationUrl("");
      setCooldown(60);
    },
    onError: (error: ApiClientError | Error) => {
      setErrorMsg(error.message || "Không thể gửi mã xác nhận. Vui lòng thử lại.");
      setSupportMsg(getSupportMessage(error));
      if (error instanceof ApiClientError && error.code === "ACCOUNT_ACTIVATION_REQUIRED") {
        setActivationUrl(String(error.details?.activate_account_url || ""));
      } else {
        setActivationUrl("");
      }
      if (error instanceof ApiClientError && error.code === "OTP_RESEND_COOLDOWN") {
        setCooldown(Number(error.details?.retry_after_seconds || 60));
      }
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: verifyResetOtp,
    onSuccess: (_, variables) => {
      setOtpCode(variables.otp_code);
      setStep(3);
      setErrorMsg("");
      setSupportMsg("");
    },
    onError: (error: ApiClientError | Error) => {
      setErrorMsg(error.message || "Mã xác thực không hợp lệ hoặc đã hết hạn.");
      setSupportMsg(getSupportMessage(error));
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: resetPassword,
    onSuccess: (data) => {
      setErrorMsg("");
      setSupportMsg("");
      if (data?.token && data?.user) {
        setAuthSession(
          data.token,
          data.user.role,
          Boolean(data.user.wholesale_approved),
          data.user.permissions || [],
          Boolean(data.user.is_super_admin),
        );
        queryClient.clear();
        login();
        if ((data.user.permissions || []).includes("admin.access") || Boolean(data.user.is_super_admin)) {
          router.replace("/quan-li-thu-bui-shop");
          return;
        }
        router.replace("/");
        return;
      }
      setStep(4);
    },
    onError: (error: ApiClientError | Error) => {
      setErrorMsg(error.message || "Đặt lại mật khẩu thất bại. Vui lòng thử lại.");
      setSupportMsg(getSupportMessage(error));
    },
  });

  const handleSendOtp = (values: Step1Values) => {
    setErrorMsg("");
    setSupportMsg("");
    setActivationUrl("");
    sendOtpMutation.mutate(values.phone);
  };

  const handleVerifyOtp = (values: Step2Values) => {
    setErrorMsg("");
    setSupportMsg("");
    verifyOtpMutation.mutate({
      phone,
      otp_code: values.otp_code.trim(),
    });
  };

  const handleResetPassword = (values: Step3Values) => {
    setErrorMsg("");
    setSupportMsg("");
    resetPasswordMutation.mutate({
      phone,
      otp_code: otpCode,
      new_password: values.new_password,
    });
  };

  return (
    <div className="w-full">
      {errorMsg ? (
        <div className="mb-4 rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-semibold text-red-600">
          {errorMsg}
        </div>
      ) : null}

      {supportMsg ? (
        <a
          href={ZALO_OA_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-4 block rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 transition-all hover:border-primary/40 hover:bg-amber-100/60 hover:shadow-xs group cursor-pointer"
        >
          <div className="flex items-center justify-between font-semibold">
            <span className="group-hover:text-primary">Không nhận được OTP?</span>
            <span className="text-[11px] font-bold text-primary underline">Mở Zalo OA CSKH →</span>
          </div>
          <p className="mt-1 leading-relaxed">{supportMsg}</p>
          {activationUrl ? (
            <div className="mt-2 text-primary font-semibold underline">
              Hoặc bấm vào đây để kích hoạt tài khoản
            </div>
          ) : null}
        </a>
      ) : null}

      {step === 1 ? (
        <form onSubmit={step1Form.handleSubmit(handleSendOtp)} className="space-y-4">
          <h2 className="text-2xl font-bold text-foreground">Quên mật khẩu?</h2>
          <p className="text-xs leading-normal text-neutral-500">
            Nhập số điện thoại đã đăng ký. Hệ thống sẽ gửi mã OTP 6 số qua Zalo của số này để xác minh tài khoản.
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Số điện thoại tài khoản</label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Ví dụ: 0987654321"
                className="w-full rounded-xl border border-border py-3 pl-10 pr-4 text-sm focus:border-primary focus:outline-none"
                {...step1Form.register("phone")}
              />
            </div>
            {step1Form.formState.errors.phone ? (
              <p className="mt-1 text-xs text-red-600">{step1Form.formState.errors.phone.message}</p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={sendOtpMutation.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-primary/95 disabled:opacity-50"
          >
            {sendOtpMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Gửi mã OTP qua Zalo
          </button>

          <Link href="/login" className="flex items-center justify-center gap-1.5 pt-2 text-xs font-semibold text-primary hover:underline">
            <ArrowLeft size={14} />
            Quay lại đăng nhập
          </Link>
        </form>
      ) : null}

      {step === 2 ? (
        <form onSubmit={step2Form.handleSubmit(handleVerifyOtp)} className="space-y-4">
          <h2 className="text-2xl font-bold text-foreground">Xác nhận mã OTP</h2>
          <p className="text-xs leading-normal text-neutral-500">
            Mã OTP đã được gửi đến Zalo của <strong className="text-slate-800">{phone}</strong>. Vui lòng kiểm tra tin nhắn Zalo và nhập mã 6 số bên dưới.
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Mã xác thực OTP</label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                maxLength={6}
                placeholder="Nhập 6 số"
                className="w-full rounded-xl border border-border py-3 pl-10 pr-4 text-sm font-mono tracking-widest focus:border-primary focus:outline-none"
                {...step2Form.register("otp_code")}
              />
            </div>
            {step2Form.formState.errors.otp_code ? (
              <p className="mt-1 text-xs text-red-600">{step2Form.formState.errors.otp_code.message}</p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={verifyOtpMutation.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-primary/95 disabled:opacity-50"
          >
            {verifyOtpMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Xác nhận mã OTP
          </button>

          {/* Entire Support Box Clickable to Zalo OA */}
          <a
            href={ZALO_OA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 transition-all hover:border-primary/40 hover:bg-emerald-50/40 hover:shadow-xs group cursor-pointer"
          >
            <div className="flex items-center justify-between font-semibold text-slate-800 group-hover:text-primary">
              <div className="flex items-center gap-2">
                <MessageCircleQuestion className="h-4 w-4 text-primary" />
                <span>Không nhận được OTP?</span>
              </div>
              <span className="text-[11px] font-bold text-primary underline">Mở Zalo OA →</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-600 group-hover:text-slate-700">
              Kiểm tra Zalo đang gắn với số điện thoại này. Nếu vẫn chưa có tin nhắn, bạn có thể ấn trực tiếp vào khung này để{" "}
              <span className="font-semibold text-primary underline">liên hệ CSKH</span> hỗ trợ xác minh và gửi lại OTP.
            </p>
          </a>

          <div className="flex items-center justify-between pt-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setSupportMsg("");
                setStep(1);
              }}
              className="flex items-center gap-1 font-semibold text-neutral-500 hover:cursor-pointer hover:underline"
            >
              <ArrowLeft size={12} />
              Quay lại nhập SĐT
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || sendOtpMutation.isPending}
              onClick={() => sendOtpMutation.mutate(phone)}
              className="font-semibold text-primary hover:cursor-pointer hover:underline disabled:opacity-50"
            >
              {cooldown > 0 ? `Gửi lại mã (${cooldown}s)` : "Gửi lại mã OTP"}
            </button>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <form onSubmit={step3Form.handleSubmit(handleResetPassword)} className="space-y-4">
          <h2 className="text-2xl font-bold text-foreground">Thiết lập mật khẩu mới</h2>
          <p className="text-xs leading-normal text-neutral-500">
            Mã OTP hợp lệ. Hãy nhập mật khẩu mới để hoàn tất đặt lại tài khoản của bạn.
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Mật khẩu mới</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-xl border border-border py-3 pl-10 pr-4 text-sm focus:border-primary focus:outline-none"
                {...step3Form.register("new_password")}
              />
            </div>
            {step3Form.formState.errors.new_password ? (
              <p className="mt-1 text-xs text-red-600">{step3Form.formState.errors.new_password.message}</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Xác nhận mật khẩu mới</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                placeholder="Nhập lại mật khẩu mới"
                className="w-full rounded-xl border border-border py-3 pl-10 pr-4 text-sm focus:border-primary focus:outline-none"
                {...step3Form.register("confirm_password")}
              />
            </div>
            {step3Form.formState.errors.confirm_password ? (
              <p className="mt-1 text-xs text-red-600">{step3Form.formState.errors.confirm_password.message}</p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={resetPasswordMutation.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-primary/95 disabled:opacity-50"
          >
            {resetPasswordMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Đặt lại mật khẩu mới
          </button>
        </form>
      ) : null}

      {step === 4 ? (
        <div className="space-y-4 py-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="h-6 w-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Đặt lại mật khẩu thành công!</h2>
          <p className="mx-auto max-w-sm text-xs leading-normal text-neutral-500">
            Mật khẩu mới của bạn đã được cập nhật thành công. Vui lòng đăng nhập lại bằng mật khẩu mới này.
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-block rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-white transition-all hover:bg-primary/95"
            >
              Đăng nhập ngay
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
