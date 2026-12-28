import { generateMetadata } from "@/seo/generate-metadata";
import { ZnsAutomationsPage } from "@/features/zns/components/zns-automations-page";

export const metadata = generateMetadata({
  title: "Luồng gửi tự động ZNS | Admin",
  description: "Cấu hình các luồng gửi ZNS tự động.",
  canonicalPath: "/quan-li-thu-bui-shop/zns/automations",
});

export default function AdminZnsAutomationsPage() {
  return <ZnsAutomationsPage />;
}
