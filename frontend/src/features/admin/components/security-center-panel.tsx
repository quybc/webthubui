"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, History, RefreshCw, Save, Shield, ShieldCheck, Trash2, Unlock } from "lucide-react";
import {
  getSecurityActivity,
  getSecurityAdminIps,
  getSecurityBlocked,
  getSecurityFindings,
  getSecurityOverview,
  getSecurityPolicies,
  removeSecurityAdminIp,
  unblockSecurityEntry,
  updateSecurityFinding,
  updateSecurityPolicies,
} from "../api/admin.api";

const formatRemaining = (seconds: number) => {
  if (seconds <= 0) return "Sắp hết";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m} phút ${s} giây` : `${s} giây`;
};

const SCOPE_LABELS: Record<string, string> = {
  auth_login: "Đăng nhập",
  auth_register: "Đăng ký / OTP",
  auth_forgot: "Quên mật khẩu",
  auth_sensitive: "Xác thực",
  global_api: "Giới hạn API",
};

type SecurityTab = "policies" | "activity" | "findings";

type FieldDef = {
  key: string;
  label: string;
  hint: string;
};

const POLICY_GROUPS: Array<{ title: string; desc: string; toggleKey?: string; toggleLabel?: string; fields: FieldDef[] }> = [
  {
    title: "Giới hạn số IP truy cập quản trị",
    desc: "Chỉ cho phép tối đa số lượng IP đã cấu hình truy cập Admin/Nhân viên. IP vượt quá sẽ bị chặn.",
    toggleKey: "SECURITY_ADMIN_IP_LIMIT_ENABLED",
    toggleLabel: "Bật giới hạn IP",
    fields: [
      { key: "SECURITY_ADMIN_MAX_IPS", label: "Số IP tối đa được phép", hint: "VD: 2 hoặc 3 IP" },
    ],
  },
  {
    title: "Xác thực OTP Zalo khi đăng nhập Admin / NV",
    desc: "Khi bật, tài khoản quản trị phải nhập OTP gửi qua Zalo. Thiết bị đã xác thực được ghi nhớ theo số ngày bên dưới.",
    toggleKey: "SECURITY_ADMIN_OTP_ENABLED",
    toggleLabel: "Bật OTP Zalo (2FA)",
    fields: [
      { key: "SECURITY_ADMIN_OTP_TRUST_DAYS", label: "Số ngày tin cậy thiết bị", hint: "VD: 3 ngày (sau 3 ngày hỏi OTP lại)" },
    ],
  },
  {
    title: "Chống dò mật khẩu (Đăng nhập)",
    desc: "Tự động tạm khóa khi có quá nhiều lần nhập sai liên tiếp.",
    toggleKey: "SECURITY_ENABLE_AUTH_RATE_LIMIT",
    toggleLabel: "Bật khóa tự động",
    fields: [
      { key: "SECURITY_AUTH_MAX_FAILURES", label: "Số lần sai tối đa", hint: "VD: 5 lần" },
      { key: "SECURITY_AUTH_WINDOW_MS", label: "Cửa sổ đếm (ms)", hint: "900000 ms = 15 phút" },
      { key: "SECURITY_AUTH_BLOCK_MS", label: "Thời gian khóa (ms)", hint: "900000 ms = 15 phút" },
    ],
  },
  {
    title: "Giới hạn truy cập API (Rate limit)",
    desc: "Chặn IP gửi yêu cầu quá dồn dập lên máy chủ.",
    toggleKey: "SECURITY_ENABLE_GLOBAL_RATE_LIMIT",
    toggleLabel: "Bật giới hạn API",
    fields: [
      { key: "SECURITY_GLOBAL_API_MAX_REQUESTS", label: "Lượt gọi tối đa / IP", hint: "VD: 240 lượt" },
      { key: "SECURITY_GLOBAL_API_WINDOW_MS", label: "Cửa sổ thời gian (ms)", hint: "60000 ms = 1 phút" },
    ],
  },
  {
    title: "Giới hạn dung lượng dữ liệu & tải lên",
    desc: "Ngăn gửi tệp hoặc dữ liệu quá lớn làm quá tải máy chủ.",
    fields: [
      { key: "SECURITY_PRODUCT_UPLOAD_MAX_MB", label: "Ảnh sản phẩm (MB)", hint: "Dung lượng tối đa" },
      { key: "SECURITY_BANNER_UPLOAD_MAX_MB", label: "Ảnh Banner (MB)", hint: "Dung lượng tối đa" },
      { key: "SECURITY_DOCUMENT_UPLOAD_MAX_MB", label: "Tài liệu (MB)", hint: "Dung lượng tối đa" },
      { key: "SECURITY_DEFAULT_JSON_LIMIT_KB", label: "Dữ liệu JSON (KB)", hint: "Payload tối đa" },
      { key: "SECURITY_DEFAULT_URLENCODED_LIMIT_KB", label: "Form Data (KB)", hint: "Biểu mẫu tối đa" },
      { key: "SECURITY_MAX_QUERY_LENGTH", label: "Độ dài URL query", hint: "Số ký tự tối đa" },
    ],
  },
];

const SEVERITY_BADGE: Record<string, string> = {
  critical: "bg-rose-100 text-rose-700 border-rose-200",
  high: "bg-orange-100 text-orange-700 border-orange-200",
  medium: "bg-amber-100 text-amber-800 border-amber-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS_BADGE: Record<string, string> = {
  open: "bg-rose-50 text-rose-700",
  accepted: "bg-amber-50 text-amber-700",
  remediated: "bg-emerald-50 text-emerald-700",
};

export default function SecurityCenterPanel() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<SecurityTab>("policies");
  const [findingNotes, setFindingNotes] = useState<Record<number, string>>({});
  const [policyDraft, setPolicyDraft] = useState<Record<string, string>>({});
  const [savedMsg, setSavedMsg] = useState("");
  const [unblockMsg, setUnblockMsg] = useState("");

  const overviewQuery = useQuery({ queryKey: ["security-overview"], queryFn: getSecurityOverview });
  const policiesQuery = useQuery({ queryKey: ["security-policies"], queryFn: getSecurityPolicies });
  const blockedQuery = useQuery({ queryKey: ["security-blocked"], queryFn: getSecurityBlocked, refetchInterval: 15_000 });
  const adminIpsQuery = useQuery({ queryKey: ["security-admin-ips"], queryFn: getSecurityAdminIps, refetchInterval: 30_000 });
  const activityQuery = useQuery({ queryKey: ["security-activity"], queryFn: () => getSecurityActivity(25) });
  const findingsQuery = useQuery({ queryKey: ["security-findings"], queryFn: getSecurityFindings });

  const removeIpMutation = useMutation({
    mutationFn: (ip?: string) => removeSecurityAdminIp(ip),
    onSuccess: async (_data, ip) => {
      setUnblockMsg(ip ? `Đã xóa IP quản trị ${ip}.` : "Đã xóa toàn bộ IP quản trị đang lưu.");
      await qc.invalidateQueries({ queryKey: ["security-admin-ips"] });
      setTimeout(() => setUnblockMsg(""), 4000);
    },
  });

  const unblockMutation = useMutation({
    mutationFn: unblockSecurityEntry,
    onSuccess: async (data) => {
      setUnblockMsg(`Đã gỡ chặn cho "${data.key}". Người dùng có thể thử lại ngay.`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["security-blocked"] }),
        qc.invalidateQueries({ queryKey: ["security-activity"] }),
        qc.invalidateQueries({ queryKey: ["security-overview"] }),
      ]);
      setTimeout(() => setUnblockMsg(""), 4000);
    },
  });

  const effectivePolicies = useMemo(
    () => ({ ...(policiesQuery.data || {}), ...policyDraft }),
    [policiesQuery.data, policyDraft],
  );

  const savePolicies = useMutation({
    mutationFn: updateSecurityPolicies,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["security-policies"] }),
        qc.invalidateQueries({ queryKey: ["security-overview"] }),
        qc.invalidateQueries({ queryKey: ["security-admin-ips"] }),
      ]);
      setSavedMsg("Đã lưu chính sách bảo mật.");
    },
    onError: () => setSavedMsg(""),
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
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Đang tải Trung tâm bảo mật...
      </div>
    );
  }

  if (overviewQuery.isError || policiesQuery.isError || activityQuery.isError || findingsQuery.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        Không thể tải Trung tâm bảo mật. Vui lòng kiểm tra quyền hoặc kết nối hệ thống.
      </div>
    );
  }

  const overview = overviewQuery.data!;
  const findings = findingsQuery.data!;
  const blockedList = blockedQuery.data || [];
  const adminIpData = adminIpsQuery.data;
  const adminIpList = adminIpData?.items || [];
  const activity = activityQuery.data!;

  const tabBtn = (tab: SecurityTab, label: string, Icon: typeof Shield, badge?: number) => (
    <button
      type="button"
      onClick={() => setActiveTab(tab)}
      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all ${
        activeTab === tab
          ? "bg-[#1f6a52] text-white shadow-sm"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
      {badge !== undefined && badge > 0 && (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
            activeTab === tab ? "bg-white/20 text-white" : "bg-rose-100 text-rose-700"
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );

  return (
    <div className="space-y-4">
      {/* Compact KPI Row */}
      <section className="grid gap-3 sm:grid-cols-2">
        <article className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Lượt bị chặn (24h)</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{overview.blocked_events_24h}</p>
            <p className="mt-0.5 text-xs text-slate-500">Do vượt giới hạn truy cập / sai mật khẩu</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#1f6a52]">
            <ShieldCheck className="h-6 w-6" />
          </div>
        </article>
        <article className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Cảnh báo chưa xử lý</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{overview.findings_open}</p>
            <p className="mt-0.5 text-xs text-rose-600 font-medium">
              {overview.critical_findings} mục mức nghiêm trọng
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
        </article>
      </section>

      {/* Clean Pill Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {tabBtn("policies", "Chính sách bảo mật", Shield)}
        {tabBtn("activity", "Nhật ký & Gỡ chặn", History, blockedList.length || activity.length)}
        {tabBtn("findings", "Cảnh báo & Audit", AlertTriangle, overview.findings_open)}
      </div>

      {/* Tab 1: Policies */}
      {activeTab === "policies" && (
        <div className="space-y-4">
          {POLICY_GROUPS.map((group) => {
            const toggleOn = group.toggleKey ? effectivePolicies[group.toggleKey] !== "false" : true;
            return (
              <section key={group.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{group.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{group.desc}</p>
                  </div>
                  {group.toggleKey && (
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={toggleOn}
                        onChange={(e) => {
                          setSavedMsg("");
                          setPolicyDraft((prev) => ({
                            ...prev,
                            [group.toggleKey!]: e.target.checked ? "true" : "false",
                          }));
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-[#1f6a52] accent-[#1f6a52]"
                      />
                      {group.toggleLabel}
                    </label>
                  )}
                </div>
                <div className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${!toggleOn ? "opacity-50" : ""}`}>
                  {group.fields.map((field) => (
                    <label key={field.key} className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700">{field.label}</span>
                      <input
                        type="number"
                        min={0}
                        value={effectivePolicies[field.key] ?? ""}
                        onChange={(e) => {
                          setSavedMsg("");
                          setPolicyDraft((prev) => ({ ...prev, [field.key]: e.target.value }));
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-[#1f6a52] focus:bg-white"
                      />
                      <span className="block text-[11px] text-slate-400">{field.hint}</span>
                    </label>
                  ))}
                </div>
              </section>
            );
          })}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={savePolicies.isPending}
              onClick={() => savePolicies.mutate(effectivePolicies)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1f6a52] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#16513e] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savePolicies.isPending ? "Đang lưu..." : "Lưu chính sách"}
            </button>
            {savedMsg && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {savedMsg}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Blocked Accounts & Threat Activity */}
      {activeTab === "activity" && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Đang bị chặn hiện tại ({blockedList.length})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Xem tài khoản/IP đang bị khóa tạm thời và gỡ chặn khi đã xác minh an toàn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => blockedQuery.refetch()}
                disabled={blockedQuery.isFetching}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${blockedQuery.isFetching ? "animate-spin" : ""}`} />
                Làm mới
              </button>
            </div>

            {unblockMsg && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{unblockMsg}</span>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="px-3 py-2.5">Tài khoản / Định danh</th>
                    <th className="px-3 py-2.5">IP</th>
                    <th className="px-3 py-2.5">Phạm vi</th>
                    <th className="px-3 py-2.5">Số lần thử</th>
                    <th className="px-3 py-2.5">Còn lại</th>
                    <th className="px-3 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {blockedList.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-bold text-slate-900">{entry.identifier}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">{entry.ip_address}</td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                          {SCOPE_LABELS[entry.scope] || entry.scope}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {entry.fail_count > 0 ? `${entry.fail_count} lần sai` : `${entry.request_count} lượt`}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-rose-600">
                        {formatRemaining(entry.remaining_seconds)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={unblockMutation.isPending}
                          onClick={() => unblockMutation.mutate(entry.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1f6a52] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#16513e] disabled:opacity-50"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          Gỡ chặn
                        </button>
                      </td>
                    </tr>
                  ))}
                  {blockedList.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                        Hiện không có tài khoản hoặc IP nào đang bị chặn.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  IP quản trị đang ghi nhận ({adminIpList.length}/{adminIpData?.max_ips ?? 3})
                  {!adminIpData?.enabled && (
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                      Đang tắt giới hạn
                    </span>
                  )}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Xóa bớt IP cũ nếu nhân viên đổi mạng Wi-Fi/4G và bị báo vượt giới hạn truy cập.
                </p>
              </div>
              {adminIpList.length > 0 && (
                <button
                  type="button"
                  disabled={removeIpMutation.isPending}
                  onClick={() => removeIpMutation.mutate(undefined)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa tất cả
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="px-3 py-2.5">Địa chỉ IP</th>
                    <th className="px-3 py-2.5">Tài khoản gần nhất</th>
                    <th className="px-3 py-2.5">Lần truy cập cuối</th>
                    <th className="px-3 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminIpList.map((item) => (
                    <tr key={item.ip} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-800">{item.ip}</td>
                      <td className="px-3 py-2.5 text-slate-600">{item.identifier || "-"}</td>
                      <td className="px-3 py-2.5 text-slate-500">
                        {item.last_seen_at ? new Date(item.last_seen_at).toLocaleString("vi-VN") : "-"}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={removeIpMutation.isPending}
                          onClick={() => removeIpMutation.mutate(item.ip)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa IP
                        </button>
                      </td>
                    </tr>
                  ))}
                  {adminIpList.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-5 text-center text-slate-400">
                        Chưa ghi nhận IP quản trị nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3">
              <h3 className="text-sm font-bold text-slate-900">Nhật ký hoạt động đe dọa &amp; chặn truy cập</h3>
              <p className="mt-0.5 text-xs text-slate-500">Các lần đăng nhập sai, khóa tạm thời, chặn API và lịch sử gỡ chặn.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="px-3 py-2.5">Thời gian</th>
                    <th className="px-3 py-2.5">Sự kiện</th>
                    <th className="px-3 py-2.5">Route</th>
                    <th className="px-3 py-2.5">IP / Định danh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activity.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 text-slate-500">{new Date(item.occurred_at).toLocaleString("vi-VN")}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-800">{item.event_type}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">{item.route || "-"}</td>
                      <td className="px-3 py-2.5 text-slate-500">{item.ip_address || "-"} / {item.identifier || "-"}</td>
                    </tr>
                  ))}
                  {activity.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                        Không có nhật ký đe dọa nào gần đây.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Tab 3: Audit Findings */}
      {activeTab === "findings" && (
        <section className="space-y-3">
          {findings.map((finding) => (
            <article key={finding.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{finding.title}</h4>
                  <p className="mt-1 text-xs text-slate-600">{finding.summary}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${SEVERITY_BADGE[finding.severity] || SEVERITY_BADGE.low}`}>
                    {finding.severity}
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[finding.status] || "bg-slate-100 text-slate-600"}`}>
                    {finding.status}
                  </span>
                </div>
              </div>
              {finding.recommendation && (
                <p className="mt-2.5 rounded-xl border border-amber-100 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                  <strong>Khuyến nghị:</strong> {finding.recommendation}
                </p>
              )}
              <div className="mt-3 grid gap-2 md:grid-cols-[190px_1fr_auto]">
                <select
                  value={finding.status}
                  onChange={(e) =>
                    updateFindingMutation.mutate({
                      id: finding.id,
                      status: e.target.value,
                      resolved_note: findingNotes[finding.id] || finding.resolved_note || "",
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#1f6a52]"
                >
                  <option value="open">Đang mở</option>
                  <option value="accepted">Chấp nhận rủi ro</option>
                  <option value="remediated">Đã khắc phục</option>
                </select>
                <input
                  value={findingNotes[finding.id] ?? finding.resolved_note ?? ""}
                  onChange={(e) => setFindingNotes((prev) => ({ ...prev, [finding.id]: e.target.value }))}
                  placeholder="Ghi chú xử lý..."
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#1f6a52]"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateFindingMutation.mutate({
                      id: finding.id,
                      status: finding.status,
                      resolved_note: findingNotes[finding.id] ?? finding.resolved_note ?? "",
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cập nhật
                </button>
              </div>
            </article>
          ))}
          {findings.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white py-8 text-center text-sm text-slate-400">
              Không có ghi nhận lỗ hổng nào.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
