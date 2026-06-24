import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import AccountContent from "@/features/user/components/account-content";

export const metadata = generateMetadata({
  title: "Tài khoản của tôi | SHOP THU BÙI",
  description: "Quản lý hồ sơ cá nhân, đơn hàng, địa chỉ và ưu đãi thành viên.",
  canonicalPath: "/account",
});

export default function AccountPage() {
  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Tài khoản" }]} />
      <AccountContent />
    </main>
  );
}
