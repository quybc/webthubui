import { generateMetadata } from "@/seo/generate-metadata";
import { ZnsMessagesPage } from "@/features/zns/components/zns-messages-page";

export const metadata = generateMetadata({
  title: "Lịch sử gửi tin ZNS | Admin",
  description: "Tra cứu và theo dõi chi tiết nhật ký gửi ZNS.",
  canonicalPath: "/quan-li-thu-bui-shop/zns/messages",
});

export default function AdminZnsMessagesPage() {
  return <ZnsMessagesPage />;
}
