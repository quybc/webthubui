import { generateMetadata } from "@/seo/generate-metadata";
import AdminGuard from "@/features/admin/components/admin-guard";
import AdminDashboard from "@/features/admin/components/admin-dashboard";

export const metadata = generateMetadata({
  title: "Admin Dashboard | SHOP THU BÙI",
  description: "Theo dõi doanh thu, đơn hàng, sản phẩm và hiệu suất bán hàng.",
  canonicalPath: "/quan-li-thu-bui-shop",
});

export default function AdminPage() {
  return (
    <main className="w-full px-3 py-4 lg:px-5 xl:px-6 2xl:px-8">
      <AdminGuard>
        <AdminDashboard />
      </AdminGuard>
    </main>
  );
}
