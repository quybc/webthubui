import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types";
import type {
  ZnsAutomation,
  ZnsCampaign,
  ZnsCampaignDraftPayload,
  ZnsDashboardStats,
  ZnsMessage,
  ZnsMessageFilters,
  ZnsMessageStatus,
  ZnsMessageType,
  ZnsSettings,
  ZnsTemplate,
  ZnsTemplateStatus,
  ZnsTemplateTestPayload,
} from "../types/zns.types";
import type { AutomationFormSubmitValues, ZnsSettingsSubmitValues } from "../schemas/zns.schemas";

type UnknownRecord = Record<string, unknown>;

const unwrap = <T,>(payload: ApiResponse<T>): T => {
  if (!payload.success) throw new Error(payload.message);
  return payload.data;
};

const asRecord = (value: unknown): UnknownRecord =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as UnknownRecord) : {};

const asString = (value: unknown, fallback = "") => (value == null ? fallback : String(value));
const asNumber = (value: unknown, fallback = 0) => {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
};

const normalizeText = (value: unknown) =>
  asString(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

const parseJsonRecord = (value: string): Record<string, string> => {
  try {
    const parsed = JSON.parse(value || "{}");
    return asRecord(parsed) as Record<string, string>;
  } catch {
    return {};
  }
};

export const maskPhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 7) return "***";
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
};

export const sanitizeZnsVariables = (variables: Record<string, unknown>) => {
  const blocked = /(otp|one_time|password|passcode|verification|ma_xac_thuc|code)/i;
  return Object.fromEntries(
    Object.entries(variables).map(([key, value]) => [
      key,
      blocked.test(key) ? "******" : (value as string | number | boolean | null),
    ]),
  );
};

const normalizeStatus = (status: unknown): ZnsMessageStatus => {
  const raw = asString(status).toLowerCase();
  if (["success", "sent", "delivered", "done"].includes(raw)) return "success";
  if (["failed", "error", "blocked"].includes(raw)) return "failed";
  if (["queued", "pending"].includes(raw)) return "queued";
  if (["cancelled", "canceled"].includes(raw)) return "cancelled";
  return "processing";
};

const normalizeType = (value: unknown): ZnsMessageType => {
  const raw = normalizeText(value);
  if (raw.includes("otp") || raw.includes("password") || raw.includes("mat khau")) return "otp";
  if (raw.includes("voucher")) return "voucher";
  if (raw.includes("campaign") || raw.includes("chien dich")) return "campaign";
  if (raw.includes("point") || raw.includes("loyalty") || raw.includes("diem") || raw.includes("tich luy")) return "loyalty";
  return "order";
};

const normalizeTemplateStatus = (value: unknown): ZnsTemplateStatus => {
  const raw = normalizeText(value);
  const numeric = Number(value);
  if (["approved", "approve", "enabled", "enable", "active", "success", "valid", "da duyet"].includes(raw)) return "approved";
  if ([1, 2].includes(numeric)) return "approved";
  if (raw.includes("reject") || raw.includes("tu choi") || raw.includes("fail")) return "rejected";
  if (raw.includes("lock") || raw.includes("khoa") || raw.includes("block")) return "locked";
  if (raw.includes("draft") || raw.includes("nhap")) return "draft";
  return "pending";
};

const extractTemplateVariables = (row: UnknownRecord) => {
  const raw = asRecord(row.raw);
  const candidates = [
    row.variables,
    row.params,
    row.list_params,
    row.listParams,
    row.template_params,
    row.templateParams,
    row.template_data,
    row.templateData,
    raw.variables,
    raw.params,
    raw.list_params,
    raw.listParams,
    raw.template_params,
    raw.templateParams,
    raw.template_data,
    raw.templateData,
  ];
  const names = new Set<string>();
  const addName = (value: unknown) => {
    if (!value) return;
    const record = asRecord(value);
    const rawName = typeof value === "string"
      ? value
      : record.name || record.key || record.param_name || record.paramName || record.variable || record.field || "";
    const name = asString(rawName).replace(/[{}]/g, "").trim();
    if (name) names.add(name);
  };

  candidates.forEach((candidate) => {
    if (Array.isArray(candidate)) {
      candidate.forEach(addName);
      return;
    }
    const record = asRecord(candidate);
    Object.keys(record).forEach(addName);
  });

  [row.preview, row.previewText, row.content, raw.preview, raw.content, raw.template_preview, raw.template_content].forEach((text) => {
    asString(text).replace(/{{\s*([^}]+)\s*}}/g, (_, name) => {
      addName(name);
      return "";
    });
  });

  return Array.from(names);
};

const demoMessages: ZnsMessage[] = [
  {
    id: "msg-1",
    time: "2026-07-30T10:15:00+07:00",
    phoneMasked: "082****488",
    type: "otp",
    templateId: "615725",
    templateName: "OTP quen mat khau",
    source: "automation",
    status: "success",
    requestId: "req_otp_001",
    messageId: "zns_001",
    variables: { otp_code: "******", expiry_minutes: 5 },
    retryCount: 0,
    timeline: [
      { time: "2026-07-30T10:15:00+07:00", title: "Tao yeu cau", status: "queued" },
      { time: "2026-07-30T10:15:01+07:00", title: "Zalo tiep nhan", status: "processing" },
      { time: "2026-07-30T10:15:03+07:00", title: "Gui thanh cong", status: "success" },
    ],
  },
  {
    id: "msg-2",
    time: "2026-07-30T09:55:00+07:00",
    phoneMasked: "090****111",
    type: "loyalty",
    templateId: "605774",
    templateName: "Tich luy diem thuong",
    source: "automation",
    status: "failed",
    requestId: "req_point_010",
    messageId: "zns_010",
    variables: { customer_name: "Khach hang", point: 30, total_point: 120 },
    errorCode: "TOKEN_EXPIRED",
    retryCount: 2,
    timeline: [
      { time: "2026-07-30T09:55:00+07:00", title: "Tao yeu cau", status: "queued" },
      { time: "2026-07-30T09:55:01+07:00", title: "Gui that bai", status: "failed", detail: "TOKEN_EXPIRED" },
    ],
  },
];

const demoDashboard: ZnsDashboardStats = {
  totalSent: 278,
  success: 242,
  failed: 18,
  processing: 18,
  successRate: 87.1,
  totalCost: 41700,
  daily: [
    { date: "24/07", total: 28, success: 25, failed: 1, processing: 2 },
    { date: "25/07", total: 34, success: 30, failed: 2, processing: 2 },
    { date: "26/07", total: 39, success: 35, failed: 1, processing: 3 },
    { date: "27/07", total: 30, success: 27, failed: 2, processing: 1 },
    { date: "28/07", total: 45, success: 39, failed: 3, processing: 3 },
    { date: "29/07", total: 49, success: 43, failed: 4, processing: 2 },
    { date: "30/07", total: 53, success: 43, failed: 5, processing: 5 },
  ],
  byType: [
    { type: "otp", label: "OTP", sent: 128, success: 121, failed: 3, cost: 12800 },
    { type: "order", label: "Don hang", sent: 54, success: 48, failed: 4, cost: 8100 },
    { type: "voucher", label: "Voucher", sent: 32, success: 25, failed: 5, cost: 6400 },
    { type: "campaign", label: "Chien dich", sent: 64, success: 48, failed: 6, cost: 14400 },
  ],
  recentErrors: [
    {
      id: "err-1",
      time: "2026-07-30T09:55:00+07:00",
      phoneMasked: "090****111",
      type: "loyalty",
      templateId: "605774",
      errorCode: "TOKEN_EXPIRED",
      errorMessage: "Access token da het han",
    },
  ],
};

const demoCampaigns: ZnsCampaign[] = [
  {
    id: "camp-1",
    name: "Voucher sinh nhat thang 7",
    templateId: "605774",
    templateName: "Voucher khach hang",
    status: "scheduled",
    segmentName: "Khach VIP",
    scheduledAt: "2026-07-31T09:00:00+07:00",
    validRecipients: 420,
    duplicateRecipients: 12,
    missingDataRecipients: 18,
    estimatedCost: 84000,
    sent: 0,
    failed: 0,
    createdAt: "2026-07-30T08:30:00+07:00",
  },
];

const demoSettings: ZnsSettings = {
  oaId: "OA dang cau hinh",
  appId: "3297764918569613371",
  tokenMasked: "aM1V...K8Xu",
  refreshTokenMasked: "XhXt...E710K",
  connectionStatus: "connected",
  tokenExpiresAt: "2026-08-29T09:00:00+07:00",
  otpExpiryMinutes: 5,
  otpResendSeconds: 60,
  otpRequestLimit: 5,
  otpMaxWrongAttempts: 5,
  otpFallbackChannel: "manual_cskh",
  retryCount: 2,
  retryDelaySeconds: 60,
  rateLimitPerMinute: 120,
  campaignApprovalRequired: true,
};

const automationLabels: Record<string, string> = {
  forgot_password_otp: "OTP quen mat khau",
  order_success: "Thong bao don hang thanh cong",
  delivery_completed_points: "Giao hang thanh cong va tich diem",
};

const allowedAutomationCodes = new Set(Object.keys(automationLabels));

const mapStats = (payload: unknown): ZnsDashboardStats => {
  const root = asRecord(payload);
  const totals = asRecord(root.totals);
  const totalSent = asNumber(totals.total);
  const success = asNumber(totals.delivered) + asNumber(totals.sent);
  const failed = asNumber(totals.failed) + asNumber(totals.blocked);
  const processing = asNumber(totals.pending);
  const dailyRows = Array.isArray(root.by_day) ? root.by_day : [];
  const byTrigger = asRecord(root.by_trigger);

  return {
    totalSent,
    success,
    failed,
    processing,
    successRate: totalSent ? Number(((success / totalSent) * 100).toFixed(1)) : 0,
    totalCost: totalSent * 150,
    daily: dailyRows.slice(-10).map((item) => {
      const row = asRecord(item);
      return {
        date: asString(row.day).slice(5) || "-",
        total: asNumber(row.count),
        success: normalizeStatus(row.status) === "success" ? asNumber(row.count) : 0,
        failed: normalizeStatus(row.status) === "failed" ? asNumber(row.count) : 0,
        processing: normalizeStatus(row.status) === "processing" ? asNumber(row.count) : 0,
      };
    }),
    byType: Object.entries(byTrigger).map(([key, value]) => {
      const row = asRecord(value);
      const sent = asNumber(row.total);
      return {
        type: normalizeType(key),
        label: key,
        sent,
        success: asNumber(row.delivered) + asNumber(row.sent),
        failed: asNumber(row.failed) + asNumber(row.blocked),
        cost: sent * 150,
      };
    }),
    recentErrors: (Array.isArray(root.recent_failures) ? root.recent_failures : []).map((item, index) => {
      const row = asRecord(item);
      return {
        id: asString(row.id, `err-${index}`),
        time: asString(row.created_at || row.time),
        phoneMasked: maskPhone(asString(row.phone || row.recipient_phone)),
        type: normalizeType(row.trigger_code || row.type),
        templateId: asString(row.template_id || row.zalo_template_id),
        errorCode: asString(row.error_code || row.status, "FAILED"),
        errorMessage: asString(row.error_message || row.message, "Gui ZNS that bai"),
      };
    }),
  };
};

const mapAutomation = (item: unknown, index: number): ZnsAutomation => {
  const row = asRecord(item);
  const eventCode = asString(row.code || row.event_code, "event_code");
  const templateId = asString(row.zalo_template_id || row.template_id);
  return {
    id: asString(row.id || row.code, `automation-${index}`),
    name: automationLabels[eventCode] || asString(row.name, "Luong ZNS"),
    eventCode,
    templateId,
    templateName: asString(row.template_name || row.name, "Template ZNS"),
    status: row.is_active === false ? "paused" : "active",
    sentCount: asNumber(row.sent_count),
    variableMapping: asRecord(row.variable_mapping) as Record<string, string>,
    enabled: row.is_active !== false,
    delaySeconds: asNumber(row.delay_seconds),
    retryCount: asNumber(row.retry_count, 1),
    fallbackChannel: "manual_cskh",
    updatedAt: asString(row.updated_at || row.created_at),
  };
};

const mapTemplate = (item: unknown, index: number): ZnsTemplate => {
  const row = asRecord(item);
  const raw = asRecord(row.raw);
  const templateId = asString(row.templateId || row.template_id || row.id, `tpl-${index}`);
  const variables = extractTemplateVariables(row);
  const name = asString(row.templateName || row.template_name || row.name || raw.templateName || raw.template_name || raw.name, "Template ZNS");

  return {
    id: templateId,
    templateId,
    name,
    type: normalizeType(`${row.category || row.type || ""} ${name}`),
    status: normalizeTemplateStatus(row.status || row.rawStatus || raw.status || raw.template_status || "pending"),
    variables,
    usedByCount: asNumber(row.used_by_count),
    lastSyncedAt: asString(row.lastSyncedAt || row.last_synced_at || new Date().toISOString()),
    previewText: asString(row.preview || row.previewText || row.content || raw.preview || raw.content, "Noi dung mau da duyet tren Zalo."),
  };
};

const mapMessage = (item: unknown, index: number): ZnsMessage => {
  const row = asRecord(item);
  const status = normalizeStatus(row.status);
  const variables = sanitizeZnsVariables(asRecord(row.payload || row.variables || row.template_data));
  const time = asString(row.created_at || row.time || row.sent_at || new Date().toISOString());

  return {
    id: asString(row.id, `message-${index}`),
    time,
    phoneMasked: maskPhone(asString(row.phone || row.recipient_phone || row.to)),
    type: normalizeType(row.trigger_code || row.type || row.source),
    templateId: asString(row.template_id || row.zalo_template_id),
    templateName: asString(row.template_name || row.trigger_code, "Template ZNS"),
    source: asString(row.source).includes("campaign") ? "campaign" : "automation",
    status,
    requestId: asString(row.tracking_id || row.request_id, `req-${index}`),
    messageId: asString(row.msg_id || row.message_id),
    variables,
    errorCode: asString(row.error_code || (status === "failed" ? row.status : "")),
    retryCount: asNumber(row.retry_count),
    campaignName: asString(row.campaign_name),
    timeline: [
      { time, title: "Tao yeu cau", status: "queued" },
      { time, title: status === "failed" ? "Gui that bai" : "Cap nhat trang thai", status },
    ],
  };
};

export const getZnsDashboard = async (): Promise<ZnsDashboardStats> => {
  try {
    const res = await api.get<ApiResponse<unknown>>("/api/admin/zalo/stats");
    return mapStats(unwrap(res.data));
  } catch {
    return demoDashboard;
  }
};

export const getZnsAutomations = async (): Promise<ZnsAutomation[]> => {
  const [bindingRes, templates] = await Promise.all([
    api.get<ApiResponse<unknown[]>>("/api/admin/zalo/template-bindings"),
    getZnsTemplates(),
  ]);
  const approvedTemplateIds = new Set(
    templates
      .filter((template) => template.status === "approved")
      .map((template) => template.templateId),
  );

  return unwrap(bindingRes.data)
    .map(mapAutomation)
    .filter((item) => allowedAutomationCodes.has(item.eventCode))
    .filter((item) => item.templateId && approvedTemplateIds.has(item.templateId));
};

export const saveZnsAutomation = async (payload: AutomationFormSubmitValues): Promise<ZnsAutomation> => {
  const res = await api.post<ApiResponse<unknown>>("/api/admin/zalo/template-bindings", {
    code: payload.eventCode,
    name: payload.name,
    category: "transactional",
    zalo_template_id: payload.templateId,
    variable_mapping: parseJsonRecord(payload.variableMappingText),
    is_active: payload.enabled,
    is_auto_enabled: payload.enabled,
    delay_seconds: payload.delaySeconds,
    retry_count: payload.retryCount,
    fallback_channel: payload.fallbackChannel,
  });
  return mapAutomation(unwrap(res.data), 0);
};

export const getZnsTemplates = async (): Promise<ZnsTemplate[]> => {
  const res = await api.get<ApiResponse<unknown[]>>("/api/admin/settings/zalo-templates", {
    params: { sync: Date.now() },
  });
  return unwrap(res.data).map(mapTemplate);
};

export const syncZnsTemplates = async (): Promise<ZnsTemplate[]> => getZnsTemplates();

export const sendZnsTemplateTest = async (payload: ZnsTemplateTestPayload): Promise<{ message: string; requestId?: string }> => {
  const res = await api.post<ApiResponse<unknown>>("/api/admin/zalo/test-template", {
    phone: payload.phone,
    template_id: payload.templateId,
    payload: payload.variables,
    mode: "development",
  });
  const data = asRecord(unwrap(res.data));
  return { message: asString(data.message, "Da gui tin test"), requestId: asString(data.tracking_id || data.request_id) };
};

export const getZnsMessages = async (filters: ZnsMessageFilters = {}): Promise<ZnsMessage[]> => {
  try {
    const res = await api.get<ApiResponse<unknown[]>>("/api/admin/zalo/logs", {
      params: {
        search: filters.phone,
        trigger_code: filters.campaign,
        status: filters.status,
        date_from: filters.dateFrom,
        date_to: filters.dateTo,
        template_id: filters.templateId,
        limit: 50,
      },
    });
    return unwrap(res.data).map(mapMessage);
  } catch {
    return demoMessages;
  }
};

export const getZnsCampaigns = async (): Promise<ZnsCampaign[]> => {
  try {
    const res = await api.get<ApiResponse<{ campaign_runs?: unknown[] }>>("/api/admin/zalo/activity", { params: { limit: 30 } });
    const rows = unwrap(res.data).campaign_runs || [];
    return rows.map((item, index) => {
      const row = asRecord(item);
      return {
        id: asString(row.id, `campaign-${index}`),
        name: asString(row.name || row.campaign_name, "Chien dich ZNS"),
        templateId: asString(row.template_id || row.zalo_template_id),
        templateName: asString(row.template_name || row.binding_code, "Template ZNS"),
        status: "completed",
        segmentName: asString(row.segment_name || row.target, "Khach hang"),
        validRecipients: asNumber(row.total),
        duplicateRecipients: 0,
        missingDataRecipients: asNumber(row.fail_count),
        estimatedCost: asNumber(row.total) * 150,
        sent: asNumber(row.success_count),
        failed: asNumber(row.fail_count),
        createdAt: asString(row.created_at || new Date().toISOString()),
      };
    });
  } catch {
    return demoCampaigns;
  }
};

export const createZnsCampaign = async (payload: ZnsCampaignDraftPayload): Promise<ZnsCampaign> => {
  const res = await api.post<ApiResponse<unknown>>("/api/admin/zalo/send-campaign", {
    name: payload.name,
    binding_code: payload.templateId,
    filters: { segment: payload.segment },
    runtime_context: payload.variableMapping,
    dry_run: true,
  });
  const data = asRecord(unwrap(res.data));
  return {
    id: asString(data.id || data.request_id, `campaign-${Date.now()}`),
    name: payload.name,
    templateId: payload.templateId,
    templateName: payload.templateId,
    status: payload.scheduledAt ? "scheduled" : "pending_approval",
    segmentName: payload.segment,
    scheduledAt: payload.scheduledAt,
    validRecipients: asNumber(data.total),
    duplicateRecipients: 0,
    missingDataRecipients: asNumber(data.failCount),
    estimatedCost: asNumber(data.total) * 150,
    sent: asNumber(data.successCount),
    failed: asNumber(data.failCount),
    createdAt: new Date().toISOString(),
  };
};

export const updateZnsCampaignStatus = async (id: string, action: "pause" | "resume" | "cancel") => {
  try {
    const res = await api.post<ApiResponse<{ id: string }>>(`/api/admin/zns/campaigns/${id}/${action}`);
    return unwrap(res.data);
  } catch {
    return { id };
  }
};

export const exportZnsCampaign = async (id: string) => {
  try {
    const res = await api.get<Blob>(`/api/admin/zns/campaigns/${id}/export`, { responseType: "blob" });
    return res.data;
  } catch {
    return new Blob(["campaign_id,status\n" + `${id},export_pending\n`], {
      type: "text/csv;charset=utf-8",
    });
  }
};

export const getZnsSettings = async (): Promise<ZnsSettings> => {
  try {
    const res = await api.get<ApiResponse<unknown>>("/api/admin/zalo/setup-overview");
    const data = asRecord(unwrap(res.data));
    const connection = asRecord(data.connection);
    const secrets = asRecord(data.secrets);
    const accessToken = asRecord(secrets.access_token);
    const refreshToken = asRecord(secrets.refresh_token);
    return {
      ...demoSettings,
      oaId: asString(connection.oa_id || data.oa_id, demoSettings.oaId),
      appId: asString(connection.app_id || data.app_id, demoSettings.appId),
      tokenMasked: asString(accessToken.masked_value, demoSettings.tokenMasked),
      refreshTokenMasked: asString(refreshToken.masked_value, demoSettings.refreshTokenMasked),
      connectionStatus: connection.is_ready === false ? "missing" : "connected",
      tokenExpiresAt: asString(accessToken.expires_at, demoSettings.tokenExpiresAt),
    };
  } catch {
    return demoSettings;
  }
};

export const saveZnsSettings = async (payload: ZnsSettingsSubmitValues): Promise<ZnsSettings> => {
  await api.put<ApiResponse<unknown>>("/api/admin/zalo/secrets", {
    access_token: payload.accessToken || undefined,
    refresh_token: payload.refreshToken || undefined,
  });
  await api.put<ApiResponse<unknown>>("/api/admin/settings", {
    ZALO_OA_ID: payload.oaId || "",
    ZALO_APP_ID: payload.appId || "",
    ZNS_OTP_EXPIRY_MINUTES: String(payload.otpExpiryMinutes),
    ZNS_OTP_RESEND_SECONDS: String(payload.otpResendSeconds),
    ZNS_OTP_REQUEST_LIMIT: String(payload.otpRequestLimit),
    ZNS_OTP_MAX_WRONG_ATTEMPTS: String(payload.otpMaxWrongAttempts),
    ZNS_OTP_FALLBACK_CHANNEL: payload.otpFallbackChannel,
    ZNS_RETRY_COUNT: String(payload.retryCount),
    ZNS_RETRY_DELAY_SECONDS: String(payload.retryDelaySeconds),
    ZNS_RATE_LIMIT_PER_MINUTE: String(payload.rateLimitPerMinute),
    ZNS_CAMPAIGN_APPROVAL_REQUIRED: String(payload.campaignApprovalRequired),
  });
  return getZnsSettings();
};
