import { generateMetadata } from "@/seo/generate-metadata";
import { ZnsSettingsPage } from "@/features/zns/components/zns-settings-page";

export const metadata = generateMetadata({
  title: "Cấu hình ZNS | Admin",
  description: "Quản lý kết nối Zalo OA, cấu hình OTP và phân quyền.",
  canonicalPath: "/quan-li-thu-bui-shop/zns/settings",
});

export default function AdminZnsSettingsPage() {
  return <ZnsSettingsPage />;
}
