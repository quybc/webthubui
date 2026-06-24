"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approveWholesaleApplication,
  rejectWholesaleApplication,
  requestMoreInfoWholesaleApplication,
  getWholesaleReviewHistory,
} from "../api/admin.api";
import { toAccountStatusLabel } from "../user-management.contract";
import type { WholesaleApplication } from "../types/admin.types";
import {
  Building,
  User,
  MapPin,
  Check,
  X,
  ShieldAlert,
  Briefcase,
  Calendar,
  DollarSign,
  FileText,
} from "lucide-react";

interface WholesaleApplicationDetailProps {
  application: {
    id: number;
    company_name: string;
    tax_code: string | null;
    status: "pending" | "approved" | "rejected" | "info_requested";
    note: string | null;
    created_at: string;
    rep_name?: string | null;
    rep_phone?: string | null;
    rep_email?: string | null;
    rep_id_number?: string | null;
    store_name?: string | null;
    business_type?: string | null;
    website?: string | null;
    facebook_page?: string | null;
    province?: string | null;
    district?: string | null;
    ward?: string | null;
    detailed_address?: string | null;
    years_in_business?: number | null;
    monthly_revenue?: number | null;
    id_card_front?: string | null;
    id_card_back?: string | null;
    business_license?: string | null;
    store_photos?: string | null;
    business_category?: string | null;
    reviewed_by?: number | null;
  } | WholesaleApplication;
  onSuccess?: () => void;
}

const formatDate = (value?: string) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(value);
};

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

const resolveDocImageSrc = (value?: string | null) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^(blob:|data:|https?:\/\/)/i.test(raw)) return raw;
  const normalized = raw.replace(/\\/g, "/");
  if (normalized.startsWith("/")) return `${apiBaseUrl}${normalized}`;
  return `${apiBaseUrl}/${normalized}`;
};

export default function WholesaleApplicationDetail({
  application,
  onSuccess,
}: WholesaleApplicationDetailProps) {
  const qc = useQueryClient();
  const [reviewNote, setReviewNote] = useState("");

  const reviewHistoryQuery = useQuery({
    queryKey: ["admin-wholesale-history-panel", application.id],
    queryFn: () => getWholesaleReviewHistory(application.id),
    enabled: !!application?.id,
  });

  const handleMutationSuccess = async () => {
    setReviewNote("");
    await qc.invalidateQueries({ queryKey: ["admin-wholesale-applications-list"] });
    await qc.invalidateQueries({ queryKey: ["admin-wholesale-pending"] });
    await qc.invalidateQueries({ queryKey: ["admin-users-pending-list"] });
    await qc.invalidateQueries({ queryKey: ["admin-users"] });
    await qc.invalidateQueries({ queryKey: ["admin-user-detail"] });
    await qc.invalidateQueries({ queryKey: ["admin-user-stats"] });
    if (onSuccess) {
      onSuccess();
    }
  };

  const approveMutation = useMutation({
    mutationFn: ({ id, note }: { id: number; note: string }) =>
      approveWholesaleApplication(id, note),
    onSuccess: handleMutationSuccess,
    onError: (err: any) => {
      alert("Lỗi khi phê duyệt hồ sơ: " + err.message);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, note }: { id: number; note: string }) =>
      rejectWholesaleApplication(id, note),
    onSuccess: handleMutationSuccess,
    onError: (err: any) => {
      alert("Lỗi khi từ chối hồ sơ: " + err.message);
    },
  });

  const requestInfoMutation = useMutation({
    mutationFn: ({ id, note }: { id: number; note: string }) =>
      requestMoreInfoWholesaleApplication(id, note),
    onSuccess: handleMutationSuccess,
    onError: (err: any) => {
      alert("Lỗi khi gửi yêu cầu bổ sung thông tin: " + err.message);
    },
  });

  const isPendingOrInfoRequested =
    application.status === "pending" || application.status === "info_requested";

  return (
    <div className="space-y-4 max-h-[620px] overflow-y-auto pr-1">
      {/* Status section */}
      <div className="rounded-xl border border-slate-100 p-3.5 bg-slate-50/50 space-y-2">
        <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
            Trạng thái hồ sơ
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              application.status === "approved"
                ? "bg-emerald-100 text-emerald-800"
                : application.status === "rejected"
                  ? "bg-rose-100 text-rose-800"
                  : application.status === "info_requested"
                    ? "bg-blue-100 text-blue-800 animate-pulse"
                    : "bg-amber-100 text-amber-800"
            }`}
          >
            {toAccountStatusLabel(application.status)}
          </span>
        </div>
        <div className="text-xs space-y-1 text-slate-700">
          <p>
            🏢 Cửa hàng/Công ty: <strong>{application.store_name || application.company_name}</strong>
          </p>
          <p>
            💼 Loại hình: <strong>{application.business_type || "Chưa cung cấp"}</strong>
          </p>
          {application.business_category && (
            <p>
              🏷 Ngành hàng: <strong>{application.business_category}</strong>
            </p>
          )}
          <p>
            📄 Mã số thuế: <strong>{application.tax_code || "Không có"}</strong>
          </p>
          <p>
            🌐 Website:{" "}
            {application.website ? (
              <a
                href={application.website}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-600 underline"
              >
                {application.website}
              </a>
            ) : (
              <strong>Không có</strong>
            )}
          </p>
          <p>
            🔗 Facebook:{" "}
            {application.facebook_page ? (
              <a
                href={application.facebook_page}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-600 underline"
              >
                Xem trang
              </a>
            ) : (
              <strong>Không có</strong>
            )}
          </p>
        </div>
      </div>

      {/* Rep Owner Details */}
      <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/50 space-y-2 text-xs">
        <h4 className="font-bold text-slate-700 border-b pb-1.5 flex items-center gap-1 text-[11px] uppercase tracking-wider text-slate-400">
          <User className="h-3.5 w-3.5 text-slate-400" />
          Người đại diện
        </h4>
        <p>
          👤 Họ và tên: <strong>{application.rep_name}</strong>
        </p>
        <p>
          📞 SĐT liên hệ: <strong>{application.rep_phone}</strong>
        </p>
        <p>
          ✉ Gmail xác thực: <strong>{application.rep_email}</strong>
        </p>
        <p>
          🆔 Số CMND/CCCD: <strong>{application.rep_id_number || "Chưa cung cấp"}</strong>
        </p>
      </div>

      {/* Address */}
      <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/50 space-y-2 text-xs">
        <h4 className="font-bold text-slate-700 border-b pb-1.5 flex items-center gap-1 text-[11px] uppercase tracking-wider text-slate-400">
          <MapPin className="h-3.5 w-3.5 text-slate-400" />
          Địa chỉ hoạt động
        </h4>
        <p>
          📍 Khu vực:{" "}
          <strong>
            {application.ward ? `${application.ward}, ` : ""}
            {application.district ? `${application.district}, ` : ""}
            {application.province || "Chưa cung cấp"}
          </strong>
        </p>
        <p>
          🏠 Chi tiết: <strong>{application.detailed_address || "Chưa cung cấp"}</strong>
        </p>
      </div>

      {/* Experience */}
      {((application.years_in_business !== null && application.years_in_business !== undefined) ||
        (application.monthly_revenue !== null && application.monthly_revenue !== undefined)) && (
        <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/50 space-y-2 text-xs">
          <h4 className="font-bold text-slate-700 border-b pb-1.5 flex items-center gap-1 text-[11px] uppercase tracking-wider text-slate-400">
            <Briefcase className="h-3.5 w-3.5 text-slate-400" />
            Kinh nghiệm & Quy mô
          </h4>
          {application.years_in_business !== null && application.years_in_business !== undefined && (
            <p>
              📅 Thời gian hoạt động:{" "}
              <strong>
                {application.years_in_business
                  ? `${application.years_in_business} năm`
                  : "Cửa hàng mới mở"}
              </strong>
            </p>
          )}
          {application.monthly_revenue !== null && application.monthly_revenue !== undefined && (
            <p>
              💰 Doanh thu hàng tháng:{" "}
              <strong>{formatCurrency(Number(application.monthly_revenue))}</strong>
            </p>
          )}
        </div>
      )}

      {/* Attached Documents */}
      <div className="space-y-2">
        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block border-b border-slate-100 pb-1">
          Tài liệu đính kèm
        </span>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-slate-100 p-2 bg-slate-55 bg-slate-50 text-center">
            <span className="text-[10px] font-bold text-slate-500 block mb-1">Mặt trước CCCD</span>
            {application.id_card_front ? (
              <a href={resolveDocImageSrc(application.id_card_front)} target="_blank" rel="noreferrer">
                <img
                  src={resolveDocImageSrc(application.id_card_front)}
                  alt="CCCD Truoc"
                  className="h-20 w-full object-cover rounded border hover:scale-105 transition-all"
                />
              </a>
            ) : (
              <span className="text-xs text-slate-400">Không có ảnh</span>
            )}
          </div>
          <div className="rounded-xl border border-slate-100 p-2 bg-slate-50 text-center">
            <span className="text-[10px] font-bold text-slate-500 block mb-1">Mặt sau CCCD</span>
            {application.id_card_back ? (
              <a href={resolveDocImageSrc(application.id_card_back)} target="_blank" rel="noreferrer">
                <img
                  src={resolveDocImageSrc(application.id_card_back)}
                  alt="CCCD Sau"
                  className="h-20 w-full object-cover rounded border hover:scale-105 transition-all"
                />
              </a>
            ) : (
              <span className="text-xs text-slate-400">Không có ảnh</span>
            )}
          </div>
          <div className="rounded-xl border border-slate-100 p-2 bg-slate-50 text-center col-span-2">
            <span className="text-[10px] font-bold text-slate-500 block mb-1">Giấy phép kinh doanh</span>
            {application.business_license ? (
              <a href={resolveDocImageSrc(application.business_license)} target="_blank" rel="noreferrer">
                <img
                  src={resolveDocImageSrc(application.business_license)}
                  alt="GPKD"
                  className="h-32 w-full object-cover rounded border hover:scale-105 transition-all"
                />
              </a>
            ) : (
              <span className="text-xs text-slate-400 block py-4">Không nộp giấy phép</span>
            )}
          </div>
          <div className="rounded-xl border border-slate-100 p-2 bg-slate-50 col-span-2">
            <span className="text-[10px] font-bold text-slate-500 block mb-1.5 text-center">
              Ảnh cửa hàng/Biển hiệu
            </span>
            <div className="flex gap-1.5 overflow-x-auto py-1 justify-center">
              {application.store_photos ? (
                application.store_photos.split(",").map((src: string, idx: number) => (
                  <a
                    key={idx}
                    href={resolveDocImageSrc(src)}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0"
                  >
                    <img
                      src={resolveDocImageSrc(src)}
                      alt={`Store ${idx}`}
                      className="h-16 w-16 object-cover rounded border hover:scale-105 transition-all"
                    />
                  </a>
                ))
              ) : (
                <span className="text-xs text-slate-400 py-2">Không nộp ảnh cửa hàng</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Review History */}
      {reviewHistoryQuery.data && reviewHistoryQuery.data.length > 0 && (
        <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/50 space-y-2 text-xs">
          <h4 className="font-bold text-slate-700 border-b pb-1 flex items-center gap-1 text-[10px] uppercase text-slate-400">
            Lịch sử duyệt
          </h4>
          <div className="space-y-2 divide-y divide-slate-200">
            {reviewHistoryQuery.data.map((history) => (
              <div key={history.id} className="pt-2 first:pt-0">
                <div className="flex justify-between font-semibold">
                  <span
                    className={
                      history.action === "approved"
                        ? "text-emerald-600"
                        : history.action === "rejected"
                          ? "text-rose-600"
                          : "text-blue-600"
                    }
                  >
                    {history.action === "approved"
                      ? "Đã duyệt"
                      : history.action === "rejected"
                        ? "Từ chối"
                        : "Yêu cầu bổ sung"}
                  </span>
                  <span className="text-[10px] text-slate-400">{formatDate(history.created_at)}</span>
                </div>
                {history.note && <p className="text-slate-500 italic mt-0.5">"{history.note}"</p>}
                {history.admin && (
                  <p className="text-[9px] text-slate-400 text-right">
                    Bởi: {history.admin.full_name || history.admin.email}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Form Actions */}
      {isPendingOrInfoRequested && (
        <div className="space-y-3 pt-3 border-t border-slate-100">
          <textarea
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="Nhập lý do hoặc phản hồi (bắt buộc khi yêu cầu bổ sung)..."
            className="min-h-[80px] w-full rounded-xl border border-slate-200 bg-white p-3 text-xs outline-none focus:border-[#1f6a52] transition-all"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => approveMutation.mutate({ id: application.id, note: reviewNote })}
              disabled={
                approveMutation.isPending ||
                rejectMutation.isPending ||
                requestInfoMutation.isPending
              }
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-bold text-white shadow-sm transition-all disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              Duyệt
            </button>
            <button
              type="button"
              onClick={() => rejectMutation.mutate({ id: application.id, note: reviewNote })}
              disabled={
                approveMutation.isPending ||
                rejectMutation.isPending ||
                requestInfoMutation.isPending
              }
              className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 text-xs font-bold text-white shadow-sm transition-all disabled:opacity-50"
            >
              <X className="h-4 w-4" />
              Từ chối
            </button>
            <button
              type="button"
              onClick={() => {
                if (!reviewNote.trim()) {
                  alert("Vui lòng điền nội dung bổ sung vào ô ghi chú phía trên.");
                  return;
                }
                requestInfoMutation.mutate({ id: application.id, note: reviewNote });
              }}
              disabled={
                approveMutation.isPending ||
                rejectMutation.isPending ||
                requestInfoMutation.isPending
              }
              className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 py-2.5 text-xs font-bold text-white shadow-sm transition-all disabled:opacity-50"
            >
              <ShieldAlert className="h-4 w-4" />
              Yêu cầu bổ sung thông tin
            </button>
          </div>
        </div>
      )}

      {!isPendingOrInfoRequested && application.note && (
        <div className="pt-2 border-t border-slate-100 text-xs text-slate-400 space-y-1">
          <p>Đã được kiểm duyệt.</p>
          <p className="bg-slate-50 p-2 rounded text-slate-600">
            Lý do/Ghi chú: {application.note}
          </p>
        </div>
      )}
    </div>
  );
}
