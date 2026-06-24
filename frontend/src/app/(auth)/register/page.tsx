import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import RegisterForm from "@/features/auth/components/register-form";

export const metadata = generateMetadata({
  title: "Đăng ký | SHOP THU BÙI",
  description: "Tạo tài khoản mới để mua sắm nhanh hơn và nhận ưu đãi từ SHOP THU BÙI.",
  canonicalPath: "/register",
});

export default function RegisterPage() {
  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Đăng ký" }]} />
      <section className="mx-auto grid max-w-5xl gap-6 rounded-3xl border border-border bg-white p-6 md:grid-cols-2 md:p-8">
        <RegisterForm />
        <div className="space-y-4 rounded-2xl bg-accent p-6">
          <p className="text-sm font-semibold uppercase text-primary">Welcome Gift</p>
          <h2 className="text-3xl font-bold text-foreground">Nhận voucher 50.000đ</h2>
          <p className="text-sm text-neutral-600">
            Thành viên mới được nhận ưu đãi dành riêng cho mỹ phẩm và đồ gia dụng hot trend.
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-border bg-white p-3">
              Ưu đãi sinh nhật
            </div>
            <div className="rounded-xl border border-border bg-white p-3">
              Tích điểm đổi quà
            </div>
            <div className="rounded-xl border border-border bg-white p-3">
              Flash sale sớm
            </div>
            <div className="rounded-xl border border-border bg-white p-3">
              Miễn phí vận chuyển
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
