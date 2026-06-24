import { generateMetadata } from "@/seo/generate-metadata";
import Breadcrumb from "@/components/shared/breadcrumb";
import CheckoutClient from "@/features/checkout/components/CheckoutClient";

export const metadata = generateMetadata({
  title: "Thanh toán | SHOP THU BÙI",
  description: "Nhập thông tin nhận hàng và chọn phương thức thanh toán nhanh.",
  canonicalPath: "/checkout",
});


export default function CheckoutPage() {
  return (
    <main className="container-shop space-y-6 py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Thanh toán" }]} />
      <h1 className="text-2xl font-bold text-foreground">Thanh toán</h1>
      
      <CheckoutClient />
    </main>
  );
}

