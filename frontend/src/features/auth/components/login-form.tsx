"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginWithPassword, resendAdminLoginOtp, verifyAdminLoginOtp, type LoginUser } from "@/features/auth/api/auth.api";
import { setAuthSession } from "@/lib/auth";
import { useAuthStore } from "@/features/auth/store/use-auth-store";

const ADMIN_TRUST_TOKEN_KEY = "shopthubui_admin_trust_token";

const schema = z.object({
  phone: z.string().regex(/^[0-9+]{9,15}$/, "Số điện thoại không hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
});

type Values = z.infer<typeof schema>;

type OtpChallenge = {
  challenge_token: string;
  phone_masked: string;
  trust_days: number;
};

export default function LoginForm() {
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);
  const { login } = useAuthStore();
  const queryClient = useQueryClient();

  const [otpChallenge, setOtpChallenge] = useState<OtpChallenge | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { phone: "", password: "" },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const finishLogin = (token: string, user: LoginUser, trustedDeviceToken?: string) => {
    if (trustedDeviceToken && typeof window !== "undefined") {
      localStorage.setItem(ADMIN_TRUST_TOKEN_KEY, trustedDeviceToken);
    }
    setAuthSession(
      token,
      user.role,
      Boolean(user.wholesale_approved),
      user.permissions || [],
      Boolean(user.is_super_admin),
    );
    queryClient.clear();
    login();
    if ((user.permissions || []).includes("admin.access") || Boolean(user.is_super_admin)) {
      router.replace("/quan-li-thu-bui-shop");
      return;
    }
    router.replace("/");
  };

  const loginMutation = useMutation({
    mutationFn: (values: Values) => {
      const trusted_device_token =
        typeof window !== "undefined" ? localStorage.getItem(ADMIN_TRUST_TOKEN_KEY) || "" : "";
      return loginWithPassword({ ...values, trusted_device_token });
    },
    onSuccess: (data) => {
      if (data.otp_required && data.challenge_token) {
        setOtpChallenge({
          challenge_token: data.challenge_token,
          phone_masked: data.phone_masked || "",
          trust_days: data.trust_days || 3,
        });
        setOtpCode("");
        setOtpMessage("");
        setCooldown(data.retry_after_seconds || 60);
        return;
      }
      if (data.token && data.user) {
        finishLogin(data.token, data.user, data.trusted_device_token);
      }
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: () =>
      verifyAdminLoginOtp({
        challenge_token: otpChallenge!.challenge_token,
        otp_code: otpCode.trim(),
      }),
    onSuccess: (data) => {
      if (data.token && data.user) {
        finishLogin(data.token, data.user, data.trusted_device_token);
      }
    },
  });

  const resendOtpMutation = useMutation({
    mutationFn: () => resendAdminLoginOtp(otpChallenge!.challenge_token),
    onSuccess: (data) => {
      setCooldown(data.retry_after_seconds || 60);
      setOtpMessage("Đã gửi lại mã OTP qua Zalo.");
    },
  });

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return <div className="h-40 animate-pulse rounded-2xl bg-neutral-100" />;
  }

  if (otpChallenge) {
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (otpCode.trim().length < 4) return;
          verifyOtpMutation.mutate();
        }}
      >
        <div>
          <h2 className="text-2xl font-bold text-foreground">Xác thực OTP Zalo</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Mã xác nhận 6 số đã được gửi tới Zalo số <strong>{otpChallenge.phone_masked}</strong>.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Mã OTP</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otpCode}
            onChange={(e) => {
              setOtpCode(e.target.value.replace(/\D/g, ""));
              setOtpMessage("");
            }}
            placeholder="Nhập 6 chữ số OTP"
            className="w-full rounded-xl border border-border px-4 py-3 text-center text-lg font-bold tracking-[0.4em] focus:border-primary focus:outline-none"
          />
          <p className="mt-1.5 text-xs text-neutral-500">
            Sau khi xác thực, thiết bị này sẽ được tin cậy trong <strong>{otpChallenge.trust_days} ngày</strong> (không cần nhập lại OTP).
          </p>
        </div>

        {(verifyOtpMutation.error as Error | null)?.message ? (
          <p className="text-sm text-red-600">{(verifyOtpMutation.error as Error).message}</p>
        ) : null}
        {(resendOtpMutation.error as Error | null)?.message ? (
          <p className="text-sm text-red-600">{(resendOtpMutation.error as Error).message}</p>
        ) : null}
        {otpMessage ? <p className="text-sm font-medium text-emerald-700">{otpMessage}</p> : null}

        <button
          type="submit"
          disabled={verifyOtpMutation.isPending || otpCode.trim().length < 6}
          className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white transition-all hover:bg-primary/95 disabled:opacity-50"
        >
          {verifyOtpMutation.isPending ? "Đang xác thực..." : "Xác nhận đăng nhập"}
        </button>

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setOtpChallenge(null);
              setOtpCode("");
              setOtpMessage("");
            }}
            className="font-semibold text-neutral-600 hover:underline"
          >
            ← Quay lại đăng nhập
          </button>
          <button
            type="button"
            disabled={cooldown > 0 || resendOtpMutation.isPending}
            onClick={() => resendOtpMutation.mutate()}
            className="font-semibold text-primary hover:underline disabled:opacity-50"
          >
            {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại OTP"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="space-y-4" onSubmit={form.handleSubmit((values) => loginMutation.mutate(values))}>
      <h2 className="text-2xl font-bold text-foreground">Đăng nhập tài khoản</h2>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">Số điện thoại</label>
        <input
          type="text"
          placeholder="Ví dụ: 0987654321"
          className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
          {...form.register("phone")}
        />
        <p className="mt-1 text-xs text-red-600">{form.formState.errors.phone?.message}</p>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">Mật khẩu</label>
        <input
          type="password"
          placeholder="••••••••"
          className="w-full rounded-xl border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
          {...form.register("password")}
        />
        <p className="mt-1 text-xs text-red-600">{form.formState.errors.password?.message}</p>
        <div className="mt-1.5 flex justify-end">
          <Link href="/forgot-password" className="text-xs font-semibold text-primary hover:underline">
            Quên mật khẩu?
          </Link>
        </div>
      </div>
      {(loginMutation.error as Error | null)?.message ? (
        <div className="space-y-2">
          <p className="text-sm text-red-600">{(loginMutation.error as Error).message}</p>
          {String((loginMutation.error as Error).message || "").includes("kích hoạt tài khoản") ? (
            <Link
              href={`/activate-account?phone=${encodeURIComponent(form.getValues("phone") || "")}`}
              className="inline-flex text-sm font-semibold text-primary hover:underline"
            >
              Kích hoạt tài khoản với số này
            </Link>
          ) : null}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={loginMutation.isPending}
        className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white disabled:opacity-50 hover:bg-primary/95 transition-all"
      >
        {loginMutation.isPending ? "Đang đăng nhập..." : "Đăng nhập"}
      </button>
      <p className="text-sm text-neutral-600">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Tạo tài khoản ngay
        </Link>
      </p>
    </form>
  );
}
