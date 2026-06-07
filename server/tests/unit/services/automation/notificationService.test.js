import { describe, it, expect, vi, beforeEach } from "vitest";

import { supabaseAdmin } from "../../../../supabaseClient.js";
import { logger } from "../../../../lib/logger.js";
import { decryptCredential } from "../../../../lib/credentials.js";
import { sendHandoffAlertEmail } from "../../../../services/email/resend.js";

vi.mock("../../../../supabaseClient.js", () => ({
  supabaseAdmin: {
    from: vi.fn(),
  },
}));

vi.mock("../../../../lib/logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../../../../lib/credentials.js", () => ({
  decryptCredential: vi.fn(),
}));

vi.mock("../../../../services/email/resend.js", () => ({
  sendHandoffAlertEmail: vi.fn(),
}));

import {
  sendSlackNotification,
  sendEmailNotification,
  sendHandoffAlert,
} from "../../../../services/automation/notificationService.js";

global.fetch = vi.fn();

describe("notificationService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RESEND_API_KEY = "test-resend-key";
    process.env.AUTOMATION_EMAIL_FROM = "test@example.com";
  });

  describe("sendSlackNotification", () => {
    it("uses provided webhookUrl and sends slack message", async () => {
      vi.mocked(decryptCredential).mockReturnValue("https://slack.com/webhook");
      global.fetch.mockResolvedValueOnce({ ok: true });

      const result = await sendSlackNotification("ws-1", {
        webhookUrl: "encrypted-url",
        text: "hello world",
      });

      expect(decryptCredential).toHaveBeenCalledWith("encrypted-url");
      expect(global.fetch).toHaveBeenCalledWith("https://slack.com/webhook", expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ text: "hello world" }),
      }));
      expect(result.success).toBe(true);
    });

    it("fetches webhookUrl from db if not provided", async () => {
      vi.mocked(decryptCredential).mockReturnValue("https://slack.com/webhook-db");
      global.fetch.mockResolvedValueOnce({ ok: true });

      const mockSingle = vi.fn().mockResolvedValue({
        data: { config: { webhook_url: "encrypted-db-url" } },
        error: null,
      });
      vi.mocked(supabaseAdmin.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: mockSingle,
      });

      const result = await sendSlackNotification("ws-1", { text: "hello from db" });

      expect(supabaseAdmin.from).toHaveBeenCalledWith("integrations");
      expect(decryptCredential).toHaveBeenCalledWith("encrypted-db-url");
      expect(global.fetch).toHaveBeenCalledWith("https://slack.com/webhook-db", expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ text: "hello from db" }),
      }));
      expect(result.success).toBe(true);
    });

    it("returns error if db integration not found", async () => {
      vi.mocked(supabaseAdmin.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: new Error("Not found") }),
      });

      const result = await sendSlackNotification("ws-1", {});
      expect(result.success).toBe(false);
      expect(result.error).toContain("No active Slack integration found");
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("returns error if fetch fails", async () => {
      vi.mocked(decryptCredential).mockReturnValue("https://slack.com/webhook");
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: () => Promise.resolve("Bad Request"),
      });

      const result = await sendSlackNotification("ws-1", { webhookUrl: "x" });
      expect(result.success).toBe(false);
      expect(result.error).toContain("Slack webhook returned 400: Bad Request");
    });
  });

  describe("sendEmailNotification", () => {
    it("sends email via resend successfully", async () => {
      global.fetch.mockResolvedValueOnce({ ok: true });

      const result = await sendEmailNotification({
        to: "user@example.com",
        subject: "Hello",
        text: "World",
      });

      expect(global.fetch).toHaveBeenCalledWith("https://api.resend.com/emails", expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          from: "test@example.com",
          to: ["user@example.com"],
          subject: "Hello",
          text: "World",
        }),
      }));
      expect(result.success).toBe(true);
    });

    it("returns error if RESEND_API_KEY is missing", async () => {
      delete process.env.RESEND_API_KEY;
      const result = await sendEmailNotification({ to: "u" });
      expect(result.success).toBe(false);
      expect(result.error).toContain("RESEND_API_KEY not configured");
    });

    it("returns error if fetch returns non-ok", async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        text: () => Promise.resolve("Forbidden"),
      });

      const result = await sendEmailNotification({ to: "u" });
      expect(result.success).toBe(false);
      expect(result.error).toContain("Resend API returned 403: Forbidden");
    });
  });

  describe("sendHandoffAlert", () => {
    it("sends slack and email alerts for handoff", async () => {
      vi.mocked(decryptCredential).mockReturnValue("https://slack.com/webhook");
      global.fetch.mockResolvedValueOnce({ ok: true }); // Slack fetch

      const mockQuery = vi.fn();
      // 1. sendSlackNotification -> integrations
      mockQuery.mockResolvedValueOnce({ data: { config: { webhook_url: "encrypted" } }, error: null });
      // 2. workspaces
      mockQuery.mockResolvedValueOnce({ data: { owner_id: "owner-1", name: "ws" }, error: null });
      // 3. users
      mockQuery.mockResolvedValueOnce({ data: { email: "admin@example.com" }, error: null });
      // 4. leads
      mockQuery.mockResolvedValueOnce({ data: { name: "Lead", score: 95 }, error: null });
      // 5. conversations
      mockQuery.mockResolvedValueOnce({ data: { id: "conv-1", channel: "web_widget" }, error: null });

      vi.mocked(supabaseAdmin.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: mockQuery,
      });

      vi.mocked(sendHandoffAlertEmail).mockResolvedValueOnce({ success: true });

      await sendHandoffAlert("ws-1", {
        leadId: "lead-1",
        conversationId: "conv-1",
        score: 95,
      });

      expect(global.fetch).toHaveBeenCalled(); // Slack
      expect(sendHandoffAlertEmail).toHaveBeenCalledWith(expect.objectContaining({
        adminEmail: "admin@example.com",
        workspaceName: "ws",
      }));
    });
  });
});
