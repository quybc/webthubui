"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAdminStaff,
  listAdminPermissions,
  listAdminStaff,
  updateAdminStaff,
  updateAdminStaffStatus,
} from "../api/admin.api";
import type { AdminPermission, AdminStaff } from "../types/admin.types";

const LIMIT = 10;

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
  permissions: [],
};

export default function StaffManagementPanel() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<AdminStaff | null>(null);
  const [form, setForm] = useState<StaffFormState>(emptyForm);

  const staffQuery = useQuery({
    queryKey: ["admin-staff", page, search],
    queryFn: () => listAdminStaff({ page, limit: LIMIT, search }),
  });

  const permissionsQuery = useQuery({
    queryKey: ["admin-permissions"],
    queryFn: listAdminPermissions,
  });

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, AdminPermission[]>();
    for (const item of permissionsQuery.data || []) {
      const key = item.group || "other";
      const current = groups.get(key) || [];
      current.push(item);
      groups.set(key, current);
    }
    return Array.from(groups.entries());
  }, [permissionsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        permissions: form.permissions,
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
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      updateAdminStaffStatus(id, is_active),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-staff"] });
    },
  });

  const openCreateModal = () => {
    setEditingStaff(null);
    setForm(emptyForm);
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
      permissions: staff.permissions || [],
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setEditingStaff(null);
    setForm(emptyForm);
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

  const rows = staffQuery.data?.items || [];
  const pagination = staffQuery.data?.pagination;

  return (
    <section className="space-y-5 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý Staff</h2>
          <p className="text-sm text-slate-500">Tạo tài khoản staff, khóa/mở khóa và gán quyền chi tiết.</p>
        </div>
        <div className="flex gap-2">
          <input
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            placeholder="Tìm staff theo tên, email, số điện thoại..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d] md:w-80"
          />
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-xl bg-[#12372d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d2a22]"
          >
            Thêm staff
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-[840px] text-sm">
          <thead>
            <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">Staff</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Quyền</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((staff) => (
              <tr key={staff.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{staff.full_name}</p>
                  <p className="text-xs text-slate-500">{staff.email}</p>
                  <p className="text-xs text-slate-400">{staff.phone || "Chưa có số điện thoại"}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                    {staff.is_super_admin ? "Super Admin" : staff.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {staff.permissions.slice(0, 4).map((code) => (
                      <span key={code} className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                        {code}
                      </span>
                    ))}
                    {staff.permissions.length > 4 ? (
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                        +{staff.permissions.length - 4} quyền
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${
                      staff.is_active ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {staff.is_active ? "Hoạt động" : "Đã khóa"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(staff)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Sửa
                    </button>
                    {!staff.is_super_admin ? (
                      <button
                        type="button"
                        onClick={() => statusMutation.mutate({ id: staff.id, is_active: !staff.is_active })}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                          staff.is_active ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
                        }`}
                      >
                        {staff.is_active ? "Khóa" : "Mở khóa"}
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-400">
                  Chưa có staff nào phù hợp bộ lọc.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">
          Trang {pagination?.page || 1} / {pagination?.totalPages || 1}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!pagination || pagination.page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 disabled:opacity-40"
          >
            Trước
          </button>
          <button
            type="button"
            disabled={!pagination || pagination.page >= pagination.totalPages}
            onClick={() => setPage((value) => value + 1)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      </div>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {editingStaff ? "Cập nhật staff" : "Tạo staff mới"}
                </h3>
                <p className="text-sm text-slate-500">Gán quyền trực tiếp cho từng nhân viên.</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-500"
              >
                Đóng
              </button>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <input
                value={form.full_name}
                onChange={(event) => setForm((current) => ({ ...current, full_name: event.target.value }))}
                placeholder="Họ và tên"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d]"
              />
              <input
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="Email"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d]"
              />
              <input
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                placeholder="Số điện thoại"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d]"
              />
              <input
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                placeholder={editingStaff ? "Mật khẩu mới (để trống nếu giữ nguyên)" : "Mật khẩu đăng nhập"}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d]"
              />
              <input
                value={form.address}
                onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                placeholder="Địa chỉ"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#12372d] md:col-span-2"
              />
            </div>

            <div className="mt-5 flex items-center gap-2">
              <input
                id="staff-active"
                type="checkbox"
                checked={form.is_active}
                onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))}
              />
              <label htmlFor="staff-active" className="text-sm text-slate-700">
                Cho phép staff hoạt động ngay sau khi lưu
              </label>
            </div>

            <div className="mt-6 space-y-4">
              {groupedPermissions.map(([group, permissions]) => (
                <div key={group} className="rounded-xl border border-slate-100 p-4">
                  <h4 className="text-sm font-bold uppercase tracking-wide text-slate-700">{group}</h4>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {permissions.map((permission) => (
                      <label key={permission.code} className="flex gap-3 rounded-lg border border-slate-100 p-3">
                        <input
                          type="checkbox"
                          checked={form.permissions.includes(permission.code)}
                          onChange={() => togglePermission(permission.code)}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-800">{permission.name}</span>
                          <span className="block text-xs text-slate-500">{permission.description || permission.code}</span>
                          <span className="block text-[11px] text-slate-400">{permission.code}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={
                  saveMutation.isPending ||
                  !form.full_name.trim() ||
                  !form.email.trim() ||
                  !form.phone.trim() ||
                  (!editingStaff && !form.password.trim())
                }
                className="rounded-xl bg-[#12372d] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saveMutation.isPending ? "Đang lưu..." : "Lưu staff"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
