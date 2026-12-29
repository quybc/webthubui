import Link from "next/link";
import { ShieldCheck, Lock, Eye, PhoneCall } from "lucide-react";
import Breadcrumb from "@/components/shared/breadcrumb";
import { generateMetadata } from "@/seo/generate-metadata";

export const metadata = generateMetadata({
  title: "Chính sách bảo mật | SHOP THU BÙI",
  description: "Cam kết bảo mật thông tin cá nhân và dữ liệu đơn hàng của khách hàng tại SHOP THU BÙI.",
  canonicalPath: "/chinh-sach-bao-mat",
});

export default function PrivacyPolicyPage() {
  return (
    <main className="container-shop space-y-6 py-6 pb-24 lg:pb-10">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Chính sách bảo mật" }]} />

      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs sm:p-8">
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-primary">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">Chính sách bảo mật thông tin</h1>
            <p className="text-xs text-neutral-500 sm:text-sm">
              Áp dụng tại website SHOP THU BÙI (thubuishop.vn)
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-neutral-700">
          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <Eye size={18} className="text-primary" />
              1. Thông tin chúng tôi thu thập
            </h2>
            <p>
              Khi quý khách đăng ký tài khoản hoặc đặt mua sản phẩm tại SHOP THU BÙI, hệ thống chỉ thu thập các thông tin cần thiết để phục vụ giao dịch:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Họ và tên người nhận hàng.</li>
              <li>Số điện thoại liên hệ và xác thực tài khoản (OTP).</li>
              <li>Địa chỉ giao hàng (Tỉnh/Thành phố, Phường/Xã, số nhà chi tiết).</li>
              <li>Email (nếu quý khách cung cấp) và lịch sử đơn hàng, điểm tích lũy thành viên.</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <Lock size={18} className="text-primary" />
              2. Mục đích sử dụng &amp; Cam kết bảo vệ dữ liệu
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Xử lý đơn hàng, giao hàng đúng địa chỉ và đối chiếu thanh toán chuyển khoản / COD.</li>
              <li>Gửi thông báo xác nhận đơn hàng, điểm tích lũy qua Zalo ZNS hoặc hỗ trợ bảo hành, đổi trả.</li>
              <li>Mật khẩu tài khoản được mã hóa một chiều; nhân viên hỗ trợ <strong>không bao giờ</strong> hỏi mật khẩu hay mã OTP của quý khách.</li>
              <li>SHOP THU BÙI cam kết <strong>không bán, cho thuê hay chia sẻ</strong> thông tin cá nhân của quý khách cho bên thứ ba, ngoại trừ đơn vị vận chuyển thực hiện giao đơn hàng.</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <PhoneCall size={18} className="text-primary" />
              3. Quyền của khách hàng
            </h2>
            <p>
              Quý khách có thể chủ động kiểm tra, cập nhật họ tên, địa chỉ giao hàng và đổi mật khẩu bất kỳ lúc nào trong mục{" "}
              <Link href="/account" className="font-semibold text-primary underline">
                Tài khoản
              </Link>
              , hoặc liên hệ trực tiếp với shop qua Zalo / Hotline để được hỗ trợ chỉnh sửa hoặc xóa thông tin.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
