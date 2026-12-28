import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import AppProviders from "@/providers/app-providers";
import SiteShell from "@/components/layout/site-shell";
import { generateMetadata } from "@/seo/generate-metadata";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = generateMetadata({
  title: "SHOP THU BÙI - Mỹ phẩm và Đồ gia dụng",
  description:
    "Mua mỹ phẩm và đồ gia dụng hot trend tại SHOP THU BÙI. Deal mỗi ngày, flash sale, giao hàng nhanh.",
  canonicalPath: "/",
});

import { generateThemePalette } from "@/lib/theme";

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

const fetchPublicSettings = async (): Promise<Record<string, string>> => {
  try {
    const res = await fetch(`${apiBaseUrl}/api/settings/public`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return {};
    const payload = await res.json();
    return payload.success ? payload.data : {};
  } catch {
    return {};
  }
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await fetchPublicSettings();
  const primaryColor = settings.THEME_PRIMARY_COLOR || "#1f6a52";
  const palette = generateThemePalette(primaryColor);

  const faviconUrl = settings.FAVICON_URL
    ? (settings.FAVICON_URL.startsWith("http") ? settings.FAVICON_URL : `${apiBaseUrl}${settings.FAVICON_URL}`)
    : "/icon.png";

  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <link rel="icon" href={faviconUrl} />
        <style
          id="theme-palette"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `
              :root {
                --primary: ${palette.primary};
                --foreground: ${palette.foreground};
                --background: ${palette.background};
                --accent: ${palette.accent};
                --border: ${palette.border};
                --muted: ${palette.muted};
              }
            `,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className={`${inter.variable} ${poppins.variable} antialiased`}
      >
        <AppProviders>
          <SiteShell>{children}</SiteShell>
        </AppProviders>
      </body>
    </html>
  );
}
