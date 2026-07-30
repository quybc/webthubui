import { generateMetadata } from "@/seo/generate-metadata";
import { ZnsAutomationsPage } from "@/features/zns/components/zns-automations-page";

export const metadata = generateMetadata({
  title: "Luồng gửi tự động ZNS | Admin",
  description: "Cấu hình các luồng gửi ZNS tự động.",
  canonicalPath: "/admin/zns/automations",
});

export default function AdminZnsAutomationsPage() {
  return <ZnsAutomationsPage />;
}
