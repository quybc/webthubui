import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/quan-li-thu-bui-shop")) return NextResponse.next();

  const token = request.cookies.get("auth_token")?.value;
  const role = request.cookies.get("auth_role")?.value;
  const isSuperAdmin = request.cookies.get("auth_is_super_admin")?.value === "1";
  const rawPerms = request.cookies.get("auth_permissions")?.value || "";

  let hasAdminAccess = false;
  try {
    const parsed = JSON.parse(decodeURIComponent(rawPerms));
    hasAdminAccess = Array.isArray(parsed) && parsed.includes("admin.access");
  } catch {
    hasAdminAccess = false;
  }

  if (!token || (!isSuperAdmin && role !== "admin" && !hasAdminAccess)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/quan-li-thu-bui-shop/:path*"],
};
