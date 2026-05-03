// =============================================================================
// TanStack Query Data Hooks — All API data fetching & mutations
// client/src/hooks/useApi.js
// =============================================================================

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/authStore";

const DEFAULT_FEATURE_FLAGS = {
  concierge_enabled: false,
  self_serve_enabled: true,
};

export function useApi() {
  return api;
}

// =============================================================================
// Dashboard
// =============================================================================

export function useDashboardStats(rangeDays) {
  const params = Number.isInteger(rangeDays) ? { range_days: rangeDays } : undefined;

  return useQuery({
    queryKey: ["dashboard-stats", rangeDays || "month"],
    queryFn: async () => {
      const res = await api.get("/api/dashboard/stats", { params });
      return res.data?.data || {};
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function useFunnelAnalytics(rangeDays) {
  const params = Number.isInteger(rangeDays) ? { range_days: rangeDays } : undefined;

  return useQuery({
    queryKey: ["dashboard-funnel", rangeDays || "month"],
    queryFn: async () => {
      const res = await api.get("/api/dashboard/funnel", { params });
      return res.data?.data || {};
    },
    staleTime: 60_000,
    retry: 1,
  });
}

export function useAiConfidence(period = "30d") {
  return useQuery({
    queryKey: ["dashboard-ai-confidence", period],
    queryFn: async () => {
      const res = await api.get("/api/dashboard/ai-confidence", { params: { period } });
      return res.data || {};
    },
    staleTime: 60_000,
    retry: 1,
  });
}

export function useBotPerformance() {
  return useQuery({
    queryKey: ["dashboard-bot-performance"],
    queryFn: async () => {
      const res = await api.get("/api/dashboard/bot-performance");
      return res.data?.data || [];
    },
    staleTime: 60_000,
    retry: 1,
  });
}

export function useDashboardTimeseries(metric = "conversations", rangeDays = 30) {
  const normalizedMetric = typeof metric === "string" ? metric : "conversations";
  const normalizedRange = Number.isInteger(rangeDays) ? rangeDays : 30;

  return useQuery({
    queryKey: ["dashboard-timeseries", normalizedMetric, normalizedRange],
    queryFn: async () => {
      const res = await api.get("/api/dashboard/timeseries", {
        params: {
          metric: normalizedMetric,
          range_days: normalizedRange,
        },
      });

      return (
        res.data?.data || {
          metric: normalizedMetric,
          range_days: normalizedRange,
          series: [],
        }
      );
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function useRetryHealth(limit = 50) {
  const normalizedLimit = Number.isInteger(limit) ? limit : 50;

  return useQuery({
    queryKey: ["dashboard-retry-health", normalizedLimit],
    queryFn: async () => {
      const res = await api.get("/api/dashboard/retry-health", {
        params: { limit: normalizedLimit },
      });
      return res.data?.data || {};
    },
    staleTime: 15_000,
    retry: 1,
  });
}

export function useLlmUsageSummary(rangeDays = 30) {
  const normalizedRange = Number.isInteger(rangeDays) ? rangeDays : 30;

  return useQuery({
    queryKey: ["dashboard-llm-usage", normalizedRange],
    queryFn: async () => {
      const res = await api.get("/api/dashboard/llm-usage", {
        params: { range_days: normalizedRange },
      });
      return (
        res.data?.data || {
          range_days: normalizedRange,
          totals: {
            requests: 0,
            prompt_tokens: 0,
            completion_tokens: 0,
            total_tokens: 0,
            estimated_cost_usd: 0,
          },
          by_provider: [],
          by_model: [],
          by_operation: [],
          daily: [],
        }
      );
    },
    staleTime: 30_000,
    retry: 1,
  });
}

// =============================================================================
// Workspaces
// =============================================================================

export function useWorkspace() {
  const workspaceId = localStorage.getItem("workspaceId");

  return useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: async () => {
      if (!workspaceId) return null;
      const res = await api.get(`/api/workspaces/${workspaceId}`);
      return res.data?.data || null;
    },
    enabled: !!workspaceId,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useWorkspaceFeatureFlags() {
  const workspaceId = localStorage.getItem("workspaceId");

  return useQuery({
    queryKey: ["workspace-feature-flags", workspaceId],
    queryFn: async () => {
      if (!workspaceId) return DEFAULT_FEATURE_FLAGS;
      const res = await api.get(`/api/workspaces/${workspaceId}/features`);
      return {
        ...DEFAULT_FEATURE_FLAGS,
        ...(res.data?.data?.feature_flags || {}),
      };
    },
    enabled: !!workspaceId,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useUpdateWorkspaceFeatureFlags() {
  const queryClient = useQueryClient();
  const workspaceId = localStorage.getItem("workspaceId");

  return useMutation({
    mutationFn: async (flags) => {
      const res = await api.patch(`/api/workspaces/${workspaceId}/features`, flags);
      return {
        ...DEFAULT_FEATURE_FLAGS,
        ...(res.data?.data?.feature_flags || {}),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-feature-flags"] });
      queryClient.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Workspace feature flags updated.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to update workspace feature flags.");
    },
  });
}

export function useUpdateWorkspace() {
  const queryClient = useQueryClient();
  const workspaceId = localStorage.getItem("workspaceId");

  return useMutation({
    mutationFn: async (updates) => {
      const res = await api.patch(`/api/workspaces/${workspaceId}`, updates);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Workspace updated.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to update workspace.");
    },
  });
}

export function useDeleteWorkspace() {
  return useMutation({
    mutationFn: async (workspaceId) => {
      await api.delete(`/api/workspaces/${workspaceId}`);
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to delete workspace.");
    },
  });
}

export function useWorkspaceMembers() {
  const workspaceId = localStorage.getItem("workspaceId");

  return useQuery({
    queryKey: ["workspace-members", workspaceId],
    queryFn: async () => {
      const res = await api.get(`/api/workspaces/${workspaceId}/members`);
      return res.data?.data || [];
    },
    enabled: !!workspaceId,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useInviteMember() {
  const queryClient = useQueryClient();
  const workspaceId = localStorage.getItem("workspaceId");

  return useMutation({
    mutationFn: async ({ email, role }) => {
      const res = await api.post(`/api/workspaces/${workspaceId}/members`, {
        email,
        role,
      });
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-members"] });
      toast.success("Team member invited!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to invite member.");
    },
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  const workspaceId = localStorage.getItem("workspaceId");

  return useMutation({
    mutationFn: async (memberId) => {
      await api.delete(`/api/workspaces/${workspaceId}/members/${memberId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-members"] });
      toast.success("Member removed from workspace.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to remove member.");
    },
  });
}

export function useUpdateMemberRole() {
  const queryClient = useQueryClient();
  const workspaceId = localStorage.getItem("workspaceId");

  return useMutation({
    mutationFn: async ({ memberId, role }) => {
      await api.patch(`/api/workspaces/${workspaceId}/members/${memberId}`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-members"] });
      toast.success("Member role updated.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to update role.");
    },
  });
}

export function useWorkspaceInvites(enabled = true) {
  const workspaceId = localStorage.getItem("workspaceId");

  return useQuery({
    queryKey: ["workspace-invites", workspaceId],
    queryFn: async () => {
      const res = await api.get(`/api/workspaces/${workspaceId}/invites`);
      return res.data?.data || [];
    },
    enabled: !!workspaceId && enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useCreateWorkspaceInvite() {
  const queryClient = useQueryClient();
  const workspaceId = localStorage.getItem("workspaceId");

  return useMutation({
    mutationFn: async (inviteData) => {
      const res = await api.post(`/api/workspaces/${workspaceId}/invites`, inviteData);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-invites"] });
      toast.success("Invite link generated!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to create invite link.");
    },
  });
}

export function useRevokeWorkspaceInvite() {
  const queryClient = useQueryClient();
  const workspaceId = localStorage.getItem("workspaceId");

  return useMutation({
    mutationFn: async (inviteId) => {
      await api.delete(`/api/workspaces/${workspaceId}/invites/${inviteId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-invites"] });
      toast.success("Invite link revoked.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to revoke invite.");
    },
  });
}

export function useAcceptWorkspaceInvite() {
  return useMutation({
    mutationFn: async (token) => {
      const res = await api.post(`/api/workspaces/invites/${token}/accept`);
      return res.data;
    },
    onSuccess: () => {
      toast.success("Successfully joined workspace!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to join workspace. Link may be expired or invalid.");
    },
  });
}

// =============================================================================
// Bots
// =============================================================================

export function useBots() {
  return useQuery({
    queryKey: ["bots"],
    queryFn: async () => {
      const res = await api.get("/api/bots");
      return res.data?.data || [];
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function useCreateBot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (botData) => {
      const res = await api.post("/api/bots", botData);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bots"] });
      toast.success("AI Agent created successfully!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to create bot.");
    },
  });
}

export function useUpdateBot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }) => {
      const res = await api.patch(`/api/bots/${id}`, updates);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bots"] });
      toast.success("Agent updated.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to update agent.");
    },
  });
}

// =============================================================================
// Conversations
// =============================================================================

export function useConversations(params = {}) {
  const normalized = {
    page: params.page ?? 1,
    limit: params.limit ?? 20,
    ...(params.status ? { status: params.status } : {}),
    ...(params.channel ? { channel: params.channel } : {}),
  };

  return useQuery({
    queryKey: ["conversations", normalized],
    queryFn: async () => {
      const res = await api.get("/api/conversations", { params: normalized });
      return res.data || { conversations: [], total: 0 };
    },
    staleTime: 10_000,
    retry: 1,
  });
}

export function useConversationMessages(conversationId) {
  return useQuery({
    queryKey: ["conversation-messages", conversationId],
    queryFn: async () => {
      const res = await api.get(`/api/conversations/${conversationId}/messages`);
      return res.data || { conversation: null, messages: [] };
    },
    enabled: !!conversationId,
    staleTime: 5_000,
    retry: 1,
  });
}

export function useUpdateConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }) => {
      const res = await api.patch(`/api/conversations/${id}`, { status });
      return res.data?.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({
        queryKey: ["conversation-messages", variables.id],
      });
      const label =
        variables.status === "handed_off"
          ? "Takeover activated"
          : variables.status === "active"
          ? "AI resumed"
          : "Conversation resolved";
      toast.success(label);
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to update conversation.");
    },
  });
}

// =============================================================================
// Leads
// =============================================================================

export function useLeads(params = {}) {
  const enabled = params.enabled ?? true;

  const normalized = {
    page: params.page ?? 1,
    limit: params.limit ?? 25,
    sort: params.sort ?? "created_at",
    order: params.order ?? "desc",
    ...(params.status ? { status: params.status } : {}),
    ...(params.channel ? { channel: params.channel } : {}),
    ...(params.search ? { search: params.search } : {}),
  };

  return useQuery({
    queryKey: ["leads", normalized],
    queryFn: async () => {
      const res = await api.get("/api/leads", { params: normalized });
      return res.data || { data: [], total: 0 };
    },
    enabled,
    staleTime: 15_000,
    retry: 1,
  });
}

export function useUpdateLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }) => {
      const res = await api.patch(`/api/leads/${id}`, updates);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      toast.success("Lead updated.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to update lead.");
    },
  });
}

export function useLeadPipeline() {
  return useQuery({
    queryKey: ["lead-pipeline"],
    queryFn: async () => {
      const res = await api.get("/api/leads/pipeline");
      return res.data?.data || { pipeline: [], total: 0 };
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function useExportLeads() {
  return useMutation({
    mutationFn: async (params = {}) => {
      const res = await api.get("/api/leads/export", {
        params,
        responseType: "blob",
      });
      // Trigger download
      const blob = new Blob([res.data], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `velora_leads_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    },
    onSuccess: () => {
      toast.success("Leads exported successfully!");
    },
    onError: () => {
      toast.error("Failed to export leads.");
    },
  });
}

// =============================================================================
// Knowledge Base
// =============================================================================

export function useKnowledge(botId) {
  return useQuery({
    queryKey: ["knowledge", botId],
    queryFn: async () => {
      const res = await api.get(`/api/knowledge/${botId}`);
      return res.data?.data || [];
    },
    enabled: !!botId,
    staleTime: 15_000,
    retry: 1,
  });
}

export function useUploadKnowledgeFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ botId, file }) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bot_id", botId);

      const res = await api.post("/api/knowledge/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120_000,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      toast.success("Document uploaded and indexed!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Upload failed.");
    },
  });
}

export function useUploadKnowledgeURL() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ botId, url, title }) => {
      const res = await api.post("/api/knowledge/url", {
        bot_id: botId,
        url,
        title,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      toast.success("URL content indexed!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "URL ingestion failed.");
    },
  });
}

export function useUploadKnowledgeFAQ() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ botId, question, answer }) => {
      const res = await api.post("/api/knowledge/faq", {
        bot_id: botId,
        question,
        answer,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      toast.success("FAQ entry added!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to add FAQ.");
    },
  });
}

export function useDeleteKnowledge() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (docId) => {
      await api.delete(`/api/knowledge/${docId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      toast.success("Document deleted.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to delete document.");
    },
  });
}

// =============================================================================
// Integrations (WhatsApp + Slack)
// =============================================================================

export function useIntegrations() {
  return useQuery({
    queryKey: ["integrations"],
    queryFn: async () => {
      const res = await api.get("/api/integrations");
      return res.data?.integrations || [];
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function useConnectWhatsApp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data) => {
      const res = await api.post("/api/integrations/whatsapp/connect", data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("WhatsApp connected!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "WhatsApp connection failed.");
    },
  });
}

export function useDisconnectWhatsApp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (integrationId) => {
      const res = await api.post("/api/integrations/whatsapp/disconnect", {
        integration_id: integrationId,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("WhatsApp disconnected.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Disconnect failed.");
    },
  });
}

export function useConnectInstagram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data) => {
      const res = await api.post("/api/integrations/instagram/connect", data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Instagram connected!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Instagram connection failed.");
    },
  });
}

export function useDisconnectInstagram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (integrationId) => {
      const res = await api.post("/api/integrations/instagram/disconnect", {
        integration_id: integrationId,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Instagram disconnected.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Disconnect failed.");
    },
  });
}

export function useConnectSlack() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data) => {
      const res = await api.post("/api/integrations/slack/connect", data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Slack connected!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Slack connection failed.");
    },
  });
}

export function useDisconnectSlack() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (integrationId) => {
      const res = await api.post("/api/integrations/slack/disconnect", {
        integration_id: integrationId,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Slack disconnected.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Disconnect failed.");
    },
  });
}

export function useTestSlack() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await api.post("/api/integrations/slack/test");
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Test message sent to Slack!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Slack test failed.");
    },
  });
}

export function useTestWhatsApp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ recipient_phone, integration_id }) => {
      const res = await api.post("/api/integrations/whatsapp/test", {
        recipient_phone,
        integration_id,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Test WhatsApp message sent!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "WhatsApp test failed.");
    },
  });
}

export function useTestInstagram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ recipient_id, integration_id }) => {
      const res = await api.post("/api/integrations/instagram/test", {
        recipient_id,
        integration_id,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Test Instagram message sent!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Instagram test failed.");
    },
  });
}

export function useVerifyWidgetInstallation() {
  return useMutation({
    mutationFn: async ({ url, bot_key }) => {
      const res = await api.post("/api/widget/verify-installation", {
        url,
        ...(bot_key ? { bot_key } : {}),
      });
      return res.data;
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Widget installation check failed.");
    },
  });
}

// =============================================================================
// Automation Rules
// =============================================================================

export function useAutomationRules(params = {}) {
  return useQuery({
    queryKey: ["automation-rules", params],
    queryFn: async () => {
      const res = await api.get("/api/automation/rules", { params });
      const payload = res.data || { data: [], total: 0 };
      return {
        ...payload,
        data: (payload.data || []).map((rule) => ({
          ...rule,
          trigger: rule.trigger ?? rule.trigger_type,
        })),
      };
    },
    staleTime: 15_000,
    retry: 1,
  });
}

export function useAutomationRule(ruleId) {
  return useQuery({
    queryKey: ["automation-rule", ruleId],
    queryFn: async () => {
      const res = await api.get(`/api/automation/rules/${ruleId}`);
      return res.data?.data || null;
    },
    enabled: !!ruleId,
    staleTime: 15_000,
    retry: 1,
  });
}

export function useCreateRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ruleData) => {
      const res = await api.post("/api/automation/rules", ruleData);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
      toast.success("Automation rule created!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to create rule.");
    },
  });
}

export function useUpdateRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }) => {
      const res = await api.patch(`/api/automation/rules/${id}`, updates);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
      toast.success("Rule updated.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to update rule.");
    },
  });
}

export function useDeleteRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ruleId) => {
      await api.delete(`/api/automation/rules/${ruleId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
      toast.success("Rule deleted.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to delete rule.");
    },
  });
}

export function useToggleRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ruleId) => {
      const res = await api.patch(`/api/automation/rules/${ruleId}/toggle`);
      return res.data?.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
      toast.success(data?.is_active ? "Rule activated" : "Rule paused");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to toggle rule.");
    },
  });
}

export function useAutomationLogs(params = {}) {
  return useQuery({
    queryKey: ["automation-logs", params],
    queryFn: async () => {
      const res = await api.get("/api/automation/logs", { params });
      const payload = res.data || { data: [], total: 0 };
      return {
        ...payload,
        data: (payload.data || []).map((log) => ({
          ...log,
          trigger: log.trigger ?? log.trigger_type,
          rule_name: log.rule_name ?? log.rules?.name,
        })),
      };
    },
    staleTime: 15_000,
    retry: 1,
  });
}

export function useAutomationStats() {
  return useQuery({
    queryKey: ["automation-stats"],
    queryFn: async () => {
      const res = await api.get("/api/automation/stats");
      const stats = res.data?.data || {};
      return {
        ...stats,
        active_rules: stats?.active_rules ?? stats?.rules?.active ?? 0,
        total_runs: stats?.total_runs ?? stats?.executions?.total ?? 0,
        success_rate: stats?.success_rate ?? stats?.executions?.success_rate ?? 0,
      };
    },
    staleTime: 30_000,
    retry: 1,
  });
}

// =============================================================================
// Billing (Razorpay)
// =============================================================================

export function useCreateOrder() {
  return useMutation({
    mutationFn: async (input) => {
      const payload =
        typeof input === "string"
          ? { plan: input, billing: "monthly" }
          : {
              plan: input?.plan,
              billing: input?.billing || "monthly",
            };

      const res = await api.post("/api/billing/create-order", payload);
      return res.data?.data;
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to create payment order.");
    },
  });
}

export function useVerifyPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (paymentData) => {
      const res = await api.post("/api/billing/verify", paymentData);
      return res.data?.data;
    },
    onSuccess: async () => {
      await useAuthStore.getState().loadWorkspaces();
      queryClient.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Plan upgraded successfully! 🎉");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Payment verification failed.");
    },
  });
}

// =============================================================================
// Monthly Reports
// =============================================================================

export function useMonthlyReports(limit = 12, enabled = true) {
  return useQuery({
    queryKey: ["monthly-reports", limit],
    queryFn: async () => {
      const res = await api.get("/api/reports/monthly", { params: { limit } });
      return res.data?.data || [];
    },
    staleTime: 60_000,
    retry: 1,
    enabled,
  });
}

export function useMonthlyReport(monthKey, enabled = true) {
  return useQuery({
    queryKey: ["monthly-report", monthKey],
    queryFn: async () => {
      const res = await api.get(`/api/reports/monthly/${monthKey}`);
      return res.data?.data || null;
    },
    enabled: Boolean(monthKey) && enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useMonthlyReportAnalytics(monthKey, enabled = true) {
  return useQuery({
    queryKey: ["monthly-report-analytics", monthKey],
    queryFn: async () => {
      const res = await api.get(`/api/reports/monthly/${monthKey}/analytics`);
      return res.data?.data || null;
    },
    enabled: Boolean(monthKey) && enabled,
    staleTime: 120_000,
    retry: 1,
  });
}

export function useGenerateMonthlyReport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ monthKey, force = false } = {}) => {
      const res = await api.post("/api/reports/monthly/generate", {
        ...(monthKey ? { month_key: monthKey } : {}),
        force,
      });
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["monthly-reports"] });
      toast.success("Monthly report queued. It will appear shortly.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to queue monthly report.");
    },
  });
}

export function useDownloadMonthlyReportPdf() {
  return useMutation({
    mutationFn: async ({ monthKey }) => {
      const res = await api.get(`/api/reports/monthly/${monthKey}/pdf`, {
        responseType: "blob",
      });

      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `velora_report_${monthKey}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    },
    onSuccess: () => {
      toast.success("Report PDF downloaded.");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to download report PDF.");
    },
  });
}

// =============================================================================
// Messages (for manual takeover / send)
// =============================================================================

export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ message, botId, conversationId }) => {
      const res = await api.post("/api/message", {
        message,
        bot_id: botId,
        conversation_id: conversationId,
      });
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["conversation-messages", variables.conversationId],
      });
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Failed to send message.");
    },
  });
}

