"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, Eye, EyeOff, KeyRound, Plus, Search, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import {
  createAdminStaff,
  deleteAdminStaff,
  listAdminPermissions,
  listAdminStaff,
  updateAdminStaff,
  updateAdminStaffStatus,
} from "../api/admin.api";
import type { AdminPermission, AdminStaff } from "../types/admin.types";

const LIMIT = 10;

// Ẩn quyền duyệt khách sỉ đã bỏ khỏi giao diện
const HIDDEN_PERMISSION_CODES = new Set(["wholesale.review"]);

const GROUP_META: Record<string, { label: string; order: number }> = {
  admin: { label: "Truy cập hệ thống", order: 1 },
  dashboard: { label: "Tổng quan", order: 2 },
  orders: { label: "Đơn hàng", order: 3 },
  products: { label: "Sản phẩm & Danh mục", order: 4 },
  customers: { label: "Khách hàng", order: 5 },
  marketing: { label: "Khuyến mãi & Tiếp thị", order: 6 },
  content: { label: "Nội dung & Banner", order: 7 },
  integrations: { label: "Tích hợp (Zalo ZNS)", order: 8 },
  settings: { label: "Cài đặt & Chatbot AI", order: 9 },
  staff: { label: "Nhân viên & Phân quyền", order: 10 },
  security: { label: "Bảo mật (Security Center)", order: 11 },
  other: { label: "Khác", order: 99 },
};

const PERMISSION_META: Record<string, { name: string; description: string }> = {
  "admin.access": { name: "Vào trang quản trị", description: "Cho phép đăng nhập vào bảng điều khiển Admin" },
  "dashboard.view": { name: "Xem tổng quan", description: "Xem thống kê doanh thu, đơn mới, khách mới" },
  "orders.view": { name: "Xem đơn hàng", description: "Xem danh sách và chi tiết đơn hàng" },
  "orders.manage": { name: "Xử lý đơn hàng", description: "Xác nhận, giao hàng, hoàn thành, hủy đơn" },
  "products.view": { name: "Xem sản phẩm", description: "Xem danh sách sản phẩm trong quản trị" },
  "products.manage": { name: "Quản lý sản phẩm", description: "Thêm, sửa, xóa và cập nhật tồn kho" },
  "categories.manage": { name: "Quản lý danh mục", description: "Thêm, sửa, xóa danh mục sản phẩm" },
  "brands.manage": { name: "Quản lý thương hiệu", description: "Thêm, sửa, xóa thương hiệu" },
  "banners.manage": { name: "Quản lý banner", description: "Cập nhật banner và hình quảng cáo trang chủ" },
  "faqs.manage": { name: "Quản lý câu hỏi FAQ", description: "Thêm, sửa câu hỏi gợi ý cho chatbot" },
  "promotions.manage": { name: "Quản lý khuyến mãi", description: "Tạo, sửa mã giảm giá và flash sale" },
  "customers.view": { name: "Xem khách hàng", description: "Xem danh sách, lịch sử mua và điểm tích lũy" },
  "customers.manage": { name: "Quản lý khách hàng", description: "Sửa thông tin, đổi mật khẩu, khóa/mở khóa, xuất file" },
  "customers.delete": { name: "Xóa khách hàng", description: "Xóa vĩnh viễn tài khoản khách hàng" },
  "settings.manage": { name: "Cài đặt website", description: "Cấu hình giao diện, phí ship, thanh toán QR, tích điểm" },
  "chatbot.manage": { name: "Quản lý Chatbot AI", description: "Cấu hình URL, model và API key trợ lý ảo" },
  "integrations.manage": { name: "Quản lý Zalo ZNS", description: "Cấu hình OA, mẫu tin và lịch sử gửi ZNS" },
  "staff.manage": { name: "Quản lý nhân viên", description: "Tạo, sửa, khóa và phân quyền nhân viên" },
  "security.view": { name: "Xem trung tâm bảo mật", description: "Xem nhật ký chặn, cảnh báo và kiểm tra secret" },
  "security.manage": { name: "Cấu hình bảo mật", description: "Điều chỉnh giới hạn truy cập và chính sách bảo mật" },
  "security.audit.resolve": { name: "Xử lý cảnh báo bảo mật", description: "Đánh dấu hoàn tất và ghi chú xử lý sự cố" },
};

const ROLE_PRESETS: Array<{ id: string; label: string; codes: string[] }> = [
  {
    id: "sales",
    label: "Bán hàng & Đơn",
    codes: ["admin.access", "dashboard.view", "orders.view", "orders.manage", "products.view", "customers.view"],
  },
  {
    id: "catalog",
    label: "Sản phẩm & KM",
    codes: [
      "admin.access",
      "dashboard.view",
      "products.view",
      "products.manage",
      "categories.manage",
      "brands.manage",
      "banners.manage",
      "promotions.manage",
    ],
  },
  {
    id: "support",
    label: "CSKH & Chatbot",
    codes: ["admin.access", "orders.view", "customers.view", "customers.manage", "faqs.manage", "chatbot.manage"],
  },
];

const getInitials = (name: string) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const getPermissionLabel = (code: string, fallback?: string) =>
  PERMISSION_META[code]?.name || fallback || code;

type StaffFormState = {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  address: string;
  is_active: boolean;
  permissions: string[];
};

const emptyForm: StaffFormState = {
  full_name: "",
  email: "",
  phone: "",
  password: "",
  address: "",
  is_active: true,
  permissions: ["admin.access"],
};

export default function StaffManagementPanel() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<AdminStaff | null>(null);
  const [form, setForm] = useState<StaffFormState>(emptyForm);
  const [showPassword, setShowPassword] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [pwdTarget, setPwdTarget] = useState<AdminStaff | null>(null);
  const [accountForm, setAccountForm] = useState({ full_name: "", phone: "", email: "" });
  const [newPassword, setNewPassword] = useState("");
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminStaff | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [toastMsg, setToastMsg] = useState("");

  const staffQuery = useQuery({
    queryKey: ["admin-staff", page, search],
    queryFn: () => listAdminStaff({ page, limit: LIMIT, search }),
  });

  const permissionsQuery = useQuery({
    queryKey: ["admin-permissions"],
    queryFn: listAdminPermissions,
  });

  const visiblePermissions = useMemo(
    () => (permissionsQuery.data || []).filter((item) => !HIDDEN_PERMISSION_CODES.has(item.code)),
    [permissionsQuery.data]
  );

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, AdminPermission[]>();
    for (const item of visiblePermissions) {
      const key = item.group || "other";
      const current = groups.get(key) || [];
      current.push(item);
      groups.set(key, current);
    }
    return Array.from(groups.entries()).sort(
      (a, b) => (GROUP_META[a[0]]?.order ?? 99) - (GROUP_META[b[0]]?.order ?? 99)
    );
  }, [visiblePermissions]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const cleaned = form.permissions.filter((c) => !HIDDEN_PERMISSION_CODES.has(c));
      // Tự động cấp quyền vào trang quản trị nếu nhân viên có ít nhất 1 quyền quản lý
      if (cleaned.length > 0 && !cleaned.includes("admin.access")) {
        cleaned.unshift("admin.access");
      }
      const payload = {
        ...form,
        permissions: cleaned,
      };
      if (editingStaff) {
        return updateAdminStaff(editingStaff.id, payload);
      }
      return createAdminStaff(payload);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-staff"] });
      closeModal();
    },
    onError: (err: unknown) => {
      setSaveError(err instanceof Error ? err.message : "Không thể lưu thông tin nhân viên.");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      updateAdminStaffStatus(id, is_active),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-staff"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAdminStaff(id),
    onSuccess: async () => {
      const name = deleteTarget?.full_name || "tài khoản";
      setDeleteTarget(null);
      setDeleteError("");
      await qc.invalidateQueries({ queryKey: ["admin-staff"] });
      setToastMsg(`Đã xóa tài khoản ${name}.`);
      setTimeout(() => setToastMsg(""), 4000);
    },
    onError: (err: any) => {
      setDeleteError(err?.response?.data?.message || err?.message || "Không thể xóa tài khoản.");
    },
  });

  const resetPwdMutation = useMutation({
    mutationFn: () => {
      if (!pwdTarget) throw new Error("Chưa chọn tài khoản");
      const payload: { full_name: string; phone: string; email: string; password?: string } = {
        full_name: accountForm.full_name.trim(),
        phone: accountForm.phone.trim(),
        email: accountForm.email.trim(),
      };
      if (newPassword.trim()) payload.password = newPassword.trim();
      return updateAdminStaff(pwdTarget.id, payload);
    },
    onSuccess: async () => {
      const name = accountForm.full_name.trim() || pwdTarget?.full_name || "tài khoản";
      setPwdTarget(null);
      setNewPassword("");
      setPwdError("");
      await qc.invalidateQueries({ queryKey: ["admin-staff"] });
      setToastMsg(`Đã cập nhật thông tin đăng nhập cho ${name}.`);
      setTimeout(() => setToastMsg(""), 4000);
    },
    onError: (err: unknown) => {
      setPwdError(err instanceof Error ? err.message : "Không thể cập nhật tài khoản.");
    },
  });

  const openCreateModal = () => {
    setEditingStaff(null);
    setForm(emptyForm);
    setShowPassword(false);
    setSaveError("");
    setIsModalOpen(true);
  };

  const openEditModal = (staff: AdminStaff) => {
    setEditingStaff(staff);
    setForm({
      full_name: staff.full_name,
      email: staff.email,
      phone: staff.phone || "",
      password: "",
      address: "",
      is_active: staff.is_active,
      permissions: (staff.permissions || []).filter((c) => !HIDDEN_PERMISSION_CODES.has(c)),
    });
    setShowPassword(false);
    setSaveError("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setEditingStaff(null);
    setForm(emptyForm);
    setSaveError("");
    setIsModalOpen(false);
  };

  const togglePermission = (code: string) => {
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(code)
        ? current.permissions.filter((item) => item !== code)
        : [...current.permissions, code],
    }));
  };

  const toggleGroupPermissions = (groupCodes: string[]) => {
    setForm((current) => {
      const allSelected = groupCodes.every((c) => current.permissions.includes(c));
      if (allSelected) {
        return {
          ...current,
          permissions: current.permissions.filter((c) => !groupCodes.includes(c)),
        };
      }
      const next = new Set([...current.permissions, ...groupCodes]);
      return { ...current, permissions: Array.from(next) };
    });
  };

  const applyPreset = (codes: string[]) => {
    const allowed = new Set(visiblePermissions.map((p) => p.code));
    setForm((current) => ({
      ...current,
      permissions: codes.filter((c) => allowed.has(c)),
    }));
  };

  const rows = staffQuery.data?.items || [];
  const pagination = staffQuery.data?.pagination;
  const allVisibleCodes = visiblePermissions.map((p) => p.code);

  return (
    <section className="space-y-5 rounded-2xl border border-[#dbe7e4] bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e2f2a]">Quản lý nhân viên &amp; Phân quyền</h2>
          <p className="text-sm text-[#4b635c]">Tạo tài khoản nhân viên, khóa/mở khóa và cấp quyền chi tiết theo từng mục.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 md:w-72 md:flex-none">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              value={search}
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
              placeholder="Tìm tên, email, SĐT..."
              className="w-full rounded-xl border border-[#dbe7e4] bg-[#f8fbfa] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1f6a52] focus:bg-white"
            />
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#18523f]"
          >
            <Plus size={16} />
            Thêm nhân viên
          </button>
        </div>
      </div>

      {toastMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{toastMsg}</span>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[#edf2f7]">
        <table className="w-full min-w-[780px] text-sm">
          <thead>
            <tr className="border-b bg-[#f8fafc] text-left text-xs font-bold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">Nhân viên</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Quyền được cấp</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((staff) => {
              const displayPerms = (staff.permissions || []).filter((c) => !HIDDEN_PERMISSION_CODES.has(c));
              return (
                <tr key={staff.id} className="border-b border-slate-100 last:border-0 hover:bg-[#f8fbfa]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e6f2ee] text-xs font-bold text-[#1f6a52]">
                        {getInitials(staff.full_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{staff.full_name}</p>
                        <p className="truncate text-xs text-slate-500">{staff.email}</p>
                        <p className="text-xs text-slate-400">{staff.phone || "Chưa có SĐT"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        staff.is_super_admin
                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {staff.is_super_admin ? <ShieldCheck size={12} /> : null}
                      {staff.is_super_admin ? "Chủ cửa hàng" : staff.role === "STAFF" ? "Nhân viên" : staff.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {staff.is_super_admin ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        Toàn quyền hệ thống
                      </span>
                    ) : displayPerms.length === 0 ? (
                      <span className="text-xs text-slate-400">Chưa cấp quyền</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {displayPerms.slice(0, 3).map((code) => (
                          <span
                            key={code}
                            className="rounded-full border border-emerald-200/70 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                          >
                            {getPermissionLabel(code)}
                          </span>
                        ))}
                        {displayPerms.length > 3 ? (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            +{displayPerms.length - 3} quyền khác
                          </span>
                        ) : null}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                        staff.is_active ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {staff.is_active ? "Hoạt động" : "Đã khóa"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPwdTarget(staff);
                          setAccountForm({
                            full_name: staff.full_name || "",
                            phone: staff.phone || "",
                            email: staff.email || "",
                          });
                          setNewPassword("");
                          setShowNewPwd(false);
                          setPwdError("");
                        }}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <KeyRound size={13} />
                        Sửa TK
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(staff)}
                        className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Phân quyền
                      </button>
                      {!staff.is_super_admin ? (
                        <button
                          type="button"
                          onClick={() => statusMutation.mutate({ id: staff.id, is_active: !staff.is_active })}
                          className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                            staff.is_active ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
                          }`}
                        >
                          {staff.is_active ? "Khóa" : "Mở khóa"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(staff);
                          setDeleteError("");
                        }}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 size={13} />
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!rows.length ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-400">
                  Chưa có nhân viên nào phù hợp bộ lọc.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>
          Tổng <strong className="text-slate-800">{pagination?.total ?? rows.length}</strong> tài khoản • Trang {pagination?.page || 1} / {pagination?.totalPages || 1}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!pagination || pagination.page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            Trước
          </button>
          <button
            type="button"
            disabled={!pagination || pagination.page >= pagination.totalPages}
            onClick={() => setPage((value) => value + 1)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      </div>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Header cố định */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-[#1e2f2a]">
                  {editingStaff ? `Cập nhật nhân viên: ${editingStaff.full_name}` : "Thêm nhân viên mới"}
                </h3>
                <p className="text-xs text-[#4b635c]">Điền thông tin tài khoản và tích chọn các quyền được phép sử dụng.</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Đóng"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>

            {/* Nội dung cuộn */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Thông tin cơ bản */}
              <div className="grid gap-3.5 md:grid-cols-2">
                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>Họ và tên <span className="text-rose-500">*</span></span>
                  <input
                    value={form.full_name}
                    onChange={(event) => setForm((current) => ({ ...current, full_name: event.target.value }))}
                    placeholder="VD: Nguyễn Văn A"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-[#1f6a52]"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>Email đăng nhập <span className="text-rose-500">*</span></span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                    placeholder="nhanvien@shopthubui.vn"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-[#1f6a52]"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>Số điện thoại <span className="text-rose-500">*</span></span>
                  <input
                    value={form.phone}
                    onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                    placeholder="090xxxxxxx"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-[#1f6a52]"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>
                    {editingStaff ? "Mật khẩu mới" : "Mật khẩu đăng nhập"}{" "}
                    {!editingStaff ? <span className="text-rose-500">*</span> : null}
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                      placeholder={editingStaff ? "Để trống nếu giữ nguyên" : "Nhập mật khẩu (tối thiểu 6 ký tự)"}
                      className="w-full rounded-xl border border-slate-200 py-2 pl-3 pr-9 text-sm font-normal text-slate-900 outline-none focus:border-[#1f6a52]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </label>

                <label className="space-y-1 text-xs font-semibold text-slate-600 md:col-span-2">
                  <span>Địa chỉ</span>
                  <input
                    value={form.address}
                    onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                    placeholder="Không bắt buộc"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-[#1f6a52]"
                  />
                </label>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#dbe7e4] bg-[#f8fbfa] px-4 py-3">
                <div>
                  <span className="block text-sm font-semibold text-[#1e2f2a]">Kích hoạt tài khoản ngay</span>
                  <span className="block text-xs text-[#4b635c]">Nhân viên có thể đăng nhập ngay sau khi bấm lưu.</span>
                </div>
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))}
                  className="h-4 w-4 accent-[#1f6a52]"
                />
              </label>

              {/* Gán nhanh vai trò */}
              <div className="space-y-2 rounded-xl border border-dashed border-[#cfe2dc] bg-[#f8fbfa] p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#1f6a52]">
                  <Sparkles size={14} />
                  Chọn nhanh bộ quyền mẫu
                </p>
                <div className="flex flex-wrap gap-2">
                  {ROLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.codes)}
                      className="rounded-lg border border-[#cfe2dc] bg-white px-3 py-1.5 text-xs font-semibold text-[#1e2f2a] transition hover:border-[#1f6a52] hover:bg-emerald-50"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => applyPreset(allVisibleCodes)}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    Chọn tất cả
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((current) => ({ ...current, permissions: [] }))}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Bỏ chọn hết
                  </button>
                </div>
              </div>

              {/* Nhóm quyền */}
              <div className="space-y-3">
                {groupedPermissions.map(([group, permissions]) => {
                  const groupCodes = permissions.map((p) => p.code);
                  const selectedCount = groupCodes.filter((c) => form.permissions.includes(c)).length;
                  const allChecked = groupCodes.length > 0 && selectedCount === groupCodes.length;
                  const groupTitle = GROUP_META[group]?.label || group;

                  return (
                    <div key={group} className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-[#1e2f2a]">{groupTitle}</h4>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              selectedCount > 0 ? "bg-emerald-50 text-[#1f6a52]" : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {selectedCount}/{groupCodes.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleGroupPermissions(groupCodes)}
                          className="text-xs font-semibold text-[#1f6a52] hover:underline"
                        >
                          {allChecked ? "Bỏ chọn nhóm" : "Chọn cả nhóm"}
                        </button>
                      </div>

                      <div className="grid gap-2.5 md:grid-cols-2">
                        {permissions.map((permission) => {
                          const checked = form.permissions.includes(permission.code);
                          const meta = PERMISSION_META[permission.code];
                          return (
                            <label
                              key={permission.code}
                              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                                checked
                                  ? "border-[#1f6a52] bg-emerald-50/50"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePermission(permission.code)}
                                className="mt-0.5 h-4 w-4 shrink-0 accent-[#1f6a52]"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                                  {meta?.name || permission.name}
                                  {checked ? <Check size={13} className="text-[#1f6a52]" /> : null}
                                </span>
                                <span className="mt-0.5 block text-xs text-slate-500">
                                  {meta?.description || permission.description || ""}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {saveError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {saveError}
                </div>
              ) : null}
            </div>

            {/* Footer cố định */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-3.5">
              <span className="text-xs font-medium text-slate-600">
                Đã chọn <strong className="text-[#1f6a52]">{form.permissions.length}</strong> / {allVisibleCodes.length} quyền
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaveError("");
                    saveMutation.mutate();
                  }}
                  disabled={
                    saveMutation.isPending ||
                    !form.full_name.trim() ||
                    !form.email.trim() ||
                    !form.phone.trim() ||
                    (!editingStaff && !form.password.trim())
                  }
                  className="rounded-xl bg-[#1f6a52] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#18523f] disabled:opacity-50"
                >
                  {saveMutation.isPending ? "Đang lưu..." : editingStaff ? "Lưu thay đổi" : "Tạo nhân viên"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {pwdTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#1e2f2a]">Cập nhật thông tin đăng nhập</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Sửa tên, số điện thoại (nhận OTP Zalo), email hoặc mật khẩu cho <strong>{pwdTarget.full_name}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPwdTarget(null)}
                aria-label="Đóng"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X size={14} />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <label className="block space-y-1 text-xs font-semibold text-slate-600">
                <span>Họ và tên <span className="text-rose-500">*</span></span>
                <input
                  type="text"
                  value={accountForm.full_name}
                  onChange={(e) => {
                    setAccountForm((prev) => ({ ...prev, full_name: e.target.value }));
                    setPwdError("");
                  }}
                  placeholder="Nhập họ tên..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-[#1f6a52]"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-slate-600">
                <span>Số điện thoại đăng nhập / Zalo OTP <span className="text-rose-500">*</span></span>
                <input
                  type="tel"
                  value={accountForm.phone}
                  onChange={(e) => {
                    setAccountForm((prev) => ({ ...prev, phone: e.target.value.replace(/\s+/g, "") }));
                    setPwdError("");
                  }}
                  placeholder="09xxxxxxxx"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-[#1f6a52]"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-slate-600">
                <span>Email <span className="text-rose-500">*</span></span>
                <input
                  type="email"
                  value={accountForm.email}
                  onChange={(e) => {
                    setAccountForm((prev) => ({ ...prev, email: e.target.value }));
                    setPwdError("");
                  }}
                  placeholder="email@domain.com"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-[#1f6a52]"
                />
              </label>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-600">
                  Mật khẩu mới <span className="font-normal text-slate-400">(để trống nếu giữ nguyên)</span>
                </label>
                <div className="relative">
                  <input
                    type={showNewPwd ? "text" : "password"}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setPwdError("");
                    }}
                    placeholder="Tối thiểu 6 ký tự nếu đổi mật khẩu..."
                    className="w-full rounded-xl border border-slate-200 py-2 pl-3 pr-9 text-sm outline-none focus:border-[#1f6a52]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd((v) => !v)}
                    aria-label={showNewPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showNewPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {pwdError ? <p className="text-xs font-semibold text-rose-600">{pwdError}</p> : null}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPwdTarget(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={resetPwdMutation.isPending}
                onClick={() => {
                  if (!accountForm.full_name.trim() || !accountForm.phone.trim() || !accountForm.email.trim()) {
                    setPwdError("Vui lòng nhập đủ họ tên, số điện thoại và email.");
                    return;
                  }
                  if (newPassword.trim() && newPassword.trim().length < 6) {
                    setPwdError("Mật khẩu mới phải có tối thiểu 6 ký tự.");
                    return;
                  }
                  setPwdError("");
                  resetPwdMutation.mutate();
                }}
                className="rounded-xl bg-[#1f6a52] px-4 py-2 text-xs font-bold text-white hover:bg-[#18523f] disabled:opacity-50"
              >
                {resetPwdMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">Xác nhận xóa tài khoản</h3>
            <p className="mt-2 text-sm text-slate-600">
              Bạn có chắc chắn muốn xóa tài khoản{" "}
              <strong className="text-slate-900">{deleteTarget.full_name}</strong>{" "}
              ({deleteTarget.phone || deleteTarget.email || `#${deleteTarget.id}`}) không?
            </p>
            {deleteError ? (
              <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {deleteError}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError("");
                }}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
