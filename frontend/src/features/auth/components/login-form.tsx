"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginWithPassword } from "@/features/auth/api/auth.api";
import { setAuthSession } from "@/lib/auth";

const schema = z.object({
  phone: z.string().regex(/^[0-9+]{9,15}$/, "Số điện thoại không hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
});

type Values = z.infer<typeof schema>;

import { useState, useEffect } from "react";
import { useAuthStore } from "@/features/auth/store/use-auth-store";

export default function LoginForm() {
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);
  const { login } = useAuthStore();
  const queryClient = useQueryClient();

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { phone: "", password: "" },
  });

  const loginMutation = useMutation({
    mutationFn: (values: Values) => loginWithPassword(values),
    onSuccess: (data) => {
      setAuthSession(
        data.token,
        data.user.role,
        Boolean(data.user.wholesale_approved),
        data.user.permissions || [],
        Boolean(data.user.is_super_admin),
      );
      queryClient.clear(); // Xóa sạch cache để tải thông tin user mới hoàn toàn
      login(); // UPDATE GLOBAL STATE
      if ((data.user.permissions || []).includes("admin.access") || Boolean(data.user.is_super_admin)) {
        router.replace("/quan-li-thu-bui-shop");
        return;
      }
      router.replace("/");
    },
  });

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return <div className="h-40 animate-pulse rounded-2xl bg-neutral-100" />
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
