import Link from "next/link";
import { BookOpen, Search, ShoppingCart, QrCode, PackageCheck } from "lucide-react";
import Breadcrumb from "@/components/shared/breadcrumb";
import { generateMetadata } from "@/seo/generate-metadata";

export const metadata = generateMetadata({
  title: "Hướng dẫn mua hàng & Sử dụng web | SHOP THU BÙI",
  description: "Hướng dẫn từng bước tìm sản phẩm, áp mã giảm giá, thanh toán COD/QR 5 phút và theo dõi đơn hàng tại SHOP THU BÙI.",
  canonicalPath: "/huong-dan-mua-hang",
});

const STEPS = [
  {
    icon: Search,
    title: "Bước 1: Tìm và chọn sản phẩm",
    items: [
      "Gõ tên sản phẩm vào thanh tìm kiếm hoặc chọn theo Danh mục / Flash Sale trên trang chủ.",
      "Bấm vào sản phẩm để xem giá bán, phân loại (nếu có) và số lượng còn hàng.",
      "Bấm \"Thêm vào giỏ\" để chọn nhiều món, hoặc bấm \"Mua ngay\" để đặt luôn.",
    ],
  },
  {
    icon: ShoppingCart,
    title: "Bước 2: Kiểm tra giỏ hàng & Chọn mã giảm giá",
    items: [
      "Bấm biểu tượng Giỏ hàng ở góc trên bên phải để xem lại sản phẩm và chỉnh số lượng.",
      "Chọn mã khuyến mãi đã lưu (hoặc nhập mã giảm giá) ở phần Thanh toán để được trừ tiền trực tiếp.",
    ],
  },
  {
    icon: QrCode,
    title: "Bước 3: Nhập địa chỉ & Thanh toán",
    items: [
      "Điền họ tên, số điện thoại và chọn đầy đủ Tỉnh/Thành phố, Phường/Xã (có thể lưu địa chỉ để lần sau không cần nhập lại).",
      "Chọn Thanh toán khi nhận hàng (COD) hoặc Chuyển khoản ngân hàng (QR tự động).",
      "Nếu chọn chuyển khoản QR: vui lòng quét mã QR trong vòng 5 phút. Tiền về hệ thống sẽ tự động xác nhận đơn ngay (quá 5 phút chưa thanh toán đơn sẽ tự động hủy).",
    ],
  },
  {
    icon: PackageCheck,
    title: "Bước 4: Theo dõi đơn & Nhận hàng",
    items: [
      "Vào mục Đơn hàng để xem trạng thái đơn (Chờ xác nhận → Đã xác nhận → Đang giao → Hoàn thành).",
      "Nếu đơn chưa xác nhận, quý khách có thể tự bấm Hủy đơn ngay trong chi tiết đơn hàng.",
      "Khi nhận hàng, nhớ quay video mở hộp để được áp dụng bảo hành 1-1 và đổi trả nếu có đổ vỡ.",
    ],
  },
];

export default function BuyingGuidePage() {
  return (
    <main className="container-shop space-y-6 py-6 pb-24 lg:pb-10">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Hướng dẫn mua hàng" }]} />

      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs sm:p-8">
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-primary">
            <BookOpen size={24} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
              Hướng dẫn sử dụng &amp; mua hàng trên website
            </h1>
            <p className="text-xs text-neutral-500 sm:text-sm">
              4 bước đơn giản để đặt hàng nhanh chóng tại SHOP THU BÙI
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="rounded-xl border border-border bg-neutral-50/60 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
                    <Icon size={16} />
                  </span>
                  <h2>{step.title}</h2>
                </div>
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-neutral-700 sm:text-sm">
                  {step.items.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-5">
          <Link
            href="/products"
            className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:opacity-90"
          >
            Xem sản phẩm ngay
          </Link>
          <Link
            href="/chinh-sach-doi-tra"
            className="rounded-xl border border-border bg-white px-5 py-2.5 text-xs font-bold text-foreground hover:bg-neutral-50"
          >
            Xem chính sách đổi trả &amp; bảo hành
          </Link>
          <Link
            href="/chinh-sach-bao-mat"
            className="rounded-xl border border-border bg-white px-5 py-2.5 text-xs font-bold text-foreground hover:bg-neutral-50"
          >
            Xem chính sách bảo mật
          </Link>
        </div>
      </section>
    </main>
  );
}
