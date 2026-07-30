"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSecurityActivity,
  getSecurityFindings,
  getSecurityOverview,
  getSecurityPolicies,
  updateSecurityFinding,
  updateSecurityPolicies,
} from "../api/admin.api";

interface PolicyMeta {
  label: string;
  note: string;
}

const policyInfo: Record<string, PolicyMeta> = {
  SECURITY_GLOBAL_API_WINDOW_MS: {
    label: "Thời gian cửa sổ API chung (ms)",
    note: "Khoảng thời gian (mili giây) đếm lượt gọi API toàn hệ thống. Ví dụ: 60000 ms = 1 phút.",
  },
  SECURITY_GLOBAL_API_MAX_REQUESTS: {
    label: "Số lượt gọi API tối đa",
    note: "Số lượng yêu cầu API tối đa mà mỗi địa chỉ IP được thực hiện trong cửa sổ thời gian ở trên.",
  },
  SECURITY_AUTH_WINDOW_MS: {
    label: "Thời gian cửa sổ đăng nhập (ms)",
    note: "Khoảng thời gian (mili giây) theo dõi và đếm số lần đăng nhập sai. Ví dụ: 900000 ms = 15 phút.",
  },
  SECURITY_AUTH_MAX_FAILURES: {
    label: "Số lần đăng nhập sai tối đa",
    note: "Số lần cho phép nhập sai mật khẩu liên tiếp trước khi tài khoản/IP bị hệ thống tạm khóa.",
  },
  SECURITY_AUTH_BLOCK_MS: {
    label: "Thời gian khóa khi đăng nhập sai (ms)",
    note: "Thời gian (mili giây) tạm thời chặn truy cập khi đăng nhập sai quá số lần cho phép. Ví dụ: 900000 ms = 15 phút.",
  },
  SECURITY_DEFAULT_JSON_LIMIT_KB: {
    label: "Giới hạn dung lượng JSON (KB)",
    note: "Dung lượng tối đa của dữ liệu dạng JSON được gửi lên máy chủ (tránh tấn công tràn bộ nhớ).",
  },
  SECURITY_DEFAULT_URLENCODED_LIMIT_KB: {
    label: "Giới hạn dung lượng Form Data (KB)",
    note: "Dung lượng tối đa cho dữ liệu từ các biểu mẫu (Form submissions) gửi lên máy chủ.",
  },
  SECURITY_MAX_QUERY_LENGTH: {
    label: "Độ dài chuỗi tìm kiếm tối đa (Ký tự)",
    note: "Giới hạn số ký tự tối đa của tham số tìm kiếm trên URL để phòng chống tấn công độc hại.",
  },
  SECURITY_ENABLE_GLOBAL_RATE_LIMIT: {
    label: "Kích hoạt giới hạn API chung",
    note: "Nhập \"true\" để BẬT hoặc \"false\" để TẮT tính năng giới hạn tần suất truy cập API toàn trang.",
  },
  SECURITY_ENABLE_AUTH_RATE_LIMIT: {
    label: "Kích hoạt giới hạn xác thực (Auth)",
    note: "Nhập \"true\" để BẬT hoặc \"false\" để TẮT tính năng tự động khóa khi đăng nhập sai nhiều lần.",
  },
  SECURITY_PRODUCT_UPLOAD_MAX_MB: {
    label: "Dung lượng ảnh sản phẩm tối đa (MB)",
    note: "Kích thước tệp tin tối đa (tính theo MB) được phép tải lên khi tạo hoặc sửa ảnh sản phẩm.",
  },
  SECURITY_BANNER_UPLOAD_MAX_MB: {
    label: "Dung lượng ảnh Banner tối đa (MB)",
    note: "Kích thước tệp tin tối đa (tính theo MB) được phép tải lên cho các hình ảnh Banner / Quảng cáo.",
  },
  SECURITY_DOCUMENT_UPLOAD_MAX_MB: {
    label: "Dung lượng tài liệu tối đa (MB)",
    note: "Kích thước tệp tin tối đa (tính theo MB) được phép tải lên đối với các tài liệu đi kèm.",
  },
};

export default function SecurityCenterPanel() {
  const qc = useQueryClient();
  const [findingNotes, setFindingNotes] = useState<Record<number, string>>({});

  const overviewQuery = useQuery({ queryKey: ["security-overview"], queryFn: getSecurityOverview });
  const policiesQuery = useQuery({ queryKey: ["security-policies"], queryFn: getSecurityPolicies });
  const activityQuery = useQuery({ queryKey: ["security-activity"], queryFn: () => getSecurityActivity(25) });
  const findingsQuery = useQuery({ queryKey: ["security-findings"], queryFn: getSecurityFindings });

  const [policyDraft, setPolicyDraft] = useState<Record<string, string>>({});

  const effectivePolicies = useMemo(() => {
    const base = policiesQuery.data || {};
    return { ...base, ...policyDraft };
  }, [policiesQuery.data, policyDraft]);

  const savePolicies = useMutation({
    mutationFn: updateSecurityPolicies,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["security-policies"] });
      await qc.invalidateQueries({ queryKey: ["security-overview"] });
    },
  });

  const updateFindingMutation = useMutation({
    mutationFn: ({ id, status, resolved_note }: { id: number; status: string; resolved_note?: string }) =>
      updateSecurityFinding(id, { status, resolved_note }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["security-findings"] });
      await qc.invalidateQueries({ queryKey: ["security-overview"] });
    },
  });

  if (
    overviewQuery.isLoading ||
    policiesQuery.isLoading ||
    activityQuery.isLoading ||
    findingsQuery.isLoading
  ) {
    return <div className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Đang tải Trung tâm bảo mật...</div>;
  }

  if (overviewQuery.isError || policiesQuery.isError || activityQuery.isError || findingsQuery.isError) {
    return <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">Không thể tải Trung tâm bảo mật. Vui lòng kiểm tra quyền hoặc kết nối hệ thống.</div>;
  }

  const overview = overviewQuery.data!;
  const policies = Object.entries(effectivePolicies);
  const findings = findingsQuery.data!;
  const activity = activityQuery.data!;

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Đe dọa & Chặn TRUY CẬP</div>
          <div className="mt-3 text-3xl font-black text-slate-900">{overview.blocked_events_24h}</div>
          <p className="mt-2 text-sm text-slate-500">Lượt bị chặn giới hạn tần suất (Rate-limit) trong 24h qua.</p>
        </article>
        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Phát hiện LỖ HỔNG</div>
          <div className="mt-3 text-3xl font-black text-slate-900">{overview.findings_open}</div>
          <p className="mt-2 text-sm text-slate-500">{overview.critical_findings} phát hiện nghiêm trọng chưa khắc phục.</p>
        </article>
      </section>

      {/* Policies Configuration */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Cấu hình chính sách bảo mật (Policies)</h3>
            <p className="mt-1 text-sm text-slate-500">
              Thiết lập các giới hạn tần suất yêu cầu API, giới hạn dung lượng tải lên và quy tắc chống dò mật khẩu.
            </p>
          </div>
          <button
            type="button"
            onClick={() => savePolicies.mutate(effectivePolicies)}
            className="rounded-2xl bg-[#12372d] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1f6a52]"
          >
            {savePolicies.isPending ? "Đang lưu..." : "Lưu chính sách"}
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {policies.map(([key, value]) => {
            const meta = policyInfo[key];
            const title = meta?.label || key;
            const note = meta?.note;

            return (
              <label key={key} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-slate-300">
                <div>
                  <div className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-700">{title}</div>
                  <div className="mb-3 text-[11px] text-slate-400 font-mono">[{key}]</div>
                </div>
                <div>
                  <input
                    value={value}
                    onChange={(e) => setPolicyDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 font-medium focus:border-emerald-500 focus:outline-none"
                  />
                  {note && (
                    <p className="mt-2 text-xs text-emerald-700 bg-emerald-50/80 rounded-lg p-2 border border-emerald-100/60 leading-relaxed">
                      💡 <strong>Ghi chú:</strong> {note}
                    </p>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Threat Activity */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4">
          <h3 className="text-lg font-bold text-slate-900">Nhật ký hoạt động đe dọa & Chặn truy cập (Threat Activity)</h3>
          <p className="mt-1 text-sm text-slate-500">Ghi nhận các sự kiện đăng nhập thất bại, khóa tài khoản và các lượt chặn do gửi yêu cầu quá dồn dập.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                <th className="px-3 py-2.5">Thời gian</th>
                <th className="px-3 py-2.5">Loại sự kiện</th>
                <th className="px-3 py-2.5">Đường dẫn (Route)</th>
                <th className="px-3 py-2.5">Địa chỉ IP / Định danh</th>
              </tr>
            </thead>
            <tbody>
              {activity.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                  <td className="px-3 py-3 text-slate-500">{new Date(item.occurred_at).toLocaleString("vi-VN")}</td>
                  <td className="px-3 py-3 font-semibold text-slate-800">{item.event_type}</td>
                  <td className="px-3 py-3 text-slate-600 font-mono text-xs">{item.route || "-"}</td>
                  <td className="px-3 py-3 text-slate-500">{item.ip_address || "-"} / {item.identifier || "-"}</td>
                </tr>
              ))}
              {activity.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-slate-400">Không có nhật ký đe dọa nào gần đây.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Findings */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4">
          <h3 className="text-lg font-bold text-slate-900">Danh sách lỗ hổng & Đánh giá an ninh (Audit Findings)</h3>
          <p className="mt-1 text-sm text-slate-500">Kết quả đánh giá bảo mật hệ thống và nhật ký theo dõi tiến độ khắc phục.</p>
        </div>
        <div className="space-y-4">
          {findings.map((finding) => (
            <article key={finding.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-base font-bold text-slate-900">{finding.title}</h4>
                  <p className="mt-1 text-sm text-slate-600">{finding.summary}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold uppercase text-rose-700">{finding.severity}</span>
                  <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold uppercase text-slate-700">{finding.status}</span>
                </div>
              </div>
              {finding.recommendation && (
                <p className="mt-3 text-sm text-slate-600 bg-amber-50/60 border border-amber-100 p-2.5 rounded-xl">
                  📌 <strong>Khuyến nghị khắc phục:</strong> {finding.recommendation}
                </p>
              )}
              <div className="mt-4 grid gap-3 md:grid-cols-[200px_1fr_auto]">
                <select
                  value={finding.status}
                  onChange={(e) => updateFindingMutation.mutate({ id: finding.id, status: e.target.value, resolved_note: findingNotes[finding.id] || finding.resolved_note || "" })}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="open">Đang mở (open)</option>
                  <option value="accepted">Chấp nhận rủi ro (accepted)</option>
                  <option value="remediated">Đã khắc phục (remediated)</option>
                </select>
                <input
                  value={findingNotes[finding.id] ?? finding.resolved_note ?? ""}
                  onChange={(e) => setFindingNotes((prev) => ({ ...prev, [finding.id]: e.target.value }))}
                  placeholder="Nhập ghi chú xử lý..."
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => updateFindingMutation.mutate({ id: finding.id, status: finding.status, resolved_note: findingNotes[finding.id] ?? finding.resolved_note ?? "" })}
                  className="rounded-2xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cập nhật
                </button>
              </div>
            </article>
          ))}
          {findings.length === 0 && (
            <div className="text-center text-sm text-slate-400 py-4">Không có ghi nhận lỗ hổng nào.</div>
          )}
        </div>
      </section>
    </div>
  );
}


