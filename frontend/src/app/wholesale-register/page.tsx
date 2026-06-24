import { generateMetadata } from "@/seo/generate-metadata";
import WholesaleRegisterPageClient from "./page-client";

export const metadata = generateMetadata({
  title: "Đăng ký Khách sỉ B2B | SHOP THU BÙI",
  description: "Biểu mẫu đăng ký đại lý bán sỉ B2B, nhà thuốc, quầy thuốc. Xác thực và duyệt nhanh chóng trong 24h.",
  canonicalPath: "/wholesale-register",
});

export default function Page() {
  return (
    <main className="w-full bg-[#f8faf9] min-h-screen py-10 px-4">
      <WholesaleRegisterPageClient />
    </main>
  );
}
