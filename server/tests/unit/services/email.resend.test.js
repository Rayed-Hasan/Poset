// =============================================================================
// Unit Tests — Resend Email Service
// server/tests/unit/services/email.resend.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The service uses the global `fetch` function, not node-fetch.
// We mock it via vi.stubGlobal.

vi.mock("../../../lib/logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import {
  sendHandoffAlertEmail,
  sendWaitlistConfirmationEmail,
  sendMonthlyReportEmail,
} from "../../../services/email/resend.js";

describe("email/resend service", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RESEND_API_KEY = "re_test_api_key";
    process.env.RESEND_FROM_EMAIL = "noreply@test.com";
    process.env.ALLOWED_ORIGIN = "https://app.test.com";
  });

  afterEach(() => {
    process.env.RESEND_API_KEY = originalEnv.RESEND_API_KEY;
    process.env.RESEND_FROM_EMAIL = originalEnv.RESEND_FROM_EMAIL;
    process.env.ALLOWED_ORIGIN = originalEnv.ALLOWED_ORIGIN;
    vi.unstubAllGlobals();
  });

  // ─── sendHandoffAlertEmail ────────────────────────────────────────────────
  describe("sendHandoffAlertEmail", () => {
    it("sends email with correct payload on success", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: vi.fn().mockResolvedValue({ id: "email-1" }),
        })
      );

      const result = await sendHandoffAlertEmail({
        adminEmail: "admin@test.com",
        lead: { name: "Jane", email: "jane@co.com", phone: "+1234", score: 92, status: "qualified" },
        conversation: { channel: "whatsapp" },
        workspaceName: "Acme",
      });

      expect(result).toEqual({ id: "email-1" });
      expect(fetch).toHaveBeenCalledWith(
        "https://api.resend.com/emails",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer re_test_api_key",
          }),
        })
      );

      // Check body contains lead info
      const callBody = JSON.parse(fetch.mock.calls[0][1].body);
      expect(callBody.to).toEqual(["admin@test.com"]);
      expect(callBody.subject).toContain("Jane");
      expect(callBody.subject).toContain("92");
    });

    it("uses Anonymous Lead when lead has no name/email/phone", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: vi.fn().mockResolvedValue({ id: "email-2" }),
        })
      );

      await sendHandoffAlertEmail({
        adminEmail: "admin@test.com",
        lead: {},
        conversation: { channel: "widget" },
        workspaceName: "Acme",
      });

      const callBody = JSON.parse(fetch.mock.calls[0][1].body);
      expect(callBody.subject).toContain("Anonymous Lead");
    });

    it("skips email when RESEND_API_KEY is not set", async () => {
      delete process.env.RESEND_API_KEY;

      const result = await sendHandoffAlertEmail({
        adminEmail: "a@b.com",
        lead: { name: "X" },
        conversation: { channel: "widget" },
        workspaceName: "W",
      });

      expect(result).toEqual({ skipped: true });
    });

    it("returns error object when fetch fails", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("Network failure"))
      );

      const result = await sendHandoffAlertEmail({
        adminEmail: "a@b.com",
        lead: { name: "X" },
        conversation: { channel: "widget" },
        workspaceName: "W",
      });

      expect(result).toEqual({ error: "Network failure" });
    });

    it("returns error when Resend API returns non-ok status", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 422,
          text: vi.fn().mockResolvedValue("Invalid recipient"),
        })
      );

      const result = await sendHandoffAlertEmail({
        adminEmail: "bad",
        lead: { name: "X" },
        conversation: { channel: "widget" },
        workspaceName: "W",
      });

      expect(result).toEqual(
        expect.objectContaining({ error: expect.stringContaining("422") })
      );
    });
  });

  // ─── sendWaitlistConfirmationEmail ────────────────────────────────────────
  describe("sendWaitlistConfirmationEmail", () => {
    it("sends waitlist email successfully", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: vi.fn().mockResolvedValue({ id: "wl-1" }),
        })
      );

      const result = await sendWaitlistConfirmationEmail({ email: "user@co.com" });

      expect(result).toEqual({ id: "wl-1" });
      const callBody = JSON.parse(fetch.mock.calls[0][1].body);
      expect(callBody.to).toEqual(["user@co.com"]);
      expect(callBody.subject).toContain("waitlist");
    });

    it("skips when no API key configured", async () => {
      delete process.env.RESEND_API_KEY;

      const result = await sendWaitlistConfirmationEmail({ email: "user@co.com" });
      expect(result).toEqual({ skipped: true });
    });
  });

  // ─── sendMonthlyReportEmail ───────────────────────────────────────────────
  describe("sendMonthlyReportEmail", () => {
    it("sends report email with wins, risks, and actions", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: vi.fn().mockResolvedValue({ id: "rpt-1" }),
        })
      );

      const result = await sendMonthlyReportEmail({
        to: ["admin@co.com", "team@co.com"],
        workspaceName: "Acme Corp",
        monthKey: "2024-11",
        plan: "growth",
        modelName: "gpt-4o",
        report: {
          executive_summary: "Great month for lead conversions.",
          wins: ["50% more leads", "Reduced churn"],
          risks: ["Token usage up 30%"],
          recommended_actions: ["Upgrade to scale"],
        },
      });

      expect(result).toEqual({ id: "rpt-1" });
      const callBody = JSON.parse(fetch.mock.calls[0][1].body);
      expect(callBody.to).toEqual(["admin@co.com", "team@co.com"]);
      expect(callBody.subject).toContain("Acme Corp");
      expect(callBody.subject).toContain("2024-11");
      expect(callBody.html).toContain("50% more leads");
      expect(callBody.html).toContain("Token usage up 30%");
    });

    it("handles empty report sections gracefully", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: vi.fn().mockResolvedValue({ id: "rpt-2" }),
        })
      );

      const result = await sendMonthlyReportEmail({
        to: "admin@co.com",
        workspaceName: "Empty",
        monthKey: "2024-12",
        plan: "starter",
        modelName: "gpt-4o-mini",
        report: {},
      });

      expect(result).toEqual({ id: "rpt-2" });
      const callBody = JSON.parse(fetch.mock.calls[0][1].body);
      expect(callBody.html).toContain("No key items");
    });

    it("handles API error with text() fallback", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          text: vi.fn().mockRejectedValue(new Error("stream dead")),
        })
      );

      const result = await sendMonthlyReportEmail({
        to: "admin@co.com",
        workspaceName: "X",
        monthKey: "2024-01",
        plan: "growth",
        modelName: "gpt-4o",
        report: {},
      });

      expect(result).toEqual(
        expect.objectContaining({ error: expect.stringContaining("500") })
      );
    });
  });
});
