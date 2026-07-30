"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createZnsCampaign,
  exportZnsCampaign,
  getZnsAutomations,
  getZnsCampaigns,
  getZnsDashboard,
  getZnsMessages,
  getZnsSettings,
  getZnsTemplates,
  saveZnsAutomation,
  saveZnsSettings,
  sendZnsTemplateTest,
  syncZnsTemplates,
  updateZnsCampaignStatus,
} from "../api/zns.api";
import type { ZnsMessageFilters } from "../types/zns.types";

export const znsKeys = {
  dashboard: ["zns", "dashboard"] as const,
  automations: ["zns", "automations"] as const,
  templates: ["zns", "templates"] as const,
  messages: (filters: ZnsMessageFilters) => ["zns", "messages", filters] as const,
  campaigns: ["zns", "campaigns"] as const,
  settings: ["zns", "settings"] as const,
};

export const useZnsDashboard = () =>
  useQuery({ queryKey: znsKeys.dashboard, queryFn: getZnsDashboard });

export const useZnsAutomations = () =>
  useQuery({ queryKey: znsKeys.automations, queryFn: getZnsAutomations });

export const useZnsTemplates = () =>
  useQuery({ queryKey: znsKeys.templates, queryFn: getZnsTemplates });

export const useZnsMessages = (filters: ZnsMessageFilters) =>
  useQuery({ queryKey: znsKeys.messages(filters), queryFn: () => getZnsMessages(filters) });

export const useZnsCampaigns = () =>
  useQuery({ queryKey: znsKeys.campaigns, queryFn: getZnsCampaigns });

export const useZnsSettings = () =>
  useQuery({ queryKey: znsKeys.settings, queryFn: getZnsSettings });

export const useSaveZnsAutomation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: saveZnsAutomation,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: znsKeys.automations });
      void qc.invalidateQueries({ queryKey: znsKeys.dashboard });
    },
  });
};

export const useSyncZnsTemplates = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: syncZnsTemplates,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: znsKeys.templates });
    },
  });
};

export const useSendZnsTemplateTest = () =>
  useMutation({ mutationFn: sendZnsTemplateTest });

export const useCreateZnsCampaign = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createZnsCampaign,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: znsKeys.campaigns });
    },
  });
};

export const useZnsCampaignAction = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "pause" | "resume" | "cancel" }) =>
      updateZnsCampaignStatus(id, action),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: znsKeys.campaigns });
    },
  });
};

export const useExportZnsCampaign = () =>
  useMutation({ mutationFn: exportZnsCampaign });

export const useSaveZnsSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: saveZnsSettings,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: znsKeys.settings });
    },
  });
};
