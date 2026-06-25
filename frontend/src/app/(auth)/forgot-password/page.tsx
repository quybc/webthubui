import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import ForgotPasswordForm from "@/features/auth/components/forgot-password-form";
import { Sparkles } from "lucide-react";

export const metadata = generateMetadata({
  title: "Quên mật khẩu | SHOP THU BÙI",
  description: "Đặt lại mật khẩu tài khoản của bạn thông qua mã xác thực Gmail tại SHOP THU BÙI.",
  canonicalPath: "/forgot-password",
});

export default function ForgotPasswordPage() {
  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Quên mật khẩu" }]} />
      <section className="mx-auto grid max-w-5xl gap-6 rounded-3xl border border-border bg-white p-6 md:grid-cols-2 md:p-8">
        <div className="space-y-4 rounded-2xl bg-accent p-6 flex flex-col justify-center">
          <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#1f6a52]/10 border border-[#1f6a52]/10 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3 w-3 fill-current text-primary" />
            HỖ TRỢ TÀI KHOẢN
          </div>
          <h1 className="text-3xl font-bold text-foreground">Khôi phục mật khẩu</h1>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Đừng lo lắng! Chỉ cần vài bước đơn giản xác thực qua email, bạn sẽ có thể khôi phục lại mật khẩu và tiếp tục mua sắm cùng SHOP THU BÙI.
          </p>
          <ul className="space-y-2 text-sm text-neutral-700 pt-2">
            <li>• Nhận mã xác thực OTP tức thì qua Gmail</li>
            <li>• Đặt lại mật khẩu mới nhanh chóng và bảo mật</li>
            <li>• Tiếp tục theo dõi đơn hàng và giỏ hàng của bạn</li>
          </ul>
        </div>
        <div className="flex items-center">
          <ForgotPasswordForm />
        </div>
      </section>
    </main>
  );
}
