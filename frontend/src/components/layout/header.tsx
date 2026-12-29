"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { CircleUserRound, Heart } from "lucide-react";
import SearchBar from "@/components/shared/search-bar";
import CartIcon from "@/components/shared/cart-icon";
import Navbar from "@/components/layout/navbar";
import { getPublicSystemSettings } from "@/features/admin/api/admin.api";

import { getAuthToken } from "@/lib/auth";
import { useAuthStore } from "@/features/auth/store/use-auth-store";
import { useWishlistIds } from "@/features/user/hooks/use-wishlist";

export default function Header() {
  const { isLoggedIn, login } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const token = getAuthToken();
    if (token && !isLoggedIn) {
      login(); // Đồng bộ state nếu chưa cập nhật
    }
  }, [isLoggedIn, login]);

  const showLoggedIn = mounted && isLoggedIn;
  const { data: settings } = useQuery({
    queryKey: ["public-system-settings"],
    queryFn: getPublicSystemSettings,
    staleTime: 10 * 60 * 1000,
  });
  const { data: wishlistIds } = useWishlistIds();
  const wishlistCount = showLoggedIn && Array.isArray(wishlistIds) ? wishlistIds.length : 0;
  const showFreeshipBar = settings?.FREESHIP_ENABLED !== "false";
  const freeshipBarText =
    settings?.FREESHIP_TITLE || settings?.FREESHIP_SUBTITLE
      ? [settings?.FREESHIP_TITLE, settings?.FREESHIP_SUBTITLE].filter(Boolean).join(" • ")
      : "Miễn phí vận chuyển cho đơn từ 399.000đ • Săn deal ngay";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur">
      {showFreeshipBar && (
        <div className="bg-primary py-1.5 text-white">
          <div className="marquee-wrap text-[11px] sm:text-xs font-medium">
            <div className="marquee-track">
              <Link href="/products" className="marquee-item underline-offset-2 hover:underline">
                {freeshipBarText}
              </Link>
              <Link href="/products" className="marquee-item underline-offset-2 hover:underline">
                {freeshipBarText}
              </Link>
              <Link href="/products" className="marquee-item underline-offset-2 hover:underline">
                {freeshipBarText}
              </Link>
            </div>
          </div>
        </div>
      )}
      <div className="container-shop flex items-center gap-3 py-2 md:py-2.5">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <Image 
            src="/logo.png" 
            alt="Shop Thu Bùi Logo" 
            width={240} 
            height={80} 
            className="h-11 md:h-16 w-auto object-contain"
            priority
          />
          <div className="flex flex-col leading-tight lg:hidden">
            <span className="text-sm font-extrabold tracking-tight text-primary">SHOP THU BÙI</span>
            <span className="text-[11px] font-medium text-neutral-500">Mỹ phẩm &amp; Gia dụng chính hãng</span>
          </div>
        </Link>
        <div className="hidden flex-1 lg:block">
          <SearchBar />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href={showLoggedIn ? "/account?tab=favorites" : "/login"}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-foreground transition-colors hover:border-primary hover:text-primary"
            aria-label="Sản phẩm yêu thích"
          >
            <Heart size={18} />
            {wishlistCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-xs">
                {wishlistCount > 99 ? "99+" : wishlistCount}
              </span>
            )}
          </Link>
          <CartIcon />
          <Link
            href={showLoggedIn ? "/account" : "/login"}
            className={`hidden h-10 items-center justify-center rounded-full border border-border bg-white text-foreground transition-colors hover:bg-neutral-50 lg:inline-flex ${
              showLoggedIn ? "w-10" : "px-4 gap-2"
            }`}
            aria-label={showLoggedIn ? "Tài khoản" : "Đăng nhập"}
          >
            <CircleUserRound size={18} />
            {!showLoggedIn && <span className="text-sm font-medium">Đăng nhập</span>}
          </Link>
        </div>
      </div>
      <div className="container-shop pb-2.5 lg:hidden">
        <SearchBar />
      </div>
      <Navbar />

    </header>
  );
}
