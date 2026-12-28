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
  const showFreeshipBar = settings?.FREESHIP_ENABLED !== "false";
  const freeshipBarText =
    settings?.FREESHIP_TITLE || settings?.FREESHIP_SUBTITLE
      ? [settings?.FREESHIP_TITLE, settings?.FREESHIP_SUBTITLE].filter(Boolean).join(" • ")
      : "Miễn phí vận chuyển cho đơn từ 399.000đ • Săn deal ngay";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur">
      {showFreeshipBar && (
        <div className="bg-primary py-2 text-white">
          <div className="marquee-wrap text-xs font-medium">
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
      <div className="container-shop flex items-center gap-3 py-3">
        <Link href="/" className="shrink-0">
          <Image 
            src="/logo.png" 
            alt="Shop Thu Bùi Logo" 
            width={240} 
            height={80} 
            className="h-14 md:h-20 w-auto object-contain"
            priority
          />
        </Link>
        <div className="hidden flex-1 lg:block">
          <SearchBar />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href={showLoggedIn ? "/account?tab=favorites" : "/login"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-foreground transition-colors hover:border-primary hover:text-primary"
            aria-label="Sản phẩm yêu thích"
          >
            <Heart size={18} />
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
      <div className="container-shop pb-3 lg:hidden">
        <SearchBar />
      </div>
      <Navbar />

    </header>
  );
}
