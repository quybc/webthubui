import AdminGuard from "@/features/admin/components/admin-guard";
import { ZnsAdminShell } from "@/features/zns/components/zns-admin-shell";

export default function AdminZnsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminGuard>
      <ZnsAdminShell>{children}</ZnsAdminShell>
    </AdminGuard>
  );
}
