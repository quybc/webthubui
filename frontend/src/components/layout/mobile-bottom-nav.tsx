"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CircleUserRound,
  ClipboardList,
  Home,
  ShoppingBag,
  Zap,
} from "lucide-react";
import { useAuthStore } from "@/features/auth/store/use-auth-store";

export default function MobileBottomNav() {
  const pathname = usePathname() || "/";
  const { isLoggedIn } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const showLoggedIn = mounted && isLoggedIn;
  const accountHref = showLoggedIn ? "/account" : "/login";
  const ordersHref = showLoggedIn ? "/account?tab=orders" : "/login";
  const isHomeActive = pathname === "/";
  const isProductsActive = pathname.startsWith("/products") || pathname.startsWith("/category");
  const isFlashSaleActive = pathname.startsWith("/flash-sale");
  const isOrdersActive =
    mounted && pathname.startsWith("/account") && window.location.search.includes("tab=orders");
  const isAccountActive = (pathname.startsWith("/account") && !isOrdersActive) || pathname.startsWith("/login") || pathname.startsWith("/register");

  const tabClass = (active: boolean) =>
    `relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors ${
      active ? "text-primary" : "text-neutral-500 hover:text-primary"
    }`;

  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch">
        <Link href="/" className={tabClass(isHomeActive)} aria-current={isHomeActive ? "page" : undefined}>
          <Home size={20} strokeWidth={isHomeActive ? 2.4 : 1.9} />
          <span>Trang chủ</span>
        </Link>

        <Link
          href="/products"
          className={tabClass(isProductsActive)}
          aria-current={isProductsActive ? "page" : undefined}
        >
          <ShoppingBag size={20} strokeWidth={isProductsActive ? 2.4 : 1.9} />
          <span>Sản phẩm</span>
        </Link>

        <Link
          href="/flash-sale"
          className={tabClass(isFlashSaleActive)}
          aria-current={isFlashSaleActive ? "page" : undefined}
        >
          <Zap size={20} strokeWidth={isFlashSaleActive ? 2.4 : 1.9} />
          <span>Flash Sale</span>
        </Link>

        <Link
          href={ordersHref}
          className={tabClass(isOrdersActive)}
          aria-current={isOrdersActive ? "page" : undefined}
        >
          <ClipboardList size={20} strokeWidth={isOrdersActive ? 2.4 : 1.9} />
          <span>Đơn hàng</span>
        </Link>

        <Link
          href={accountHref}
          className={tabClass(isAccountActive)}
          aria-current={isAccountActive ? "page" : undefined}
        >
          <CircleUserRound size={20} strokeWidth={isAccountActive ? 2.4 : 1.9} />
          <span>{showLoggedIn ? "Tài khoản" : "Đăng nhập"}</span>
        </Link>
      </div>
    </nav>
  );
}
