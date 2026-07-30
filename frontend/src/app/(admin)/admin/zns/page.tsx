import { generateMetadata } from "@/seo/generate-metadata";
import { ZnsDashboardPage } from "@/features/zns/components/zns-dashboard-page";

export const metadata = generateMetadata({
  title: "Zalo ZNS & Tin nhắn | Admin",
  description: "Tổng quan thống kê gửi ZNS, chi phí và lỗi gần nhất.",
  canonicalPath: "/admin/zns",
});

export default function AdminZnsPage() {
  return <ZnsDashboardPage />;
}
