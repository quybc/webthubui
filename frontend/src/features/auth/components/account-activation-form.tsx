"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { activateAccount, requestAccountActivationOtp } from "@/features/auth/api/auth.api";
import { setAuthSession } from "@/lib/auth";
import { useAuthStore } from "@/features/auth/store/use-auth-store";

const phoneSchema = z.object({
  phone: z.string().regex(/^[0-9+]{9,15}$/, "Số điện thoại không hợp lệ"),
});

const activationSchema = z
  .object({
    otp_code: z.string().length(6, "Mã OTP phải gồm 6 chữ số"),
    password: z.string().min(6, "Mật khẩu phải có tối thiểu 6 ký tự"),
    confirm_password: z.string().min(6, "Mật khẩu phải có tối thiểu 6 ký tự"),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirm_password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirm_password"],
        message: "Mật khẩu xác nhận không khớp",
      });
    }
  });

type PhoneValues = z.infer<typeof phoneSchema>;
type ActivationValues = z.infer<typeof activationSchema>;

export default function AccountActivationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuthStore();
  const initialPhone = useMemo(() => searchParams.get("phone") || "", [searchParams]);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [phone, setPhone] = useState(initialPhone);
  const [errorMsg, setErrorMsg] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const phoneForm = useForm<PhoneValues>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: initialPhone },
  });

  const activationForm = useForm<ActivationValues>({
    resolver: zodResolver(activationSchema),
    defaultValues: { otp_code: "", password: "", confirm_password: "" },
  });

  useEffect(() => {
    phoneForm.setValue("phone", initialPhone);
    if (initialPhone && !phone) setPhone(initialPhone);
  }, [initialPhone, phone, phoneForm]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const requestOtpMutation = useMutation({
    mutationFn: requestAccountActivationOtp,
    onSuccess: (_, submittedPhone) => {
      setPhone(submittedPhone);
      setStep(2);
      setCooldown(60);
      setErrorMsg("");
    },
    onError: (error: Error) => {
      setErrorMsg(error.message || "Không thể gửi mã OTP kích hoạt.");
    },
  });

  const activateMutation = useMutation({
    mutationFn: activateAccount,
    onSuccess: (data) => {
      setAuthSession(
        data.token,
        data.user.role,
        Boolean(data.user.wholesale_approved),
        data.user.permissions || [],
        Boolean(data.user.is_super_admin),
      );
      login();
      setStep(3);
      setErrorMsg("");
      window.setTimeout(() => router.replace("/"), 1000);
    },
    onError: (error: Error) => {
      setErrorMsg(error.message || "Kích hoạt tài khoản thất bại.");
    },
  });

  return (
    <div className="w-full">
      {errorMsg ? (
        <div className="mb-4 rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-semibold text-red-600">
          {errorMsg}
        </div>
      ) : null}

      {step === 1 ? (
        <form className="space-y-4" onSubmit={phoneForm.handleSubmit((values) => requestOtpMutation.mutate(values.phone))}>
          <h2 className="text-2xl font-bold text-foreground">Kích hoạt tài khoản</h2>
          <p className="text-sm leading-relaxed text-neutral-600">
            Dùng số điện thoại đã mua hàng tại shop để nhận OTP qua Zalo và thiết lập mật khẩu đăng nhập.
          </p>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Số điện thoại</label>
            <input
              type="text"
              placeholder="Ví dụ: 0987654321"
              className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
              {...phoneForm.register("phone")}
            />
            <p className="mt-1 text-xs text-red-600">{phoneForm.formState.errors.phone?.message}</p>
          </div>

          <button
            type="submit"
            disabled={requestOtpMutation.isPending}
            className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary/95 disabled:opacity-50"
          >
            {requestOtpMutation.isPending ? "Đang gửi OTP..." : "Gửi OTP kích hoạt"}
          </button>

          <p className="text-sm text-neutral-600">
            Đã có tài khoản?{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Quay lại đăng nhập
            </Link>
          </p>
        </form>
      ) : null}

      {step === 2 ? (
        <form
          className="space-y-4"
          onSubmit={activationForm.handleSubmit((values) =>
            activateMutation.mutate({
              phone,
              otp_code: values.otp_code.trim(),
              password: values.password,
            }),
          )}
        >
          <h2 className="text-2xl font-bold text-foreground">Nhập OTP và tạo mật khẩu</h2>
          <p className="text-sm leading-relaxed text-neutral-600">
            Mã OTP đã được gửi tới Zalo của <strong>{phone}</strong>. Nhập OTP rồi đặt mật khẩu để hoàn tất kích hoạt.
          </p>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Mã OTP</label>
            <input
              type="text"
              maxLength={6}
              placeholder="Nhập 6 chữ số"
              className="w-full rounded-xl border border-border px-4 py-3 text-sm tracking-[0.3em] focus:border-primary focus:outline-none"
              {...activationForm.register("otp_code")}
            />
            <p className="mt-1 text-xs text-red-600">{activationForm.formState.errors.otp_code?.message}</p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Mật khẩu mới</label>
            <input
              type="password"
              placeholder="Tối thiểu 6 ký tự"
              className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
              {...activationForm.register("password")}
            />
            <p className="mt-1 text-xs text-red-600">{activationForm.formState.errors.password?.message}</p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Xác nhận mật khẩu</label>
            <input
              type="password"
              placeholder="Nhập lại mật khẩu"
              className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
              {...activationForm.register("confirm_password")}
            />
            <p className="mt-1 text-xs text-red-600">{activationForm.formState.errors.confirm_password?.message}</p>
          </div>

          <button
            type="submit"
            disabled={activateMutation.isPending}
            className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary/95 disabled:opacity-50"
          >
            {activateMutation.isPending ? "Đang kích hoạt..." : "Hoàn tất kích hoạt"}
          </button>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              className="font-semibold text-neutral-500 hover:underline"
              onClick={() => {
                setErrorMsg("");
                setStep(1);
              }}
            >
              Đổi số điện thoại
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || requestOtpMutation.isPending}
              className="font-semibold text-primary hover:underline disabled:opacity-50"
              onClick={() => requestOtpMutation.mutate(phone)}
            >
              {cooldown > 0 ? `Gửi lại OTP (${cooldown}s)` : "Gửi lại OTP"}
            </button>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4 py-4 text-center">
          <h2 className="text-2xl font-bold text-foreground">Kích hoạt thành công</h2>
          <p className="text-sm leading-relaxed text-neutral-600">
            Tài khoản của bạn đã được kích hoạt và hệ thống đang đăng nhập tự động.
          </p>
          <Link href="/" className="inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white">
            Về trang chủ
          </Link>
        </div>
      ) : null}
    </div>
  );
}
