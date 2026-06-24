"use client";

import React from "react";
import {
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Building,
  Calendar,
  FileText,
  HelpCircle,
  RefreshCw
} from "lucide-react";

interface WholesaleDashboardStatusProps {
  statusData: {
    id?: number;
    status: "pending" | "approved" | "rejected" | "info_requested" | "none";
    note?: string | null;
    company_name?: string;
    created_at?: string;
    rep_name?: string;
    store_name?: string;
  };
  onReapply: () => void;
}

export default function WholesaleDashboardStatus({
  statusData,
  onReapply
}: WholesaleDashboardStatusProps) {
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

  const { status, note, id, created_at, store_name, company_name } = statusData;

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden p-6 space-y-6">
      <div className="text-center border-b pb-4">
        <Building className="h-10 w-10 text-[#12372d] mx-auto mb-2 opacity-90" />
        <h2 className="text-xl font-bold text-slate-800">Hồ Sơ Đăng Ký Khách Sỉ B2B</h2>
        <p className="text-xs text-slate-400 mt-1">
          Theo dõi trạng thái duyệt tài khoản đại lý bán sỉ của bạn tại đây.
        </p>
      </div>

      <div className="space-y-4">
        {/* Status Pending */}
        {status === "pending" && (
          <div className="border border-amber-100 rounded-2xl bg-amber-50/40 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Clock className="h-6 w-6 text-amber-500 shrink-0 animate-pulse" />
              <div>
                <span className="font-extrabold text-amber-800 text-sm block">Đang Chờ Phê Duyệt</span>
                <span className="text-[10px] text-amber-600 font-bold">Mã hồ sơ: #{id || "..."}</span>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-2 border-t border-amber-100/60 pt-3">
              <p>🏢 Tên doanh nghiệp: <strong>{store_name || company_name}</strong></p>
              <p>👤 Người đại diện: <strong>{statusData.rep_name}</strong></p>
              <p>📅 Ngày gửi: <strong>{formatDate(created_at)}</strong></p>
            </div>

            <div className="rounded-xl bg-white border border-amber-100 p-3 text-[11px] text-slate-500 leading-relaxed">
              Hồ sơ của bạn đang được ban quản trị thẩm định thông tin kinh doanh. Kết quả xét duyệt sẽ được cập nhật tại đây và gửi qua email đăng ký của bạn trong vòng 24h làm việc.
            </div>
          </div>
        )}

        {/* Status Info Requested */}
        {status === "info_requested" && (
          <div className="border border-blue-100 rounded-2xl bg-blue-50/40 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-6 w-6 text-blue-500 shrink-0" />
              <div>
                <span className="font-extrabold text-blue-800 text-sm block">Yêu Cầu Bổ Sung Thông Tin</span>
                <span className="text-[10px] text-blue-600 font-bold">Mã hồ sơ: #{id || "..."}</span>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-blue-100 p-4 text-xs text-slate-700 shadow-sm">
              <p className="font-bold text-blue-700 mb-1.5 flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" />
                Yêu cầu từ Ban Quản Trị:
              </p>
              <p className="italic font-medium text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                "{note || "Vui lòng cập nhật hoặc làm rõ thêm thông tin cửa hàng của bạn."}"
              </p>
            </div>

            <div className="text-xs text-slate-600 space-y-2 border-t border-blue-100/60 pt-3">
              <p>🏢 Tên doanh nghiệp: <strong>{store_name || company_name}</strong></p>
              <p>📅 Ngày cập nhật: <strong>{formatDate(created_at)}</strong></p>
            </div>

            <button
              type="button"
              onClick={onReapply}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-blue-600/10"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Cập nhật bổ sung thông tin hồ sơ
            </button>
          </div>
        )}

        {/* Status Approved */}
        {status === "approved" && (
          <div className="border border-emerald-100 rounded-2xl bg-emerald-50/40 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle className="h-6 w-6 text-emerald-500 shrink-0" />
              <div>
                <span className="font-extrabold text-emerald-800 text-sm block">Đã Phê Duyệt Thành Công</span>
                <span className="text-[10px] text-emerald-600 font-bold">Mã hồ sơ: #{id || "..."}</span>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-2 border-t border-emerald-100/60 pt-3">
              <p>🏢 Tên doanh nghiệp: <strong>{store_name || company_name}</strong></p>
              <p>✓ Trạng thái vai trò: <strong className="text-emerald-700">Tài khoản Khách Sỉ B2B (Đã kích hoạt)</strong></p>
              <p>📅 Ngày phê duyệt: <strong>{formatDate(created_at)}</strong></p>
            </div>

            <div className="rounded-xl bg-white border border-emerald-100 p-3 text-[11px] text-slate-500 leading-relaxed">
              Chúc mừng! Tài khoản của bạn đã được nâng cấp lên Khách Sỉ đại lý. Bạn có thể xem giá sỉ chiết khấu trực tiếp trên sản phẩm và đặt hàng với mức giá sỉ ưu đãi từ bây giờ.
            </div>
          </div>
        )}

        {/* Status Rejected */}
        {status === "rejected" && (
          <div className="border border-rose-100 rounded-2xl bg-rose-50/40 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <XCircle className="h-6 w-6 text-rose-500 shrink-0" />
              <div>
                <span className="font-extrabold text-rose-800 text-sm block">Hồ Sơ Bị Từ Chối Phê Duyệt</span>
                <span className="text-[10px] text-rose-600 font-bold">Mã hồ sơ: #{id || "..."}</span>
              </div>
            </div>

            {note && (
              <div className="rounded-xl bg-white border border-rose-100 p-4 text-xs text-slate-700 shadow-sm">
                <p className="font-bold text-rose-600 mb-1 flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Lý do từ chối:
                </p>
                <p className="italic font-medium text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  "{note}"
                </p>
              </div>
            )}

            <div className="text-xs text-slate-600 space-y-2 border-t border-rose-100/60 pt-3">
              <p>🏢 Tên doanh nghiệp: <strong>{store_name || company_name}</strong></p>
              <p>📅 Ngày cập nhật: <strong>{formatDate(created_at)}</strong></p>
            </div>

            <div className="rounded-xl bg-white border border-rose-100 p-3 text-[11px] text-slate-400 leading-relaxed">
              Hồ sơ đăng ký sỉ hiện tại của bạn không đủ điều kiện xét duyệt. Bạn có thể điều chỉnh và đăng ký gửi lại hồ sơ mới nếu có thay đổi hoặc bổ sung thông tin chính xác hơn.
            </div>

            <button
              type="button"
              onClick={onReapply}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-rose-600/10"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Gửi lại yêu cầu đăng ký sỉ mới
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
