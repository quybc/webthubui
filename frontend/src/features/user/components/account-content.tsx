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
import ProductCard from "@/components/shared/product-card";
import {
  User,
  Package,
  MapPin,
  Heart,
  Award,
  Settings,
  LogOut,
  ChevronRight,
  Plus,
  Trash2,
  Edit,
  X,
  Check,
} from "lucide-react";

import { useQuery } from "@tanstack/react-query";
import { getWholesaleStatus } from "@/features/wholesale/api/wholesale.api";
import WholesaleUpgradeForm from "@/features/wholesale/components/wholesale-upgrade-form";
import WholesaleDashboardStatus from "@/features/wholesale/components/wholesale-dashboard-status";
import {
  useAddresses,
  useCreateAddress,
  useUpdateAddress,
  useDeleteAddress,
  useSetDefaultAddress,
} from "../hooks/use-addresses";
import { useWishlist } from "../hooks/use-wishlist";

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

/**
 * Component quản lý Sổ địa chỉ
 */
function AddressBookTab() {
  const { data: addresses, isLoading } = useAddresses();
  const createMutation = useCreateAddress();
  const updateMutation = useUpdateAddress();
  const deleteMutation = useDeleteAddress();
  const setDefaultMutation = useSetDefaultAddress();

  const [isOpen, setIsOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<any | null>(null);

  // Form local states
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [ward, setWard] = useState("");
  const [detailedAddress, setDetailedAddress] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const openAddModal = () => {
    setEditingAddress(null);
    setFullName("");
    setPhone("");
    setProvince("");
    setDistrict("");
    setWard("");
    setDetailedAddress("");
    setIsDefault(false);
    setIsOpen(true);
  };

  const openEditModal = (addr: any) => {
    setEditingAddress(addr);
    setFullName(addr.full_name);
    setPhone(addr.phone);
    setProvince(addr.province);
    setDistrict(addr.district);
    setWard(addr.ward);
    setDetailedAddress(addr.detailed_address);
    setIsDefault(addr.is_default);
    setIsOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !phone || !province || !district || !ward || !detailedAddress) {
      alert("Vui lòng nhập đầy đủ thông tin bắt buộc!");
      return;
    }

    const payload = {
      full_name: fullName,
      phone,
      province,
      district,
      ward,
      detailed_address: detailedAddress,
      is_default: isDefault,
    };

    if (editingAddress) {
      updateMutation.mutate(
        { id: editingAddress.id, data: payload },
        {
          onSuccess: () => {
            setIsOpen(false);
            setEditingAddress(null);
          },
          onError: (err: any) => {
            alert(err.message || "Lỗi khi cập nhật địa chỉ");
          },
        }
      );
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          setIsOpen(false);
        },
        onError: (err: any) => {
          alert(err.message || "Lỗi khi thêm địa chỉ");
        },
      });
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Bạn có chắc chắn muốn xóa địa chỉ này?")) {
      deleteMutation.mutate(id, {
        onError: (err: any) => {
          alert(err.message || "Không thể xóa địa chỉ");
        },
      });
    }
  };

  const handleSetDefault = (id: number) => {
    setDefaultMutation.mutate(id, {
      onError: (err: any) => {
        alert(err.message || "Không thể đặt mặc định");
      },
    });
  };

  return (
    <article className="rounded-2xl border border-border bg-white p-5 shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Sổ địa chỉ</h1>
          <p className="text-xs text-neutral-500 mt-1">Quản lý các địa chỉ nhận hàng của bạn</p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 transition-all cursor-pointer"
        >
          <Plus size={14} />
          <span>Thêm địa chỉ mới</span>
        </button>
      </div>

      {isLoading ? (
        <div className="flex py-10 items-center justify-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm font-medium text-neutral-500">Đang tải sổ địa chỉ...</p>
        </div>
      ) : addresses && addresses.length > 0 ? (
        <div className="space-y-4">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className={`relative rounded-xl border p-4.5 transition hover:shadow-xs ${
                addr.is_default ? "border-primary bg-primary/2.5" : "border-border bg-white"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-foreground truncate">{addr.full_name}</p>
                    <span className="h-3 w-px bg-neutral-300" />
                    <p className="text-sm font-semibold text-neutral-600 shrink-0">{addr.phone}</p>
                    {addr.is_default && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-3xs font-bold text-primary">
                        <Check size={10} /> Mặc định
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-neutral-600 leading-normal">
                    {addr.detailed_address}, {addr.ward}, {addr.district}, {addr.province}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 self-center sm:self-start">
                  {!addr.is_default && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id)}
                      className="text-xs font-bold text-primary hover:underline cursor-pointer"
                    >
                      Đặt mặc định
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(addr)}
                    className="p-1.5 rounded-lg border border-border text-neutral-600 hover:text-primary hover:bg-neutral-50 transition"
                    title="Chỉnh sửa"
                  >
                    <Edit size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    className="p-1.5 rounded-lg border border-border text-neutral-400 hover:text-red-500 hover:bg-red-50 transition"
                    title="Xóa"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 border border-dashed border-border rounded-xl bg-neutral-50">
          <MapPin className="mx-auto h-10 w-10 text-neutral-300 mb-2" />
          <p className="text-sm text-neutral-500">Bạn chưa thiết lập địa chỉ nhận hàng nào.</p>
        </div>
      )}

      {/* Modal Add/Edit */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-lg font-bold text-foreground">
                {editingAddress ? "Chỉnh sửa địa chỉ" : "Thêm địa chỉ mới"}
              </h3>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700">Họ và tên người nhận *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nhập họ và tên"
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700">Số điện thoại *</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ""))}
                    placeholder="Nhập số điện thoại"
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700">Tỉnh / Thành phố *</label>
                  <input
                    type="text"
                    required
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="Tỉnh/Thành"
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700">Quận / Huyện *</label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Quận/Huyện"
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700">Phường / Xã *</label>
                  <input
                    type="text"
                    required
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                    placeholder="Phường/Xã"
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">Địa chỉ chi tiết *</label>
                <input
                  type="text"
                  required
                  value={detailedAddress}
                  onChange={(e) => setDetailedAddress(e.target.value)}
                  placeholder="Số nhà, tên đường..."
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isDefault"
                  checked={isDefault}
                  disabled={editingAddress?.is_default}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                />
                <label htmlFor="isDefault" className="text-sm font-semibold text-neutral-700 select-none cursor-pointer">
                  Đặt làm địa chỉ mặc định
                </label>
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-border">
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary/95 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {createMutation.isPending || updateMutation.isPending ? "Đang lưu..." : "Lưu địa chỉ"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg border border-border bg-white px-5 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 transition-all cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}

/**
 * Component quản lý Sản phẩm yêu thích
 */
function WishlistTab() {
  const { data: wishlist, isLoading } = useWishlist();

  if (isLoading) {
    return (
      <article className="rounded-2xl border border-border bg-white p-5 shadow-sm">
        <div className="flex py-10 items-center justify-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm font-medium text-neutral-500">Đang tải danh sách yêu thích...</p>
        </div>
      </article>
    );
  }

  if (!wishlist || wishlist.length === 0) {
    return (
      <article className="rounded-2xl border border-border bg-white p-5 shadow-sm">
        <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-xl border border-dashed border-border bg-[#fafafa]">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500 mb-4 shadow-inner">
            <Heart size={26} className="fill-red-500" />
          </div>
          <h3 className="text-lg font-bold text-foreground mb-1">Danh sách yêu thích trống</h3>
          <p className="text-sm text-neutral-500 max-w-sm mb-6">
            Hãy duyệt qua các sản phẩm của cửa hàng và nhấn nút trái tim để lưu lại sản phẩm bạn yêu thích nhé!
          </p>
          <Link
            href="/products"
            className="rounded-lg bg-primary px-6 py-2 text-sm font-bold text-white shadow-xs hover:bg-primary/95 transition-all cursor-pointer"
          >
            Khám phá sản phẩm
          </Link>
        </div>
      </article>
    );
  }

  return (
    <article className="rounded-2xl border border-border bg-white p-5 shadow-sm space-y-6">
      <div className="border-b border-border/60 pb-3">
        <h1 className="text-2xl font-bold text-foreground">Sản phẩm yêu thích</h1>
        <p className="text-xs text-neutral-500 mt-1">Danh sách sản phẩm bạn đã lưu ({wishlist.length})</p>
      </div>

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 xl:grid-cols-4">
        {wishlist.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </article>
  );
}

export default function AccountContent() {
  const router = useRouter();
  const { data: profile, isLoading: isLoadingProfile } = useProfile();
  const { mutate: updateProfile, isPending: isUpdating } = useUpdateProfile();
  const { data: orders, isLoading: isLoadingOrders } = useOrders();
  const queryClient = useQueryClient();
  const { logout } = useAuthStore();

  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "orders" | "wholesale" | "addresses" | "favorites">("profile");
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [forceShowForm, setForceShowForm] = useState(false);

  const { data: wholesaleStatus, isLoading: isLoadingWholesale, refetch: refetchWholesale } = useQuery({
    queryKey: ["wholesale-status", profile?.email],
    queryFn: () => getWholesaleStatus(profile?.email || ""),
    enabled: !!profile?.email,
    retry: false,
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
      },
    });
  };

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
    } else if (item === "Sổ địa chỉ") {
      setActiveTab("addresses");
    } else if (item === "Sản phẩm yêu thích") {
      setActiveTab("favorites");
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
          ...(profile?.customer_type === "wholesale" || profile?.role === "WHOLESALE_CUSTOMER"
            ? ["Hồ sơ Khách sỉ"]
            : ["Đăng ký Khách sỉ"]),
          ...(profile?.role?.toLowerCase() === "admin" ? ["Quản lý web"] : []),
          "Đăng xuất",
        ].map((item) => {
          const isActive =
            (item === "Thông tin cá nhân" && activeTab === "profile") ||
            (item === "Đơn hàng" && activeTab === "orders") ||
            (item === "Sổ địa chỉ" && activeTab === "addresses") ||
            (item === "Sản phẩm yêu thích" && activeTab === "favorites") ||
            ((item === "Đăng ký Khách sỉ" || item === "Hồ sơ Khách sỉ") && activeTab === "wholesale");
          const Icon = MENU_ICONS[item] || User;
          return (
            <button
              key={item}
              type="button"
              onClick={() => handleSidebarClick(item)}
              className={`flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-left text-sm transition-colors cursor-pointer ${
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
        })}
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
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-2xs font-bold border ${
                        profile.customer_type === "wholesale" || profile.role === "WHOLESALE_CUSTOMER"
                          ? "bg-primary/20 text-primary border-primary/20"
                          : "bg-neutral-100 text-neutral-600 border-neutral-200"
                      }`}
                    >
                      {profile.customer_type === "wholesale" || profile.role === "WHOLESALE_CUSTOMER"
                        ? "Khách Sỉ"
                        : "Khách Lẻ"}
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
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-white text-neutral-500 shadow-sm transition-colors hover:bg-neutral-50 hover:text-red-500 cursor-pointer"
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
                { label: "Địa chỉ", tab: "addresses", icon: MapPin },
                { label: "Yêu thích", tab: "favorites", icon: Heart },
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
                    className={`flex items-center gap-1.5 shrink-0 rounded-full px-4 py-2 text-xs font-semibold border transition-all cursor-pointer ${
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
                      className="text-sm font-semibold text-primary hover:underline cursor-pointer"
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
                            },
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
                        className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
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
                          className="rounded-lg border border-border bg-white px-5 py-2 text-sm font-medium text-neutral-700 transition-colors hover:bg-accent cursor-pointer"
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
                        <p className="font-medium text-foreground line-clamp-1">
                          {profile.address || "Chưa cập nhật"}
                        </p>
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
                        <span className="font-medium text-foreground text-right">
                          {profile.phone || "Chưa cập nhật"}
                        </span>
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
                        <span className="font-medium text-foreground text-right line-clamp-2">
                          {profile.address || "Chưa cập nhật"}
                        </span>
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
                  className="text-sm font-semibold text-primary hover:underline cursor-pointer"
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
                          Tổng cộng:{" "}
                          <span className="font-semibold text-primary">
                            {Number(order.total_amount).toLocaleString("vi-VN")}đ
                          </span>
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-2xs font-bold border shrink-0 ${
                          STATUS_COLORS[order.status] || "bg-neutral-50 text-neutral-600 border-neutral-200"
                        }`}
                      >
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
        ) : activeTab === "addresses" ? (
          <AddressBookTab />
        ) : activeTab === "favorites" ? (
          <WishlistTab />
        ) : null}
      </section>
    </div>
  );
}
