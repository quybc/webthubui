"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit2, Trash2, Image as ImageIcon } from "lucide-react";
import { listAdminBrands, createAdminBrand, updateAdminBrand, deleteAdminBrand } from "../api/admin.api";
import type { AdminBrand } from "../types/admin.types";
import Image from "next/image";

/**
 * Brand Management Tab - Quản lý Thương Hiệu cho Admin
 */
export default function BrandManagement() {
  const qc = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<AdminBrand | null>(null);
  
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

  const { data: brands = [], isLoading } = useQuery({
    queryKey: ["admin-brands"],
    queryFn: () => listAdminBrands(),
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append("name", name);
      fd.append("description", description);
      fd.append("is_active", isActive ? "1" : "0");
      if (selectedFile) {
        fd.append("logo", selectedFile);
      }

      if (editingBrand) {
        return updateAdminBrand(editingBrand.id, fd);
      }
      return createAdminBrand(fd);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-brands"] });
      closeModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminBrand,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-brands"] }),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const openModal = (brand: AdminBrand | null = null) => {
    setEditingBrand(brand);
    setName(brand ? brand.name : "");
    setDescription(brand ? brand.description || "" : "");
    setIsActive(brand ? brand.is_active : true);
    setSelectedFile(null);
    setPreviewUrl(brand && brand.logo ? `${apiBaseUrl}${brand.logo}` : "");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setEditingBrand(null);
    setName("");
    setDescription("");
    setIsActive(true);
    setSelectedFile(null);
    setPreviewUrl("");
    setIsModalOpen(false);
  };

  return (
    <article className="space-y-4 rounded-2xl border border-[#dbe7e4] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e2f2a]">Quản lý Thương Hiệu</h2>
          <p className="text-sm text-[#4b635c]">Quản lý danh mục các nhãn hàng & logo đối tác.</p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#18523f]"
        >
          <Plus size={16} />
          Thêm Thương Hiệu
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-neutral-500">Đang tải danh sách...</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#edf2f7]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-[#f8fafc] text-left text-xs uppercase text-[#7a8f88]">
                <th className="px-4 py-3">Logo</th>
                <th className="px-4 py-3">Tên Thương Hiệu</th>
                <th className="px-4 py-3">Mô tả</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {brands.map((brand) => (
                <tr key={brand.id} className="border-b border-[#edf2f7] hover:bg-neutral-50 last:border-0">
                  <td className="px-4 py-3">
                    {brand.logo ? (
                      <div className="relative h-10 w-10 overflow-hidden rounded-lg border border-border">
                        <Image
                          src={`${apiBaseUrl}${brand.logo}`}
                          alt={brand.name}
                          fill
                          className="object-contain p-1"
                        />
                      </div>
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f7fafc] text-neutral-400">
                        <ImageIcon size={18} />
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#1e2f2a]">{brand.name}</td>
                  <td className="px-4 py-3 text-neutral-600 max-w-xs truncate">{brand.description || "-"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        brand.is_active ? "bg-green-100 text-green-700" : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {brand.is_active ? "Kích hoạt" : "Ẩn"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openModal(brand)}
                        className="inline-flex items-center rounded-md p-1.5 text-blue-600 hover:bg-blue-50"
                        title="Chỉnh sửa"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => confirm("Xác nhận xóa thương hiệu này?") && deleteMutation.mutate(brand.id)}
                        className="inline-flex items-center rounded-md p-1.5 text-red-600 hover:bg-red-50"
                        title="Xóa"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!brands.length && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-neutral-500">
                    Chưa có thương hiệu nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-[480px] rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#1e2f2a] mb-4">
              {editingBrand ? "Chỉnh Sửa Thương Hiệu" : "Thêm Thương Hiệu Mới"}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-600">Logo thương hiệu</label>
                <div className="mt-1 flex items-center gap-3">
                  {previewUrl ? (
                    <div className="relative h-14 w-14 overflow-hidden rounded-xl border border-border">
                      <Image src={previewUrl} alt="Preview" fill className="object-contain p-1" />
                    </div>
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#f7fafc] text-neutral-400 border border-border">
                      <ImageIcon size={20} />
                    </div>
                  )}
                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                      id="logo-upload"
                    />
                    <label
                      htmlFor="logo-upload"
                      className="inline-block cursor-pointer rounded-lg border border-[#dbe7e4] px-3 py-1.5 text-xs font-semibold text-[#1f6a52] hover:bg-neutral-50"
                    >
                      Chọn Tệp
                    </label>
                    <p className="mt-0.5 text-[11px] text-neutral-500">PNG, JPG tối ưu 1:1.</p>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-600">Tên thương hiệu *</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Sunhouse, Rohto..."
                  className="mt-1 w-full rounded-xl border border-[#dbe7e4] px-3 py-2 text-sm focus:border-[#1f6a52] focus:outline-none focus:ring-1 focus:ring-[#1f6a52]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-600">Mô tả ngắn</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Giới thiệu về thương hiệu..."
                  className="mt-1 w-full rounded-xl border border-[#dbe7e4] px-3 py-2 text-sm focus:border-[#1f6a52] focus:outline-none focus:ring-1 focus:ring-[#1f6a52]"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Kích hoạt hiển thị
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-[#dbe7e4] px-4 py-2 text-sm font-medium hover:bg-neutral-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => mutation.mutate()}
                disabled={mutation.isPending || !name.trim()}
                className="rounded-lg bg-[#1f6a52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#18523f] disabled:opacity-50"
              >
                {mutation.isPending ? "Đang lưu..." : "Lưu lại"}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
