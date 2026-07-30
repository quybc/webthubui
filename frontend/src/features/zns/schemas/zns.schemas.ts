import { z } from "zod";

const jsonRecordSchema = z.string().refine((value) => {
  try {
    const parsed = JSON.parse(value || "{}");
    return Boolean(parsed) && typeof parsed === "object" && !Array.isArray(parsed);
  } catch {
    return false;
  }
}, "JSON object khong hop le");

export const automationFormSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Nhap ten luong"),
  eventCode: z.string().min(2, "Nhap event code"),
  templateId: z.string().min(2, "Chon template"),
  enabled: z.boolean(),
  delaySeconds: z.coerce.number().int().min(0).max(86400),
  retryCount: z.coerce.number().int().min(0).max(5),
  fallbackChannel: z.enum(["none", "manual_cskh", "email", "sms"]),
  variableMappingText: jsonRecordSchema,
});

export const templateTestSchema = z.object({
  phone: z.string().min(8, "Nhap so dien thoai test"),
  templateId: z.string().min(2, "Chon template"),
  variablesText: jsonRecordSchema,
});

export const messageFilterSchema = z.object({
  phone: z.string().optional(),
  templateId: z.string().optional(),
  status: z.string().optional(),
  campaign: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const campaignWizardSchema = z.object({
  name: z.string().min(2, "Nhap ten chien dich"),
  templateId: z.string().min(2, "Chon template"),
  segment: z.string().min(2, "Chon phan khuc"),
  variableMappingText: jsonRecordSchema,
  testPhone: z.string().optional(),
  scheduledAt: z.string().optional(),
});

export const znsSettingsSchema = z.object({
  oaId: z.string().optional(),
  appId: z.string().optional(),
  accessToken: z.string().optional(),
  refreshToken: z.string().optional(),
  otpExpiryMinutes: z.coerce.number().int().min(1).max(30),
  otpResendSeconds: z.coerce.number().int().min(30).max(600),
  otpRequestLimit: z.coerce.number().int().min(1).max(20),
  otpMaxWrongAttempts: z.coerce.number().int().min(1).max(10),
  otpFallbackChannel: z.enum(["none", "manual_cskh", "email", "sms"]),
  retryCount: z.coerce.number().int().min(0).max(5),
  retryDelaySeconds: z.coerce.number().int().min(0).max(3600),
  rateLimitPerMinute: z.coerce.number().int().min(1).max(10000),
  campaignApprovalRequired: z.boolean(),
});

export type AutomationFormValues = z.input<typeof automationFormSchema>;
export type AutomationFormSubmitValues = z.output<typeof automationFormSchema>;
export type TemplateTestFormValues = z.input<typeof templateTestSchema>;
export type TemplateTestSubmitValues = z.output<typeof templateTestSchema>;
export type MessageFilterValues = z.input<typeof messageFilterSchema>;
export type CampaignWizardValues = z.input<typeof campaignWizardSchema>;
export type CampaignWizardSubmitValues = z.output<typeof campaignWizardSchema>;
export type ZnsSettingsFormValues = z.input<typeof znsSettingsSchema>;
export type ZnsSettingsSubmitValues = z.output<typeof znsSettingsSchema>;
