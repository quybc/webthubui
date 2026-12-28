import { generateMetadata } from "@/seo/generate-metadata";
import { ZnsCampaignsPage } from "@/features/zns/components/zns-campaigns-page";

export const metadata = generateMetadata({
  title: "Chiến dịch ZNS | Admin",
  description: "Tạo, đặt lịch và theo dõi chiến dịch ZNS.",
  canonicalPath: "/quan-li-thu-bui-shop/zns/campaigns",
});

export default function AdminZnsCampaignsPage() {
  return <ZnsCampaignsPage />;
}
