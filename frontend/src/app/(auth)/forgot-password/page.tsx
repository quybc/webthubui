import { Sparkles } from "lucide-react";
import Breadcrumb from "@/components/shared/breadcrumb";
import ForgotPasswordForm from "@/features/auth/components/forgot-password-form";
import { generateMetadata } from "@/seo/generate-metadata";

export const metadata = generateMetadata({
  title: "Quên mật khẩu | SHOP THU BÙI",
  description: "Đặt lại mật khẩu tài khoản của bạn thông qua mã xác thực OTP gửi qua Zalo tại SHOP THU BÙI.",
  canonicalPath: "/forgot-password",
});

export default function ForgotPasswordPage() {
  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Quên mật khẩu" }]} />
      <section className="mx-auto grid max-w-5xl gap-6 rounded-3xl border border-border bg-white p-6 md:grid-cols-2 md:p-8">
        <div className="flex flex-col justify-center space-y-4 rounded-2xl bg-accent p-6">
          <div className="inline-flex self-start rounded-full border border-[#1f6a52]/10 bg-[#1f6a52]/10 px-3 py-1 text-xs font-semibold text-primary">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 fill-current text-primary" />
              HỖ TRỢ TÀI KHOẢN
            </span>
          </div>
          <h1 className="text-3xl font-bold text-foreground">Khôi phục mật khẩu</h1>
          <p className="text-sm leading-relaxed text-neutral-600">
            Nhập đúng số điện thoại đã đăng ký, hệ thống sẽ gửi OTP qua Zalo để bạn xác minh và đặt lại mật khẩu an toàn.
          </p>
          <ul className="space-y-2 pt-2 text-sm text-neutral-700">
            <li>• Nhận mã xác thực OTP qua Zalo của số điện thoại đã đăng ký</li>
            <li>• Số chưa có tài khoản web sẽ được hướng sang kích hoạt tài khoản</li>
            <li>
              • Nếu Zalo chưa đến,{" "}
              <a
                href="https://zalo.me/3940307219464861732"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary underline hover:text-primary/80"
              >
                liên hệ CSKH
              </a>{" "}
              có thể hỗ trợ xác minh và gửi lại OTP
            </li>
          </ul>
        </div>
        <div className="flex items-center">
          <ForgotPasswordForm />
        </div>
      </section>
    </main>
  );
}
