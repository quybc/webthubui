import Link from "next/link";
import { RefreshCw, Video, Zap, PackageX, CheckCircle2 } from "lucide-react";
import Breadcrumb from "@/components/shared/breadcrumb";
import { generateMetadata } from "@/seo/generate-metadata";

export const metadata = generateMetadata({
  title: "Chính sách đổi trả & Bảo hành | SHOP THU BÙI",
  description: "Chính sách bảo hành 1-1 có video mở hộp, bảo hành điện tử 30 ngày và đổi trả hàng đổ vỡ tại SHOP THU BÙI.",
  canonicalPath: "/chinh-sach-doi-tra",
});

export default function ReturnPolicyPage() {
  return (
    <main className="container-shop space-y-6 py-6 pb-24 lg:pb-10">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Chính sách đổi trả" }]} />

      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs sm:p-8">
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-primary">
            <RefreshCw size={24} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">Chính sách đổi trả &amp; Bảo hành</h1>
            <p className="text-xs text-neutral-500 sm:text-sm">
              Bảo vệ quyền lợi khách hàng minh bạch, nhanh chóng tại SHOP THU BÙI
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-primary">
              <Video size={18} />
              <span>Có video mở hộp: Bảo hành 1-1</span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-700">
              Khi nhận hàng, quý khách vui lòng <strong>quay video liền mạch quá trình mở gói hàng</strong> (thấy rõ mã đơn và sản phẩm). Có video đối chiếu, shop hỗ trợ <strong>bảo hành 1 đổi 1</strong> ngay.
            </p>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-sky-800">
              <Zap size={18} />
              <span>Hàng điện tử: Bảo hành 1-1 (30 ngày)</span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-700">
              Tất cả các sản phẩm <strong>điện tử, thiết bị gia dụng điện</strong> được áp dụng chính sách <strong>bảo hành 1 đổi 1 trong vòng 30 ngày</strong> kể từ ngày nhận hàng nếu có lỗi kỹ thuật từ nhà sản xuất.
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-800">
              <PackageX size={18} />
              <span>Hàng đổ vỡ: Shop chịu đổi trả</span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-700">
              Trường hợp sản phẩm bị <strong>đổ vỡ, nứt, móp méo hoặc rò rỉ</strong> trong quá trình vận chuyển, bên shop sẽ <strong>đổi trả sản phẩm mới hoàn toàn miễn phí</strong> cho quý khách.
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-4 text-sm leading-relaxed text-neutral-700">
          <h2 className="text-base font-bold text-foreground">Quy trình yêu cầu bảo hành / đổi trả</h2>
          <ul className="space-y-2">
            {[
              "Quay video mở hộp rõ nét (không cắt ghép) ngay khi bóc kiện hàng.",
              "Kiểm tra mã đơn hàng trong mục Đơn hàng trên website.",
              "Nhắn tin gửi video kèm mã đơn hàng qua Zalo / Fanpage ở nút Hỗ trợ góc dưới màn hình để nhân viên xác nhận và gửi đổi mới 1-1 ngay.",
            ].map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>{step}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <Link
              href="/huong-dan-mua-hang"
              className="inline-flex items-center rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:opacity-90"
            >
              Xem thêm: Hướng dẫn mua hàng trên web
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
