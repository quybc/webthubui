"use client";

import { usePathname } from "next/navigation";
import Header from "@/components/layout/header";
import Footer from "@/components/layout/footer";
import MobileBottomNav from "@/components/layout/mobile-bottom-nav";
import ChatWidget from "@/features/chat/components/ChatWidget";
import SystemNotificationPopup from "@/components/layout/SystemNotificationPopup";

type SiteShellProps = {
  children: React.ReactNode;
};

export default function SiteShell({ children }: SiteShellProps) {
  const pathname = usePathname() || "";
  const isAdminRoute = pathname.startsWith("/quan-li-thu-bui-shop");

  if (isAdminRoute) {
    return <div className="min-h-screen bg-background text-foreground">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-background pb-16 text-foreground lg:pb-0">
      <Header />
      {children}
      <Footer />
      <MobileBottomNav />
      <ChatWidget />
      <SystemNotificationPopup />
    </div>
  );
}
