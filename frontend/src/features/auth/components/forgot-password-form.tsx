"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { forgotPassword, verifyResetOtp, resetPassword } from "@/features/auth/api/auth.api";
import { Check, Lock, KeyRound, Loader2, ArrowLeft, Phone } from "lucide-react";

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

export default function ForgotPasswordForm() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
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

  // Cooldown timer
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
      setCooldown(60); // 60s cooldown
    },
    onError: (err: any) => {
      setErrorMsg(err.message || "Gửi mã xác nhận thất bại. Vui lòng thử lại.");
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: verifyResetOtp,
    onSuccess: (_, variables) => {
      setOtpCode(variables.otp_code);
      setStep(3);
      setErrorMsg("");
    },
    onError: (err: any) => {
      setErrorMsg(err.message || "Mã xác thực không hợp lệ hoặc đã hết hạn.");
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: resetPassword,
    onSuccess: () => {
      setStep(4);
      setErrorMsg("");
    },
    onError: (err: any) => {
      setErrorMsg(err.message || "Đặt lại mật khẩu thất bại. Vui lòng thử lại.");
    },
  });

  const handleSendOtp = (values: Step1Values) => {
    setErrorMsg("");
    sendOtpMutation.mutate(values.phone);
  };

  const handleVerifyOtp = (values: Step2Values) => {
    setErrorMsg("");
    verifyOtpMutation.mutate({
      phone,
      otp_code: values.otp_code.trim(),
    });
  };

  const handleResetPassword = (values: Step3Values) => {
    setErrorMsg("");
    resetPasswordMutation.mutate({
      phone,
      otp_code: otpCode,
      new_password: values.new_password,
    });
  };

  return (
    <div className="w-full">
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-semibold text-red-600">
          {errorMsg}
        </div>
      )}

      {step === 1 && (
        <form onSubmit={step1Form.handleSubmit(handleSendOtp)} className="space-y-4">
          <h2 className="text-2xl font-bold text-foreground">Quên mật khẩu?</h2>
          <p className="text-xs text-neutral-500 leading-normal">
            Nhập số điện thoại của bạn dưới đây. Chúng tôi sẽ gửi mã OTP xác thực gồm 6 chữ số qua Zalo để bạn xác thực tài khoản.
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500 uppercase tracking-wider">Số điện thoại tài khoản</label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Ví dụ: 0987654321"
                className="w-full rounded-xl border border-border py-3 pl-10 pr-4 text-sm focus:border-primary focus:outline-none"
                {...step1Form.register("phone")}
              />
            </div>
            {step1Form.formState.errors.phone && (
              <p className="mt-1 text-xs text-red-600">{step1Form.formState.errors.phone.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={sendOtpMutation.isPending}
            className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary/95 disabled:opacity-50 hover:cursor-pointer flex items-center justify-center gap-2"
          >
            {sendOtpMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Gửi mã xác nhận
          </button>

          <Link href="/login" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-2">
            <ArrowLeft size={14} />
            Quay lại đăng nhập
          </Link>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={step2Form.handleSubmit(handleVerifyOtp)} className="space-y-4">
          <h2 className="text-2xl font-bold text-foreground">Xác nhận mã OTP</h2>
          <p className="text-xs text-neutral-500 leading-normal">
            Mã OTP đã được gửi đến số điện thoại Zalo <strong className="text-slate-800">{phone}</strong>. Vui lòng kiểm tra tin nhắn Zalo và nhập mã xác nhận 6 số bên dưới.
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500 uppercase tracking-wider">Mã xác thực OTP (6 chữ số)</label>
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
            {step2Form.formState.errors.otp_code && (
              <p className="mt-1 text-xs text-red-600">{step2Form.formState.errors.otp_code.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={verifyOtpMutation.isPending}
            className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary/95 disabled:opacity-50 hover:cursor-pointer flex items-center justify-center gap-2"
          >
            {verifyOtpMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Xác nhận mã OTP
          </button>

          <div className="flex justify-between items-center text-xs pt-2">
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStep(1);
              }}
              className="font-semibold text-neutral-500 hover:underline flex items-center gap-1 hover:cursor-pointer"
            >
              <ArrowLeft size={12} />
              Quay lại nhập SĐT
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || sendOtpMutation.isPending}
              onClick={() => sendOtpMutation.mutate(phone)}
              className="font-semibold text-primary hover:underline disabled:opacity-50 hover:cursor-pointer"
            >
              {cooldown > 0 ? `Gửi lại mã (${cooldown}s)` : "Gửi lại mã OTP"}
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={step3Form.handleSubmit(handleResetPassword)} className="space-y-4">
          <h2 className="text-2xl font-bold text-foreground">Thiết lập mật khẩu mới</h2>
          <p className="text-xs text-neutral-500 leading-normal">
            Mã OTP hợp lệ! Hãy nhập mật khẩu mới để hoàn tất đặt lại tài khoản của bạn.
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500 uppercase tracking-wider">Mật khẩu mới</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-xl border border-border py-3 pl-10 pr-4 text-sm focus:border-primary focus:outline-none"
                {...step3Form.register("new_password")}
              />
            </div>
            {step3Form.formState.errors.new_password && (
              <p className="mt-1 text-xs text-red-600">{step3Form.formState.errors.new_password.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500 uppercase tracking-wider">Xác nhận mật khẩu mới</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                placeholder="Nhập lại mật khẩu mới"
                className="w-full rounded-xl border border-border py-3 pl-10 pr-4 text-sm focus:border-primary focus:outline-none"
                {...step3Form.register("confirm_password")}
              />
            </div>
            {step3Form.formState.errors.confirm_password && (
              <p className="mt-1 text-xs text-red-600">{step3Form.formState.errors.confirm_password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={resetPasswordMutation.isPending}
            className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary/95 disabled:opacity-50 hover:cursor-pointer flex items-center justify-center gap-2"
          >
            {resetPasswordMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Đặt lại mật khẩu mới
          </button>
        </form>
      )}

      {step === 4 && (
        <div className="text-center py-4 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="h-6 w-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Đặt lại mật khẩu thành công!</h2>
          <p className="text-xs text-neutral-500 leading-normal max-w-sm mx-auto">
            Mật khẩu mới của bạn đã được cập nhật thành công. Vui lòng tiến hành đăng nhập lại hệ thống bằng mật khẩu mới này.
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-block rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-white hover:bg-primary/95 transition-all shadow-sm"
            >
              Đăng nhập ngay
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
