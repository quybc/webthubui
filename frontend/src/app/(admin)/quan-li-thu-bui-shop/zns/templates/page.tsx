import { generateMetadata } from "@/seo/generate-metadata";
import { ZnsTemplatesPage } from "@/features/zns/components/zns-templates-page";

export const metadata = generateMetadata({
  title: "Mẫu Template ZNS | Admin",
  description: "Đồng bộ và quản lý danh sách mẫu tin nhắn Zalo ZNS.",
  canonicalPath: "/quan-li-thu-bui-shop/zns/templates",
});

export default function AdminZnsTemplatesPage() {
  return <ZnsTemplatesPage />;
}
