"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingBag,
  Tags,
  Users,
  LogOut,
  Building,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Link2,
} from "lucide-react";
import { clearAuthSession, getAuthPermissions, getIsSuperAdmin } from "@/lib/auth";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "../admin-permissions";

interface SubMenuItem {
  id: string;
  label: string;
  badge?: number;
  href: string;
  menuKey?: string;
  settingsTab?: string;
}

interface MenuGroup {
  id: string;
  label: string;
  icon: any;
  action?: () => void;
  href?: string;
  menuKey?: string;
  submenus?: SubMenuItem[];
  badge?: number;
}

interface AdminSidebarProps {
  activeId?: string; // e.g. "overview", "orders", "products_list", "zalo", etc.
  onSelectMenu?: (menuKey: string, settingsTab?: string) => void;
}

export default function AdminSidebar({ activeId, onSelectMenu }: AdminSidebarProps) {
  const router = useRouter();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("admin_sidebar_collapsed") === "true";
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem("admin_sidebar_collapsed", String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  const authPermissions = useMemo(
    () => (typeof window !== "undefined" ? getAuthPermissions() : []),
    [],
  );
  const isSuperAdmin = useMemo(
    () => (typeof window !== "undefined" ? getIsSuperAdmin() : false),
    [],
  );

  const canViewDashboard = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.DASHBOARD_VIEW, isSuperAdmin);
  const canViewOrders = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.ORDERS_VIEW, isSuperAdmin);
  const canManageProducts = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.PRODUCTS_MANAGE, isSuperAdmin);
  const canManageCategories = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.CATEGORIES_MANAGE, isSuperAdmin);
  const canManageBrands = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.BRANDS_MANAGE, isSuperAdmin);
  const canManageBanners = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.BANNERS_MANAGE, isSuperAdmin);
  const canManageIntegrations = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.INTEGRATIONS_MANAGE, isSuperAdmin);
  const canManageFaqs = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.FAQS_MANAGE, isSuperAdmin);
  const canManageChatbot = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.CHATBOT_MANAGE, isSuperAdmin);
  const canViewCustomers = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.CUSTOMERS_VIEW, isSuperAdmin);
  const canReviewWholesale = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.WHOLESALE_REVIEW, isSuperAdmin);
  const canManageStaff = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.STAFF_MANAGE, isSuperAdmin);
  const canManagePromotions = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.PROMOTIONS_MANAGE, isSuperAdmin);
  const canManageSettings = hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.SETTINGS_MANAGE, isSuperAdmin);
  const canViewSecurity = isSuperAdmin || hasAdminPermission(authPermissions, ADMIN_PERMISSIONS.SETTINGS_MANAGE, isSuperAdmin);

  const handleNavigate = (item: { href?: string; menuKey?: string; settingsTab?: string }) => {
    if (onSelectMenu && item.menuKey) {
      onSelectMenu(item.menuKey, item.settingsTab);
    } else if (item.href) {
      router.push(item.href);
    }
  };

  const menuGroups = useMemo<MenuGroup[]>(() => {
    return [
      {
        id: "overview",
        label: "Tổng quan",
        icon: LayoutDashboard,
        href: "/admin?menu=overview",
        menuKey: "overview",
      },
      {
        id: "orders",
        label: "Đơn hàng & Giao dịch",
        icon: ShoppingBag,
        href: "/admin?menu=orders",
        menuKey: "orders",
      },
      {
        id: "products",
        label: "Sản phẩm & Danh mục",
        icon: Package,
        submenus: [
          {
            id: "products_list",
            label: "Tất cả sản phẩm",
            href: "/admin?menu=products",
            menuKey: "products",
          },
          {
            id: "categories",
            label: "Quản lý danh mục",
            href: "/admin?menu=categories",
            menuKey: "categories",
          },
          {
            id: "brands",
            label: "Quản lý thương hiệu",
            href: "/admin?menu=brands",
            menuKey: "brands",
          },
        ],
      },
      {
        id: "customers",
        label: "Khách hàng & B2B",
        icon: Users,
        submenus: [
          {
            id: "users_list",
            label: "Khách hàng",
            href: "/admin?menu=users",
            menuKey: "users",
          },
          {
            id: "wholesale_verify",
            label: "Phê duyệt Khách sỉ B2B",
            href: "/admin?menu=wholesale_verification",
            menuKey: "wholesale_verification",
          },
        ],
      },
      {
        id: "staff_group",
        label: "Nhân viên & Phân quyền",
        icon: Building,
        submenus: [
          {
            id: "staff_list",
            label: "Quản lý nhân viên",
            href: "/admin?menu=staff",
            menuKey: "staff",
          },
        ],
      },
      {
        id: "marketing",
        label: "Tiếp thị & Khuyến mãi",
        icon: Tags,
        submenus: [
          {
            id: "promotions",
            label: "Chương trình khuyến mãi",
            href: "/admin?menu=promotions",
            menuKey: "promotions",
          },
        ],
      },
      {
        id: "integrations",
        label: "Kết nối & Tích hợp",
        icon: Link2,
        submenus: [
          {
            id: "pancake",
            label: "Đồng bộ Pancake",
            href: "/admin?menu=settings&tab=pancake",
            menuKey: "settings",
            settingsTab: "pancake",
          },
          {
            id: "zalo",
            label: "Zalo ZNS & Tin nhắn",
            href: "/admin/zns",
            menuKey: "zalo",
          },
          {
            id: "chatbot",
            label: "Kịch bản Chatbot FAQ",
            href: "/admin?menu=faqs",
            menuKey: "faqs",
          },
        ],
      },
      {
        id: "security",
        label: "Security Center",
        icon: Bell,
        href: "/admin?menu=security",
        menuKey: "security",
      },
      {
        id: "settings",
        label: "Website & Hệ thống",
        icon: Settings,
        submenus: [
          {
            id: "theme_favicon",
            label: "Giao diện & Favicon",
            href: "/admin?menu=settings&tab=theme",
            menuKey: "settings",
            settingsTab: "theme",
          },
          {
            id: "banners",
            label: "Banner trang chủ",
            href: "/admin?menu=settings&tab=banners",
            menuKey: "settings",
            settingsTab: "banners",
          },
          {
            id: "about_page",
            label: "Trang Giới thiệu",
            href: "/admin?menu=settings&tab=about",
            menuKey: "settings",
            settingsTab: "about",
          },
          {
            id: "footer_config",
            label: "Cấu hình Footer",
            href: "/admin?menu=settings&tab=footer",
            menuKey: "settings",
            settingsTab: "footer",
          },
          {
            id: "reviews",
            label: "Đánh giá khách hàng",
            href: "/admin?menu=settings&tab=reviews",
            menuKey: "settings",
            settingsTab: "reviews",
          },
          {
            id: "general_notifications",
            label: "Cài đặt chung & Popup",
            href: "/admin?menu=settings&tab=notifications",
            menuKey: "settings",
            settingsTab: "notifications",
          },
          {
            id: "email_smtp",
            label: "SMTP & Email",
            href: "/admin?menu=settings&tab=email",
            menuKey: "settings",
            settingsTab: "email",
          },
        ],
      },
    ];
  }, []);

  const visibleMenuGroups = useMemo(() => {
    const visibleSubmenus = new Set<string>([
      ...(canViewOrders ? ["orders"] : []),
      ...(canManageProducts ? ["products_list"] : []),
      ...(canManageCategories ? ["categories"] : []),
      ...(canManageBrands ? ["brands"] : []),
      ...(canViewCustomers ? ["users_list"] : []),
      ...(canManageStaff ? ["staff_list"] : []),
      ...(canReviewWholesale ? ["wholesale_verify"] : []),
      ...(canManagePromotions ? ["promotions"] : []),
      ...(canManageBanners ? ["banners"] : []),
      ...(canManageIntegrations ? ["reviews", "pancake", "zalo"] : []),
      ...(canManageFaqs || canManageChatbot ? ["chatbot"] : []),
      ...(canManageSettings ? ["general_notifications", "email_smtp", "theme_favicon", "footer_config", "shipping_config", "about_page"] : []),
    ]);

    return menuGroups
      .map((group) => {
        if (!group.submenus?.length) {
          if (group.id === "overview" && canViewDashboard) return group;
          if (group.id === "security" && canViewSecurity) return group;
          return null;
        }
        const submenus = group.submenus.filter((item) => visibleSubmenus.has(item.id));
        if (!submenus.length) return null;
        return { ...group, submenus };
      })
      .filter(Boolean) as MenuGroup[];
  }, [
    canManageBanners,
    canManageBrands,
    canManageCategories,
    canManageChatbot,
    canManageFaqs,
    canManageIntegrations,
    canManageProducts,
    canManagePromotions,
    canManageSettings,
    canManageStaff,
    canViewSecurity,
    canReviewWholesale,
    canViewCustomers,
    canViewDashboard,
    canViewOrders,
    menuGroups,
  ]);

  // Determine active state for each group
  const isSubActive = (sub: SubMenuItem) => {
    if (activeId) return sub.id === activeId || sub.menuKey === activeId;
    return false;
  };

  const isGroupActive = (group: MenuGroup) => {
    if (activeId) {
      if (group.id === activeId || group.menuKey === activeId) return true;
      if (group.submenus) {
        return group.submenus.some((s) => s.id === activeId || s.menuKey === activeId);
      }
    }
    return false;
  };

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    visibleMenuGroups.forEach((g) => {
      if (isGroupActive(g)) {
        initial[g.id] = true;
      }
    });
    // Default open integrations if ZNS active
    if (activeId === "zalo" || activeId === "zns") {
      initial["integrations"] = true;
    }
    return initial;
  });

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  return (
    <aside className={`flex shrink-0 min-h-[680px] flex-col justify-between rounded-2xl border border-[#dbe7e4] dark:border-[#2b4c43] bg-white dark:bg-[#11221e] p-3 transition-all duration-300 ${isSidebarCollapsed ? "w-16" : "w-60"}`}>
      <div>
        {/* Header / Shop Info */}
        <div className={`mb-4 rounded-xl bg-[#edf4f2] dark:bg-[#1a382e] p-3 transition-all duration-300 flex items-center ${isSidebarCollapsed ? "justify-center" : "gap-3"}`}>
          {isSidebarCollapsed ? (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1f6a52] text-white text-xs font-bold shadow-sm">
              TB
            </div>
          ) : (
            <div className="flex items-center gap-3 w-full">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1f6a52] text-white text-sm font-bold shadow-sm">
                TB
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-bold text-[#1f3f38] dark:text-emerald-400 truncate leading-tight">Thu Bùi</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4f8a7e] dark:text-[#4fac99] truncate mt-0.5">
                  Medical Beauty
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Menu groups */}
        <div className="space-y-1">
          {visibleMenuGroups.map((group) => {
            const hasSub = !!group.submenus?.length;
            const groupActive = isGroupActive(group);
            const isGroupOpen = !!openGroups[group.id];
            const Icon = group.icon;

            if (isSidebarCollapsed) {
              return (
                <div key={group.id} className="relative group/menu flex justify-center py-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (!hasSub && group.href) {
                        handleNavigate(group);
                      } else {
                        toggleGroup(group.id);
                      }
                    }}
                    className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors relative ${
                      groupActive
                        ? "bg-[#1f6a52] text-white shadow-sm"
                        : "text-[#2b3f39] dark:text-slate-300 hover:bg-[#eef4f2] dark:hover:bg-[#1a382e]"
                    }`}
                  >
                    <Icon size={18} />
                  </button>

                  {/* HOVER FLYOUT MENU */}
                  <div className="absolute left-full top-0 ml-3 z-55 hidden group-hover/menu:block w-52 rounded-xl border border-slate-200 dark:border-[#2b4c43] bg-white dark:bg-[#162a24] p-2.5 shadow-xl transition-all duration-200">
                    <div className="px-2.5 py-1.5 font-bold text-xs text-[#4f8a7e] dark:text-emerald-400 border-b border-slate-100 dark:border-slate-800 mb-1.5 flex items-center justify-between">
                      <span>{group.label}</span>
                    </div>
                    {hasSub && group.submenus ? (
                      <div className="space-y-0.5">
                        {group.submenus.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleNavigate(sub)}
                            className={`w-full text-left flex items-center justify-between px-2.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                              isSubActive(sub)
                                ? "bg-[#edf4f2] text-[#1f6a52] dark:bg-[#1a382e] dark:text-emerald-400 font-bold"
                                : "text-slate-650 dark:text-slate-350 hover:bg-[#f4f7f6] dark:hover:bg-[#203c34]"
                            }`}
                          >
                            <span>{sub.label}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => group.href && handleNavigate(group)}
                        className="w-full text-left px-2.5 py-2 text-xs font-semibold text-slate-650 dark:text-slate-350 hover:bg-[#f4f7f6] dark:hover:bg-[#203c34] rounded-md transition-colors"
                      >
                        Đi tới {group.label}
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            // Expanded sidebar rendering
            return (
              <div key={group.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!hasSub && group.href) {
                      handleNavigate(group);
                    } else {
                      toggleGroup(group.id);
                    }
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors ${
                    !hasSub && groupActive
                      ? "bg-[#1f6a52] text-white shadow-sm"
                      : "text-[#2b3f39] dark:text-slate-300 hover:bg-[#eef4f2] dark:hover:bg-[#1a382e]"
                  } ${hasSub && groupActive ? "text-[#1f6a52] dark:text-emerald-400 font-bold" : ""}`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon size={18} className={groupActive && hasSub ? "text-[#1f6a52] dark:text-emerald-400" : ""} />
                    <span className="truncate">{group.label}</span>
                  </div>

                  {hasSub && (
                    <div className="flex items-center gap-1.5">
                      {isGroupOpen ? <ChevronUp size={14} className="opacity-60" /> : <ChevronDown size={14} className="opacity-60" />}
                    </div>
                  )}
                </button>

                {/* Submenu rendering under parent item */}
                {hasSub && isGroupOpen && group.submenus && (
                  <div className="ml-4 pl-3.5 space-y-1 border-l border-[#dbe7e4] dark:border-[#2b4c43] transition-all">
                    {group.submenus.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleNavigate(sub)}
                        className={`flex w-full items-center justify-between rounded-md px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                          isSubActive(sub)
                            ? "bg-[#edf4f2] text-[#1f6a52] dark:bg-[#1a382e] dark:text-emerald-400 font-bold"
                            : "text-[#5f766f] dark:text-slate-400 hover:bg-[#f4f7f6] dark:hover:bg-[#1c322c] hover:text-[#2b3f39] dark:hover:text-white"
                        }`}
                      >
                        <span className="truncate">{sub.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom actions (Collapse toggle & Logout) */}
      <div className="mt-4 space-y-2 pt-2 border-t border-[#dbe7e4] dark:border-[#2b4c43]">
        <button
          type="button"
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#dbe7e4] dark:border-[#2b4c43] px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-[#f4f7f6] dark:hover:bg-[#1a382e] transition-colors"
          title={isSidebarCollapsed ? "Mở rộng Sidebar" : "Thu gọn Sidebar"}
        >
          {isSidebarCollapsed ? (
            <ChevronRight size={16} />
          ) : (
            <>
              <ChevronLeft size={16} />
              <span>Thu gọn sidebar</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            clearAuthSession();
            router.replace("/login");
          }}
          className={`flex w-full items-center justify-center gap-2 rounded-lg border border-[#dbe7e4] dark:border-[#2b4c43] px-3 py-2 text-sm font-semibold text-[#a83f52] hover:bg-[#fff1f4] dark:hover:bg-[#3d1820] transition-colors ${
            isSidebarCollapsed ? "px-1" : ""
          }`}
        >
          <LogOut size={16} className="shrink-0" />
          {!isSidebarCollapsed && <span>Đăng xuất</span>}
        </button>
      </div>
    </aside>
  );
}
