import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import LoginForm from "@/features/auth/components/login-form";

export const metadata = generateMetadata({
  title: "Đăng nhập | SHOP THU BÙI",
  description: "Đăng nhập để theo dõi đơn hàng, lưu địa chỉ và nhận ưu đãi thành viên.",
  canonicalPath: "/login",
});

export default function LoginPage() {
  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Đăng nhập" }]} />
      <section className="mx-auto grid max-w-5xl gap-6 rounded-3xl border border-border bg-white p-6 md:grid-cols-2 md:p-8">
        <div className="space-y-4 rounded-2xl bg-accent p-6">
          <p className="text-sm font-semibold uppercase text-primary">Member Benefits</p>
          <h1 className="text-3xl font-bold text-foreground">Chào mừng quay lại</h1>
          <p className="text-sm text-neutral-600">
            Đăng nhập để quản lý đơn hàng, theo dõi flash sale và nhận voucher cá nhân hóa.
          </p>
          <ul className="space-y-2 text-sm text-neutral-700">
            <li>• Theo dõi trạng thái đơn hàng theo thời gian thực</li>
            <li>• Lưu sản phẩm yêu thích và giỏ hàng</li>
            <li>• Nhận ưu đãi độc quyền từ SHOP THU BÙI</li>
          </ul>
        </div>
        <LoginForm />
      </section>
    </main>
  );
}
