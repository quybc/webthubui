export type ZnsMessageStatus = "success" | "failed" | "processing" | "queued" | "cancelled";
export type ZnsTemplateStatus = "approved" | "pending" | "rejected" | "locked" | "draft";
export type ZnsAutomationStatus = "active" | "paused" | "draft" | "error";
export type ZnsCampaignStatus =
  | "draft"
  | "pending_approval"
  | "scheduled"
  | "sending"
  | "completed"
  | "paused"
  | "cancelled";
export type ZnsMessageType = "otp" | "order" | "voucher" | "campaign" | "loyalty";

export type ZnsDailyPoint = {
  date: string;
  total: number;
  success: number;
  failed: number;
  processing: number;
};

export type ZnsCategoryStat = {
  type: ZnsMessageType;
  label: string;
  sent: number;
  success: number;
  failed: number;
  cost: number;
};

export type ZnsRecentError = {
  id: string;
  time: string;
  phoneMasked: string;
  type: ZnsMessageType;
  templateId: string;
  errorCode: string;
  errorMessage: string;
};

export type ZnsDashboardStats = {
  totalSent: number;
  success: number;
  failed: number;
  processing: number;
  successRate: number;
  totalCost: number;
  daily: ZnsDailyPoint[];
  byType: ZnsCategoryStat[];
  recentErrors: ZnsRecentError[];
};

export type ZnsAutomation = {
  id: string;
  name: string;
  eventCode: string;
  templateId: string;
  templateName: string;
  status: ZnsAutomationStatus;
  sentCount: number;
  variableMapping: Record<string, string>;
  enabled: boolean;
  delaySeconds: number;
  retryCount: number;
  fallbackChannel: "none" | "manual_cskh" | "email" | "sms";
  updatedAt: string;
};

export type ZnsTemplate = {
  id: string;
  templateId: string;
  name: string;
  type: ZnsMessageType;
  status: ZnsTemplateStatus;
  variables: string[];
  usedByCount: number;
  lastSyncedAt: string;
  previewText: string;
};

export type ZnsTimelineItem = {
  time: string;
  title: string;
  status: ZnsMessageStatus;
  detail?: string;
};

export type ZnsMessage = {
  id: string;
  time: string;
  phoneMasked: string;
  type: ZnsMessageType;
  templateId: string;
  templateName: string;
  source: "automation" | "campaign" | "manual_test" | "system";
  status: ZnsMessageStatus;
  requestId: string;
  messageId?: string;
  variables: Record<string, string | number | boolean | null>;
  errorCode?: string;
  retryCount: number;
  campaignName?: string;
  timeline: ZnsTimelineItem[];
};

export type ZnsMessageFilters = {
  phone?: string;
  templateId?: string;
  status?: string;
  campaign?: string;
  dateFrom?: string;
  dateTo?: string;
};

export type ZnsCampaign = {
  id: string;
  name: string;
  templateId: string;
  templateName: string;
  status: ZnsCampaignStatus;
  segmentName: string;
  scheduledAt?: string;
  validRecipients: number;
  duplicateRecipients: number;
  missingDataRecipients: number;
  estimatedCost: number;
  sent: number;
  failed: number;
  createdAt: string;
};

export type ZnsSettings = {
  oaId: string;
  appId: string;
  tokenMasked: string;
  refreshTokenMasked: string;
  connectionStatus: "connected" | "expired" | "missing" | "error";
  tokenExpiresAt?: string;
  otpExpiryMinutes: number;
  otpResendSeconds: number;
  otpRequestLimit: number;
  otpMaxWrongAttempts: number;
  otpFallbackChannel: "none" | "manual_cskh" | "email" | "sms";
  retryCount: number;
  retryDelaySeconds: number;
  rateLimitPerMinute: number;
  campaignApprovalRequired: boolean;
};

export type ZnsTemplateTestPayload = {
  phone: string;
  templateId: string;
  variables: Record<string, string>;
};

export type ZnsCampaignDraftPayload = {
  name: string;
  templateId: string;
  segment: string;
  variableMapping: Record<string, string>;
  testPhone?: string;
  scheduledAt?: string;
};
