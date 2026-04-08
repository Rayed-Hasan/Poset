// =============================================================================
// TanStack Query Data Hooks — All API data fetching & mutations
// client/src/hooks/useApi.js
// =============================================================================

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import toast from "react-hot-toast";

// =============================================================================
// Dashboard
// =============================================================================

export function useDashboardStats() {
  return useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const res = await api.get("/api/dashboard/stats");
      return res.data?.data || {};
    },
    staleTime: 30_000, // 30s — dashboard doesn't need to be instant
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
    staleTime: 10_000, // 10s — conversations should feel fresh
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

// =============================================================================
// Leads
// =============================================================================

export function useLeads(params = {}) {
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
        timeout: 120_000, // 2 min for file upload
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
// Billing (Razorpay)
// =============================================================================

export function useCreateOrder() {
  return useMutation({
    mutationFn: async (plan) => {
      const res = await api.post("/api/billing/create-order", { plan });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Plan upgraded successfully! 🎉");
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || "Payment verification failed.");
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
