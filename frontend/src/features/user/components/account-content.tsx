"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useProfile } from "../hooks/use-profile";
import { useUpdateProfile } from "../hooks/use-update-profile";
import { useOrders } from "@/features/order/hooks/use-orders";
import { clearAuthSession } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/use-auth-store";
import OrderListTab from "@/features/order/components/order-list-tab";
import OrderDetailView from "@/features/order/components/order-detail-view";
import { User, Package, MapPin, Heart, Award, Settings, LogOut, ChevronRight } from "lucide-react";

const MENU_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "Thông tin cá nhân": User,
  "Đơn hàng": Package,
  "Sổ địa chỉ": MapPin,
  "Sản phẩm yêu thích": Heart,
  "Đăng ký Khách sỉ": Award,
  "Hồ sơ Khách sỉ": Award,
  "Quản lý web": Settings,
  "Đăng xuất": LogOut,
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  processing: "bg-blue-50 text-blue-700 border-blue-200",
  shipping: "bg-indigo-50 text-indigo-700 border-indigo-200",
  completed: "bg-green-50 text-green-700 border-green-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

const profileSchema = z.object({
  full_name: z.string().min(1, "Họ và tên không được để trống"),
  phone: z.string().regex(/^[0-9]*$/, "Số điện thoại chỉ được chứa số").optional().or(z.literal("")),
  gender: z.enum(["male", "female", "other", ""]).optional(),
  address: z.string().optional(),
});
type ProfileFormValues = z.infer<typeof profileSchema>;

const STATUS_MAP: Record<string, string> = {
  pending: "Chờ xác nhận",
  processing: "Đang xử lý",
  shipping: "Đang giao hàng",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};

import { useQuery } from "@tanstack/react-query";
import { getWholesaleStatus } from "@/features/wholesale/api/wholesale.api";
import WholesaleUpgradeForm from "@/features/wholesale/components/wholesale-upgrade-form";
import WholesaleDashboardStatus from "@/features/wholesale/components/wholesale-dashboard-status";

export default function AccountContent() {
  const router = useRouter();
  const { data: profile, isLoading: isLoadingProfile } = useProfile();
  const { mutate: updateProfile, isPending: isUpdating } = useUpdateProfile();
  const { data: orders, isLoading: isLoadingOrders } = useOrders();
  const queryClient = useQueryClient();
  const { logout } = useAuthStore();

  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "orders" | "wholesale">("profile");
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [forceShowForm, setForceShowForm] = useState(false);

  const { data: wholesaleStatus, isLoading: isLoadingWholesale, refetch: refetchWholesale } = useQuery({
    queryKey: ["wholesale-status", profile?.email],
    queryFn: () => getWholesaleStatus(profile?.email || ""),
    enabled: !!profile?.email,
    retry: false
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile?.full_name || "",
      phone: profile?.phone || "",
      gender: (profile?.gender as any) || "",
      address: profile?.address || "",
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name || "",
        phone: profile.phone || "",
        gender: (profile.gender as any) || "",
        address: profile.address || "",
      });
    }
  }, [profile, reset]);

  const onSubmit = (data: ProfileFormValues) => {
    const payload = {
      ...data,
      gender: data.gender === "" ? null : data.gender,
    };
    updateProfile(payload, {
      onSuccess: () => {
        setIsEditing(false);
      },
      onError: (err) => {
        console.error("Failed to update profile", err);
      }
    });
  };

  // Nếu không tải được profile (lỗi mạng, v.v.) thì hiện form trống cho nhập luôn
  const showForm = isEditing || !profile;

  const handleSidebarClick = (item: string) => {
    if (item === "Đăng xuất") {
      clearAuthSession();
      queryClient.clear();
      logout();
      router.replace("/login");
    } else if (item === "Đơn hàng") {
      setActiveTab("orders");
      setSelectedOrderId(null);
    } else if (item === "Thông tin cá nhân") {
      setActiveTab("profile");
    } else if (item === "Đăng ký Khách sỉ" || item === "Hồ sơ Khách sỉ") {
      setActiveTab("wholesale");
    } else if (item === "Quản lý web") {
      router.push("/admin");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      {/* Sidebar: Desktop Only */}
      <aside className="hidden lg:block space-y-2 rounded-2xl border border-border bg-white p-4">
        <h2 className="mb-3 px-3 text-base font-bold text-foreground">Tài khoản của tôi</h2>
        {[
          "Thông tin cá nhân",
          "Đơn hàng",
          "Sổ địa chỉ",
          "Sản phẩm yêu thích",
          ...(profile?.customer_type === "wholesale" || profile?.role === "WHOLESALE_CUSTOMER" ? ["Hồ sơ Khách sỉ"] : ["Đăng ký Khách sỉ"]),
          ...(profile?.role?.toLowerCase() === "admin" ? ["Quản lý web"] : []),
          "Đăng xuất"
        ].map(
          (item) => {
            const isActive = 
              (item === "Thông tin cá nhân" && activeTab === "profile") ||
              (item === "Đơn hàng" && activeTab === "orders") ||
              ((item === "Đăng ký Khách sỉ" || item === "Hồ sơ Khách sỉ") && activeTab === "wholesale");
            const Icon = MENU_ICONS[item] || User;
            return (
              <button
                key={item}
                type="button"
                onClick={() => handleSidebarClick(item)}
                className={`flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                  isActive 
                    ? "bg-primary/10 text-primary font-semibold" 
                    : "text-neutral-700 hover:bg-accent hover:text-primary"
                }`}
                suppressHydrationWarning
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item}</span>
              </button>
            );
          }
        )}
      </aside>

      <section className="space-y-6">
        {/* Mobile Header & Tabs: Visible only on Mobile */}
        {profile && (
          <div className="lg:hidden space-y-4">
            {/* Profile Overview Card */}
            <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-r from-primary/10 to-accent/50 p-4 shadow-sm">
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-white shadow-sm">
                  {profile.full_name ? profile.full_name.split(" ").pop()?.substring(0, 2).toUpperCase() : "U"}
                </div>
                
                {/* Info */}
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-bold text-foreground">{profile.full_name}</h3>
                  <p className="truncate text-xs text-neutral-500">{profile.email}</p>
                  
                  {/* Badge */}
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-2xs font-bold border ${
                      profile.customer_type === "wholesale" || profile.role === "WHOLESALE_CUSTOMER"
                        ? "bg-primary/20 text-primary border-primary/20"
                        : "bg-neutral-100 text-neutral-600 border-neutral-200"
                    }`}>
                      {profile.customer_type === "wholesale" || profile.role === "WHOLESALE_CUSTOMER" ? "Khách Sỉ" : "Khách Lẻ"}
                    </span>
                    {profile.role?.toLowerCase() === "admin" && (
                      <span className="inline-flex items-center rounded-full bg-red-50 text-red-700 border border-red-100 px-2.5 py-0.5 text-2xs font-bold">
                        Admin
                      </span>
                    )}
                  </div>
                </div>
                
                {/* Logout Button */}
                <button
                  type="button"
                  onClick={() => handleSidebarClick("Đăng xuất")}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-white text-neutral-500 shadow-sm transition-colors hover:bg-neutral-50 hover:text-red-500"
                  title="Đăng xuất"
                >
                  <LogOut className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            {/* Mobile Tab Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-none">
              {[
                { label: "Thông tin", tab: "profile", icon: User },
                { label: "Đơn hàng", tab: "orders", icon: Package },
                { label: "Khách sỉ", tab: "wholesale", icon: Award },
                ...(profile?.role?.toLowerCase() === "admin" ? [{ label: "Quản lý web", tab: "admin", icon: Settings }] : []),
              ].map((item) => {
                const isActive = activeTab === item.tab;
                const Icon = item.icon;
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => {
                      if (item.tab === "admin") {
                        handleSidebarClick("Quản lý web");
                      } else {
                        setActiveTab(item.tab as any);
                        setSelectedOrderId(null);
                      }
                    }}
                    className={`flex items-center gap-1.5 shrink-0 rounded-full px-4 py-2 text-xs font-semibold border transition-all ${
                      isActive
                        ? "bg-primary text-white border-primary shadow-sm shadow-primary/20"
                        : "bg-white border-border text-neutral-600 hover:bg-neutral-50"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {activeTab === "profile" ? (
          <>
            {isLoadingProfile ? (
              <article className="flex min-h-[250px] items-center justify-center rounded-2xl border border-border bg-white p-5 shadow-sm">
                <div className="flex animate-pulse items-center gap-3">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  <p className="text-sm font-medium text-neutral-500">Đang tải dữ liệu tài khoản...</p>
                </div>
              </article>
            ) : (
              <article className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                <h1 className="text-2xl font-bold text-foreground">Thông tin cá nhân</h1>
                {!showForm && profile && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="text-sm font-semibold text-primary hover:underline"
                  >
                    Chỉnh sửa
                  </button>
                )}
              </div>
              
              {showForm ? (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-neutral-700">Họ và tên *</label>
                      <input
                        {...register("full_name")}
                        className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                        placeholder="Nhập họ và tên"
                      />
                      {errors.full_name && <p className="text-xs text-red-500">{errors.full_name.message}</p>}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-neutral-700">Số điện thoại</label>
                      <input
                        {...register("phone", {
                          onChange: (e) => {
                            e.target.value = e.target.value.replace(/[^0-9]/g, "");
                          }
                        })}
                        className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                        placeholder="Nhập số điện thoại"
                      />
                      {errors.phone && <p className="text-xs text-red-500">{errors.phone.message}</p>}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-neutral-700">Giới tính</label>
                      <select
                        {...register("gender")}
                        className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none bg-white"
                      >
                        <option value="">Chưa cập nhật</option>
                        <option value="male">Nam</option>
                        <option value="female">Nữ</option>
                        <option value="other">Khác</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-neutral-700">Địa chỉ</label>
                      <input
                        {...register("address")}
                        className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                        placeholder="Nhập địa chỉ của bạn"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                      {isUpdating ? "Đang lưu..." : "Lưu thay đổi"}
                    </button>
                    {profile && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditing(false);
                          reset();
                        }}
                        className="rounded-lg border border-border bg-white px-5 py-2 text-sm font-medium text-neutral-700 transition-colors hover:bg-accent"
                      >
                        Hủy
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <>
                  {/* Desktop view: Grid */}
                  <div className="hidden md:grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="text-xs text-neutral-500">Họ và tên</p>
                      <p className="font-medium text-foreground">{profile.full_name}</p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Email</p>
                      <p className="font-medium text-foreground">{profile.email}</p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Số điện thoại</p>
                      <p className="font-medium text-foreground">{profile.phone || "Chưa cập nhật"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Giới tính</p>
                      <p className="font-medium text-foreground">
                        {profile.gender === "male" 
                          ? "Nam" 
                          : profile.gender === "female" 
                            ? "Nữ" 
                            : profile.gender === "other"
                              ? "Khác"
                              : "Chưa cập nhật"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Địa chỉ</p>
                      <p className="font-medium text-foreground line-clamp-1">{profile.address || "Chưa cập nhật"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Hạng thành viên</p>
                      <p className="font-medium text-primary">
                        {profile.customer_type === "wholesale" ? "Khách Sỉ" : "Khách Lẻ"}
                      </p>
                    </div>
                  </div>

                  {/* Mobile view: Clean vertical divider list */}
                  <div className="md:hidden divide-y divide-border/60">
                    <div className="py-3 flex justify-between items-center text-sm">
                      <span className="text-neutral-500">Họ và tên</span>
                      <span className="font-semibold text-foreground text-right">{profile.full_name}</span>
                    </div>
                    <div className="py-3 flex justify-between items-center text-sm">
                      <span className="text-neutral-500">Email</span>
                      <span className="font-medium text-foreground text-right">{profile.email}</span>
                    </div>
                    <div className="py-3 flex justify-between items-center text-sm">
                      <span className="text-neutral-500">Số điện thoại</span>
                      <span className="font-medium text-foreground text-right">{profile.phone || "Chưa cập nhật"}</span>
                    </div>
                    <div className="py-3 flex justify-between items-center text-sm">
                      <span className="text-neutral-500">Giới tính</span>
                      <span className="font-medium text-foreground text-right">
                        {profile.gender === "male" 
                          ? "Nam" 
                          : profile.gender === "female" 
                            ? "Nữ" 
                            : profile.gender === "other"
                              ? "Khác"
                              : "Chưa cập nhật"}
                      </span>
                    </div>
                    <div className="py-3 flex justify-between items-start gap-4 text-sm">
                      <span className="text-neutral-500 shrink-0">Địa chỉ</span>
                      <span className="font-medium text-foreground text-right line-clamp-2">{profile.address || "Chưa cập nhật"}</span>
                    </div>
                    <div className="py-3 flex justify-between items-center text-sm">
                      <span className="text-neutral-500">Hạng thành viên</span>
                      <span className="font-bold text-primary text-right">
                        {profile.customer_type === "wholesale" ? "Khách Sỉ" : "Khách Lẻ"}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </article>
            )}
            <article className="rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-foreground">Đơn hàng gần đây</h2>
                <button
                  type="button"
                  suppressHydrationWarning={true}
                  onClick={() => {
                    setActiveTab("orders");
                    setSelectedOrderId(null);
                  }}
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  Xem tất cả
                </button>
              </div>
              {isLoadingOrders ? (
                <div className="flex py-10 items-center justify-center gap-3">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  <p className="text-sm font-medium text-neutral-500">Đang tải thông tin đơn hàng...</p>
                </div>
              ) : orders && orders.length > 0 ? (
                <div className="space-y-3">
                  {orders.slice(0, 5).map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-border px-4 py-3 cursor-pointer hover:bg-neutral-50 transition-colors"
                      onClick={() => {
                        setActiveTab("orders");
                        setSelectedOrderId(order.id);
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-foreground">Đơn hàng #{order.id}</p>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          Tổng cộng: <span className="font-semibold text-primary">{Number(order.total_amount).toLocaleString("vi-VN")}đ</span>
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-2xs font-bold border shrink-0 ${
                        STATUS_COLORS[order.status] || "bg-neutral-50 text-neutral-600 border-neutral-200"
                      }`}>
                        {STATUS_MAP[order.status] || order.status}
                      </span>
                      <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-neutral-500">Chưa có đơn hàng nào.</p>
              )}
            </article>
          </>
        ) : activeTab === "orders" ? (
          selectedOrderId ? (
            <OrderDetailView orderId={selectedOrderId} onBack={() => setSelectedOrderId(null)} />
          ) : (
            <OrderListTab onViewDetail={(id) => setSelectedOrderId(id)} />
          )
        ) : activeTab === "wholesale" ? (
          isLoadingWholesale || isLoadingProfile ? (
            <div className="flex min-h-[250px] items-center justify-center rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="flex animate-pulse items-center gap-3">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                <p className="text-sm font-medium text-neutral-500">Đang tải dữ liệu hồ sơ...</p>
              </div>
            </div>
          ) : !wholesaleStatus || wholesaleStatus.status === "none" || forceShowForm ? (
            <WholesaleUpgradeForm
              userEmail={profile?.email || ""}
              userFullName={profile?.full_name || ""}
              prefillData={wholesaleStatus && wholesaleStatus.status !== "none" ? wholesaleStatus : undefined}
              onSuccess={() => {
                refetchWholesale();
                setForceShowForm(false);
              }}
            />
          ) : (
            <WholesaleDashboardStatus
              statusData={wholesaleStatus}
              onReapply={() => setForceShowForm(true)}
            />
          )
        ) : null}
      </section>
    </div>
  );
}
