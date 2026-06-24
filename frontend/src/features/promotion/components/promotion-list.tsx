"use client";

import { useEffect, useState, useMemo } from "react";
import { Plus, Trash, Edit, Search, Tag, Sparkles, Truck, Layers, Gift, Percent, Play, Pause, AlertCircle } from "lucide-react";
import type { Promotion } from "../types/promotion.types";
import { listAdminDiscounts, deleteAdminDiscount, updateAdminDiscount } from "../api/promotion.api";

type PromotionListProps = {
  onEdit: (promo: Promotion) => void;
  onCreate: () => void;
};

const formatVND = (value: number) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);
};

const getPromoTypeBadge = (type: string) => {
  switch (type) {
    case "coupon": 
      return { text: "Mã giảm giá", style: "bg-emerald-50 text-emerald-700 border-emerald-100", icon: Tag };
    case "flash_sale": 
      return { text: "Flash Sale", style: "bg-amber-50 text-amber-700 border-amber-100", icon: Sparkles };
    case "free_shipping": 
      return { text: "Freeship", style: "bg-blue-50 text-blue-700 border-blue-100", icon: Truck };
    case "bundle": 
      return { text: "Combo Combo", style: "bg-indigo-50 text-indigo-700 border-indigo-100", icon: Layers };
    case "gift": 
      return { text: "Tặng quà", style: "bg-rose-50 text-rose-700 border-rose-100", icon: Gift };
    case "auto_discount": 
      return { text: "Giảm tự động", style: "bg-purple-50 text-purple-700 border-purple-100", icon: Percent };
    default: 
      return { text: "Khác", style: "bg-slate-50 text-slate-700 border-slate-100", icon: Percent };
  }
};

const getStatusBadge = (status: string, is_active: boolean) => {
  if (!is_active) {
    return { text: "Đã tắt", style: "bg-slate-100 text-slate-600" };
  }
  switch (status) {
    case "draft": return { text: "Nháp", style: "bg-slate-50 text-slate-600 border border-slate-200" };
    case "scheduled": return { text: "Sắp diễn ra", style: "bg-blue-50 text-blue-700 border border-blue-100" };
    case "active": return { text: "Đang chạy", style: "bg-green-50 text-green-700 border border-green-100" };
    case "paused": return { text: "Tạm dừng", style: "bg-amber-50 text-amber-700 border border-amber-100" };
    case "expired": return { text: "Hết hạn", style: "bg-rose-50 text-rose-600 border border-rose-100" };
    default: return { text: "Hoạt động", style: "bg-green-50 text-green-700 border border-green-100" };
  }
};

const getSegmentBadge = (segment: string) => {
  switch (segment) {
    case "wholesale": return "Sỉ";
    case "retail": return "Lẻ";
    default: return "Tất cả";
  }
};

export default function PromotionList({ onEdit, onCreate }: PromotionListProps) {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filter UI states
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const loadPromotions = async () => {
    setLoading(true);
    try {
      const data = await listAdminDiscounts();
      setPromotions(data);
    } catch (err: any) {
      setError(err.message || "Không thể tải danh sách khuyến mãi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPromotions();
  }, []);

  const handleDelete = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa chiến dịch khuyến mãi này?")) return;
    try {
      await deleteAdminDiscount(id);
      setPromotions((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      alert(err.message || "Xóa thất bại");
    }
  };

  const handleToggleActive = async (promo: Promotion) => {
    const nextActive = !promo.is_active;
    const nextStatus = nextActive ? "active" : "paused";
    try {
      await updateAdminDiscount(promo.id, { is_active: nextActive, status: nextStatus });
      setPromotions((prev) =>
        prev.map((p) => (p.id === promo.id ? { ...p, is_active: nextActive, status: nextStatus } : p))
      );
    } catch (err: any) {
      alert(err.message || "Cập nhật trạng thái thất bại");
    }
  };

  // Local filtering logic
  const filteredPromotions = useMemo(() => {
    return promotions.filter((promo) => {
      const matchesSearch = 
        (promo.name || "").toLowerCase().includes(search.toLowerCase()) || 
        (promo.code || "").toLowerCase().includes(search.toLowerCase());
      
      const matchesType = typeFilter === "all" || promo.promotion_type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [promotions, search, typeFilter]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-emerald-600 border-t-transparent mb-2"></div>
        <span className="text-xs font-semibold">Đang tải danh sách chiến dịch...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-100 p-4 text-xs font-bold text-rose-600">
        <AlertCircle className="h-4 w-4" />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      
      {/* SEARCH & FILTERS BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3 min-w-64">
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="Tìm theo tên chiến dịch, mã code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs font-medium text-slate-800 outline-none focus:border-[#12372d] shadow-sm"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 outline-none focus:border-[#12372d] shadow-sm cursor-pointer"
          >
            <option value="all">Tất cả hình thức</option>
            <option value="coupon">Mã giảm giá (Voucher)</option>
            <option value="flash_sale">Flash Sale</option>
            <option value="free_shipping">Miễn phí vận chuyển</option>
            <option value="bundle">Combo & Mua kèm</option>
            <option value="gift">Mua hàng tặng quà</option>
            <option value="auto_discount">Giảm giá tự động</option>
          </select>
        </div>

        <button
          onClick={onCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#12372d] px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-[#18523f] transition-all"
        >
          <Plus className="h-4 w-4" />
          Tạo Khuyến Mãi
        </button>
      </div>

      {/* PROMOTIONS TABLE */}
      {filteredPromotions.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3">Tên chương trình / Mã</th>
                <th className="px-4 py-3">Hình thức</th>
                <th className="px-4 py-3">Đối tượng</th>
                <th className="px-4 py-3">Giá trị giảm</th>
                <th className="px-4 py-3">Thời hạn</th>
                <th className="px-4 py-3">Hiệu suất dùng</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPromotions.map((promo) => {
                const typeInfo = getPromoTypeBadge(promo.promotion_type);
                const statusInfo = getStatusBadge(promo.status, promo.is_active);
                const TypeIcon = typeInfo.icon;

                return (
                  <tr key={promo.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <span className="text-xs font-black text-slate-800 block">{promo.name || "Chương trình không tên"}</span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5 block">
                        Code: <span className="text-slate-600 font-extrabold">{promo.code || "TỰ ĐỘNG"}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${typeInfo.style}`}>
                        <TypeIcon className="h-3 w-3" />
                        {typeInfo.text}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {getSegmentBadge(promo.customer_segment)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-extrabold text-slate-800">
                        {promo.promotion_type === "free_shipping"
                          ? `Freeship (Tối đa ${formatVND(Number(promo.shipping_max_value || 0))})`
                          : promo.discount_type === "percentage"
                            ? `${promo.discount_value}%`
                            : formatVND(Number(promo.discount_value))}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[10px] font-semibold text-slate-500">
                      {new Date(promo.start_date).toLocaleDateString("vi-VN")} - <br />
                      {new Date(promo.end_date).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-xs">
                        <strong className="text-[#12372d]">{promo.usage_count}</strong>
                        <span className="text-slate-400">/ {promo.usage_limit || "∞"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusInfo.style}`}>
                        {statusInfo.text}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Toggle Active state */}
                        <button
                          type="button"
                          onClick={() => handleToggleActive(promo)}
                          title={promo.is_active ? "Tạm dừng" : "Kích hoạt"}
                          className={`rounded-lg p-1.5 border transition-all ${
                            promo.is_active 
                              ? "text-amber-600 bg-amber-50 border-amber-100 hover:bg-amber-100" 
                              : "text-green-600 bg-green-50 border-green-100 hover:bg-green-100"
                          }`}
                        >
                          {promo.is_active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        </button>

                        {/* Edit details */}
                        <button
                          type="button"
                          onClick={() => onEdit(promo)}
                          className="rounded-lg p-1.5 border border-slate-200 text-slate-500 bg-white hover:bg-slate-50 hover:text-[#12372d]"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>

                        {/* Delete promo */}
                        <button
                          type="button"
                          onClick={() => handleDelete(promo.id)}
                          className="rounded-lg p-1.5 border border-rose-100 text-rose-500 bg-white hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400 border border-dashed border-slate-200 rounded-2xl bg-slate-50/20">
          <Tag className="h-10 w-10 text-slate-300 mb-2 stroke-1" />
          <span className="text-xs font-semibold">Không tìm thấy khuyến mãi nào.</span>
          <p className="text-[10px] text-slate-400 mt-1">Vui lòng thay đổi từ khóa tìm kiếm hoặc tạo chiến dịch khuyến mãi mới.</p>
        </div>
      )}

    </div>
  );
}
