"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginWithPassword, registerCustomer } from "@/features/auth/api/auth.api";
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

  const registerMutation = useMutation({
    mutationFn: async (values: RegisterFormValues) => {
      await registerCustomer(buildRegisterPayload(values));
      return loginWithPassword({ phone: values.phone, password: values.password });
    },
    onSuccess: (data) => {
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

  return (
    <form className="space-y-4" onSubmit={form.handleSubmit((values) => registerMutation.mutate(values))}>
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

      {(registerMutation.error as Error | null)?.message ? (
        <p className="text-sm text-red-600">{(registerMutation.error as Error).message}</p>
      ) : null}

      <button
        type="submit"
        disabled={registerMutation.isPending}
        className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-white disabled:opacity-50 hover:bg-primary/95 transition-all"
      >
        {registerMutation.isPending ? "Đang xử lý..." : "Tạo tài khoản"}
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
