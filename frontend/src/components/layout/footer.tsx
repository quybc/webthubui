"use client";

import { useQuery } from "@tanstack/react-query";
import { getPublicSystemSettings } from "@/features/admin/api/admin.api";

export default function Footer() {
  const { data: settings } = useQuery({
    queryKey: ["public-system-settings"],
    queryFn: getPublicSystemSettings,
    staleTime: 10 * 60 * 1000, // Cache 10 phút
  });

  const title = settings?.FOOTER_COLA_TITLE || "SHOP THU BÙI";
  const desc = settings?.FOOTER_COLA_DESC || "Chuyên mỹ phẩm và đồ gia dụng chính hãng, ưu đãi mỗi ngày.";
  const badges = (settings?.FOOTER_COLA_BADGES || "Chính hãng, Freeship, Đổi trả 7 ngày")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const colbTitle = settings?.FOOTER_COLB_TITLE || "Chính sách";
  const colbItems = (settings?.FOOTER_COLB_CONTENT || "Chính sách đổi trả\nChính sách vận chuyển\nChính sách bảo mật")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const colcTitle = settings?.FOOTER_COLC_TITLE || "Liên hệ";
  const colcItems = (settings?.FOOTER_COLC_CONTENT || "Hotline: 0900 123 456\nEmail: hello@shopthubui.vn\nĐịa chỉ: TP. Hồ Chí Minh")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const coldTitle = settings?.FOOTER_COLD_TITLE || "Mạng xã hội";
  const hasSocialLinks = !!(settings?.SOCIAL_FB_LINK || settings?.SOCIAL_IG_LINK || settings?.SOCIAL_TT_LINK || settings?.SOCIAL_ZL_LINK);

  const copyrightTemplate = settings?.FOOTER_COPYRIGHT || "© {year} SHOP THU BÙI. All rights reserved.";
  const copyrightText = copyrightTemplate.replace("{year}", String(new Date().getFullYear()));

  return (
    <footer className="mt-12 hidden border-t border-border bg-accent lg:block">
      <div className="container-shop grid gap-8 py-10 md:grid-cols-4">
        {/* Column 1: Shop Info */}
        <div>
          <h3 className="mb-3 text-base font-bold text-primary">{title}</h3>
          <p className="text-sm text-neutral-600">{desc}</p>
          {badges.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-neutral-500">
              {badges.map((badge, idx) => (
                <span key={idx} className="rounded-full bg-white px-2 py-1">
                  {badge}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Column 2: Policies */}
        <div>
          <h4 className="mb-3 text-sm font-semibold">{colbTitle}</h4>
          <ul className="space-y-2 text-sm text-neutral-600">
            {colbItems.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        {/* Column 3: Contact */}
        <div>
          <h4 className="mb-3 text-sm font-semibold">{colcTitle}</h4>
          <ul className="space-y-2 text-sm text-neutral-600">
            {colcItems.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        {/* Column 4: Socials */}
        <div>
          <h4 className="mb-3 text-sm font-semibold">{coldTitle}</h4>
          <ul className="space-y-2 text-sm text-neutral-600">
            {hasSocialLinks ? (
              <>
                {settings?.SOCIAL_FB_LINK && (
                  <li>
                    <a
                      href={settings.SOCIAL_FB_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-primary transition duration-150"
                    >
                      Facebook
                    </a>
                  </li>
                )}
                {settings?.SOCIAL_IG_LINK && (
                  <li>
                    <a
                      href={settings.SOCIAL_IG_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-primary transition duration-150"
                    >
                      Instagram
                    </a>
                  </li>
                )}
                {settings?.SOCIAL_TT_LINK && (
                  <li>
                    <a
                      href={settings.SOCIAL_TT_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-primary transition duration-150"
                    >
                      TikTok
                    </a>
                  </li>
                )}
                {settings?.SOCIAL_ZL_LINK && (
                  <li>
                    <a
                      href={settings.SOCIAL_ZL_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-primary transition duration-150"
                    >
                      Zalo
                    </a>
                  </li>
                )}
              </>
            ) : (
              <>
                <li>Facebook</li>
                <li>Instagram</li>
                <li>TikTok</li>
                <li>Zalo</li>
              </>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-neutral-500">
        {copyrightText}
      </div>
    </footer>
  );
}

