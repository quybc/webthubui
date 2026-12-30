import { Suspense } from "react";
import Breadcrumb from "@/components/shared/breadcrumb";
import AccountActivationForm from "@/features/auth/components/account-activation-form";
import { generateMetadata } from "@/seo/generate-metadata";

export const metadata = generateMetadata({
  title: "Kích hoạt tài khoản | SHOP THU BÙI",
  description: "Kích hoạt tài khoản từ dữ liệu khách hàng đã mua hàng tại SHOP THU BÙI bằng OTP Zalo.",
  canonicalPath: "/activate-account",
});

export default function ActivateAccountPage() {
  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Kích hoạt tài khoản" }]} />
      <section className="mx-auto grid max-w-5xl gap-6 rounded-3xl border border-border bg-white p-6 md:grid-cols-2 md:p-8">
        <div className="space-y-4 rounded-2xl bg-accent p-6">
          <p className="text-sm font-semibold uppercase text-primary">Khách Hàng Đã Mua</p>
          <h1 className="text-3xl font-bold text-foreground">Kích hoạt để nhận quyền lợi thành viên</h1>
          <p className="text-sm text-neutral-600">
            Nếu số điện thoại của bạn đã có đơn hàng tại shop, bạn có thể kích hoạt tài khoản để xem điểm,
            theo dõi đơn hàng và nhận ưu đãi cá nhân hóa.
          </p>
          <ul className="space-y-2 text-sm text-neutral-700">
            <li>• Liên kết lịch sử mua hàng hiện có</li>
            <li>• Theo dõi đơn và điểm tích lũy trên web</li>
            <li>• Nhận thông báo Zalo và khuyến mãi phù hợp hơn</li>
          </ul>
        </div>
        <Suspense fallback={null}>
          <AccountActivationForm />
        </Suspense>
      </section>
    </main>
  );
}
