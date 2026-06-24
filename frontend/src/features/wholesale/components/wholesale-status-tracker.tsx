"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getWholesaleStatus } from "../api/wholesale.api";
import {
  Search,
  Loader2,
  Clock,
  CheckCircle,
  XCircle,
  HelpCircle,
  AlertCircle,
  Mail,
  Building,
  ArrowRight
} from "lucide-react";

export default function WholesaleStatusTracker() {
  const [email, setEmail] = useState("");
  const [searchEmail, setSearchEmail] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["wholesale-status", searchEmail],
    queryFn: () => getWholesaleStatus(searchEmail),
    enabled: searchEmail !== "",
    retry: false
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSearchEmail(email.trim());
  };

  const formatDate = (value?: string) => {
    if (!value) return "";
    return new Date(value).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden p-8">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-slate-800">Tra Cứu Tiến Trình Duyệt Hồ Sơ</h2>
        <p className="text-xs text-slate-400 mt-1">
          Nhập địa chỉ email đại diện đăng ký để theo dõi tiến độ thẩm định hồ sơ của bạn.
        </p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2 mb-6">
        <div className="relative flex-1">
          <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ví dụ: daily@gmail.com"
            className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-medium outline-none focus:border-[#12372d] focus:ring-2 focus:ring-[#e9f4f0]"
            required
          />
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-5 py-3 transition-all flex items-center gap-1.5 shrink-0"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Tra cứu
        </button>
      </form>

      {/* ERROR LOADING */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p>{(error as any).message || "Có lỗi xảy ra khi tra cứu. Vui lòng kiểm tra lại email."}</p>
        </div>
      )}

      {/* LOADING INDICATOR */}
      {isLoading && (
        <div className="flex flex-col items-center py-8 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-[#1f6a52] mb-2" />
          <span className="text-xs">Đang lấy thông tin hồ sơ...</span>
        </div>
      )}

      {/* STATUS MAPPING */}
      {data && !isLoading && !error && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* Status None */}
          {data.status === "none" && (
            <div className="text-center py-6 border border-dashed border-slate-200 rounded-2xl bg-slate-50 space-y-2">
              <HelpCircle className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">Chưa nộp hồ sơ sỉ</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Địa chỉ email này chưa được đăng ký làm khách sỉ trên hệ thống B2B của chúng tôi.
              </p>
            </div>
          )}

          {/* Status Pending */}
          {data.status === "pending" && (
            <div className="border border-amber-100 rounded-2xl bg-amber-50/50 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-6 w-6 text-amber-500 shrink-0 animate-pulse" />
                <span className="font-bold text-amber-800 text-sm">Hồ sơ Đang chờ duyệt</span>
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <p>🏢 Tên doanh nghiệp: <strong>{data.store_name || data.company_name}</strong></p>
                <p>👤 Người đại diện: <strong>{data.rep_name}</strong></p>
                <p>📅 Ngày nộp: <strong>{formatDate(data.created_at)}</strong></p>
              </div>
              <p className="text-[11px] text-slate-400">
                Hồ sơ của bạn đã được nhận và đang trong quá trình thẩm định. Chúng tôi sẽ thông báo kết quả qua email sớm nhất.
              </p>
            </div>
          )}

          {/* Status Info Requested */}
          {data.status === "info_requested" && (
            <div className="border border-blue-100 rounded-2xl bg-blue-50/50 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-6 w-6 text-blue-500 shrink-0" />
                <span className="font-bold text-blue-800 text-sm">Yêu cầu bổ sung thông tin</span>
              </div>
              
              <div className="rounded-xl bg-white border border-blue-100 p-3.5 text-xs text-slate-700">
                <p className="font-bold text-blue-700 mb-1">Yêu cầu từ Admin:</p>
                <p className="italic font-medium">"{data.note || "Vui lòng liên hệ bộ phận hỗ trợ khách hàng để biết chi tiết."}"</p>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <p>🏢 Doanh nghiệp: <strong>{data.store_name || data.company_name}</strong></p>
                <p>📅 Cập nhật cuối: <strong>{formatDate(data.created_at)}</strong></p>
              </div>

              <div className="rounded-xl bg-[#12372d] text-white p-3.5 text-xs space-y-1.5 shadow-sm">
                <p className="font-bold">Cách bổ sung thông tin:</p>
                <p>Bạn có thể liên hệ trực tiếp với bộ phận duyệt qua hotline của chúng tôi hoặc nộp lại biểu mẫu đăng ký sỉ mới bằng email này kèm các tài liệu chính xác hơn.</p>
              </div>
            </div>
          )}

          {/* Status Approved */}
          {data.status === "approved" && (
            <div className="border border-emerald-100 rounded-2xl bg-emerald-50/50 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-6 w-6 text-emerald-500 shrink-0" />
                <span className="font-bold text-emerald-800 text-sm">Hồ sơ đã phê duyệt thành công!</span>
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <p>🏢 Cửa hàng sỉ: <strong>{data.store_name || data.company_name}</strong></p>
                <p>✓ Trạng thái tài khoản: <strong className="text-emerald-700">Đã kích hoạt giá sỉ B2B</strong></p>
              </div>
              <p className="text-[11px] text-slate-500">
                Chúc mừng! Tài khoản của bạn đã được nâng cấp lên cấp Đại lý. Hãy đăng nhập để trải nghiệm chính sách giá sỉ tốt nhất.
              </p>
              <div className="pt-2">
                <a
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white transition-all shadow-sm shadow-emerald-600/10"
                >
                  Đăng nhập mua sỉ
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* Status Rejected */}
          {data.status === "rejected" && (
            <div className="border border-rose-100 rounded-2xl bg-rose-50/50 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <XCircle className="h-6 w-6 text-rose-500 shrink-0" />
                <span className="font-bold text-rose-800 text-sm">Hồ sơ bị từ chối phê duyệt</span>
              </div>
              
              {data.note && (
                <div className="rounded-xl bg-white border border-rose-100 p-3 text-xs text-slate-700">
                  <p className="font-bold text-rose-600 mb-1">Lý do từ chối:</p>
                  <p className="italic">"{data.note}"</p>
                </div>
              )}

              <p className="text-[11px] text-slate-400">
                Hồ sơ của bạn không đủ điều kiện phê duyệt làm đại lý bán sỉ B2B vào lúc này. Vui lòng liên hệ bộ phận hỗ trợ khách hàng để được trợ giúp thêm.
              </p>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
