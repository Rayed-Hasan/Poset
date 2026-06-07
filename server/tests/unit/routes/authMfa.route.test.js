// =============================================================================
// Unit Tests — Auth MFA Routes (handler-level)
// server/tests/unit/routes/authMfa.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Module mocks ─────────────────────────────────────────────────────────────
vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("otplib", () => ({
  generateSecret: vi.fn().mockReturnValue("KVKFKRCPNZQUYMLXOVYDSQKGOJNXIMJO"),
  generateURI: vi.fn().mockReturnValue("otpauth://totp/poset:test@example.com?secret=KVKF&issuer=poset"),
  verifySync: vi.fn(),
}));

vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn().mockResolvedValue("data:image/png;base64,qr") },
}));

vi.mock("../../../services/automation/auditService.js", () => ({
  logAuditEvent: vi.fn(),
}));

vi.mock("../../../services/sms/smsProvider.js", () => ({
  sendSmsOtp: vi.fn().mockResolvedValue({ success: true }),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import { verifySync } from "otplib";
import { sendSmsOtp } from "../../../services/sms/smsProvider.js";
import router from "../../../routes/authMfa.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

// ── Helper: build a chainable supabase mock result ────────────────────────────
function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    maybeSingle: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

// =============================================================================
// Tests
// =============================================================================

describe("authMfa route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ─── GET /status ──────────────────────────────────────────────────────────
  describe("GET /status", () => {
    it("returns enabled: true with factor list when factors exist", async () => {
      const handler = getRouteHandler(router, "get", "/status");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: [
            { type: "totp", enabled_at: "2024-01-01T00:00:00Z" },
            { type: "sms", enabled_at: "2024-02-01T00:00:00Z" },
          ],
          error: null,
        })
      );

      const req = createMockRequest({ user: { id: "u1", email: "t@e.com" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith({
        enabled: true,
        factors: ["totp", "sms"],
      });
    });

    it("returns enabled: false when no factors are enabled", async () => {
      const handler = getRouteHandler(router, "get", "/status");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: [], error: null })
      );

      const req = createMockRequest({ user: { id: "u1" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith({
        enabled: false,
        factors: [],
      });
    });

    it("returns 500 on DB failure", async () => {
      const handler = getRouteHandler(router, "get", "/status");

      vi.mocked(supabaseAdmin.from).mockImplementation(() => {
        throw new Error("db down");
      });

      const req = createMockRequest({ user: { id: "u1" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  // ─── POST /enroll/start ────────────────────────────────────────────────────
  describe("POST /enroll/start", () => {
    it("returns secret, otpauth, and QR code for new enrollment", async () => {
      const handler = getRouteHandler(router, "post", "/enroll/start");

      // 1) check existing factor (none)
      vi.mocked(supabaseAdmin.from)
        .mockReturnValueOnce(queryChain({ data: null, error: null }))
        // 2) upsert factor
        .mockReturnValueOnce(queryChain({ data: null, error: null }));

      const req = createMockRequest({ user: { id: "u1", email: "t@e.com" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          secret: expect.any(String),
          otpauth: expect.stringContaining("otpauth://"),
          qrCodeUrl: expect.stringContaining("data:image"),
        })
      );
    });

    it("returns 400 when TOTP is already enabled", async () => {
      const handler = getRouteHandler(router, "post", "/enroll/start");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: { id: "f1", enabled_at: "2024-01-01" }, error: null })
      );

      const req = createMockRequest({ user: { id: "u1", email: "t@e.com" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "TOTP MFA is already enabled" });
    });

    it("returns 500 when upsert fails", async () => {
      const handler = getRouteHandler(router, "post", "/enroll/start");

      vi.mocked(supabaseAdmin.from)
        .mockReturnValueOnce(queryChain({ data: null, error: null }))
        .mockReturnValueOnce(
          queryChain({ data: null, error: { message: "insert failed" } })
        );

      const req = createMockRequest({ user: { id: "u1", email: "t@e.com" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  // ─── POST /enroll/verify ───────────────────────────────────────────────────
  describe("POST /enroll/verify", () => {
    it("returns 400 when code is missing", async () => {
      const handler = getRouteHandler(router, "post", "/enroll/verify");

      const req = createMockRequest({ user: { id: "u1" }, body: {} });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Verification code is required" });
    });

    it("returns 400 when no pending enrollment exists", async () => {
      const handler = getRouteHandler(router, "post", "/enroll/verify");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "123456" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "No pending MFA enrollment found" });
    });

    it("returns 400 when TOTP code is invalid", async () => {
      const handler = getRouteHandler(router, "post", "/enroll/verify");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: { id: "f1", secret_encrypted: "SECRET", enabled_at: null },
          error: null,
        })
      );
      vi.mocked(verifySync).mockReturnValue({ valid: false });

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "000000" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Invalid verification code" });
    });

    it("enables factor on valid TOTP code", async () => {
      const handler = getRouteHandler(router, "post", "/enroll/verify");

      vi.mocked(supabaseAdmin.from)
        // 1) fetch factor
        .mockReturnValueOnce(
          queryChain({
            data: { id: "f1", secret_encrypted: "SECRET", enabled_at: null },
            error: null,
          })
        )
        // 2) update enabled_at
        .mockReturnValueOnce(queryChain({ data: null, error: null }));

      vi.mocked(verifySync).mockReturnValue({ valid: true });

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "123456" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith({ message: "TOTP MFA enabled successfully" });
    });
  });

  // ─── POST /challenge/verify ────────────────────────────────────────────────
  describe("POST /challenge/verify", () => {
    it("returns 400 when code is missing", async () => {
      const handler = getRouteHandler(router, "post", "/challenge/verify");

      const req = createMockRequest({ user: { id: "u1" }, body: {} });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 400 when no TOTP factor is enabled", async () => {
      const handler = getRouteHandler(router, "post", "/challenge/verify");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "123456" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: "TOTP MFA is not enabled for this user",
      });
    });

    it("returns 400 on invalid TOTP challenge code", async () => {
      const handler = getRouteHandler(router, "post", "/challenge/verify");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: { id: "f1", secret_encrypted: "SEC", enabled_at: "2024-01-01" },
          error: null,
        })
      );
      vi.mocked(verifySync).mockReturnValue({ valid: false });

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "999999" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Invalid verification code" });
    });

    it("records challenge and returns challenge_id on valid TOTP", async () => {
      const handler = getRouteHandler(router, "post", "/challenge/verify");

      vi.mocked(supabaseAdmin.from)
        // 1) fetch factor
        .mockReturnValueOnce(
          queryChain({
            data: { id: "f1", secret_encrypted: "SEC", enabled_at: "2024-01-01" },
            error: null,
          })
        )
        // 2) update last_used_at
        .mockReturnValueOnce(queryChain({ data: null, error: null }))
        // 3) insert challenge
        .mockReturnValueOnce(
          queryChain({
            data: { challenge_id: "ch-1" },
            error: null,
          })
        );

      vi.mocked(verifySync).mockReturnValue({ valid: true });

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "123456" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "MFA challenge verified",
          challenge_id: "ch-1",
        })
      );
    });

    it("delegates to SMS challenge when type=sms", async () => {
      const handler = getRouteHandler(router, "post", "/challenge/verify");

      const otp = "123456";
      const storedData = JSON.stringify({
        phone: "+919876543210",
        otp,
        expires_at: new Date(Date.now() + 300000).toISOString(),
      });

      vi.mocked(supabaseAdmin.from)
        // 1) fetch SMS factor
        .mockReturnValueOnce(
          queryChain({
            data: {
              id: "f-sms",
              type: "sms",
              secret_encrypted: storedData,
              enabled_at: "2024-01-01",
            },
            error: null,
          })
        )
        // 2) update factor (clear OTP)
        .mockReturnValueOnce(queryChain({ data: null, error: null }))
        // 3) insert challenge
        .mockReturnValueOnce(
          queryChain({ data: { challenge_id: "ch-sms" }, error: null })
        );

      const req = createMockRequest({
        user: { id: "u1" },
        body: { code: otp, type: "sms" },
      });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "SMS MFA challenge verified",
          challenge_id: "ch-sms",
        })
      );
    });
  });

  // ─── POST /sms/enroll ─────────────────────────────────────────────────────
  describe("POST /sms/enroll", () => {
    it("returns 400 for invalid phone number", async () => {
      const handler = getRouteHandler(router, "post", "/sms/enroll");

      const req = createMockRequest({
        user: { id: "u1" },
        body: { phone_number: "not-a-phone" },
      });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 400 when SMS MFA already enabled", async () => {
      const handler = getRouteHandler(router, "post", "/sms/enroll");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: { id: "f1", enabled_at: "2024-01-01" }, error: null })
      );

      const req = createMockRequest({
        user: { id: "u1" },
        body: { phone_number: "+919876543210" },
      });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "SMS MFA is already enabled" });
    });

    it("sends OTP on valid phone for new enrollment", async () => {
      const handler = getRouteHandler(router, "post", "/sms/enroll");

      vi.mocked(supabaseAdmin.from)
        // check existing
        .mockReturnValueOnce(queryChain({ data: null, error: null }))
        // upsert
        .mockReturnValueOnce(queryChain({ data: null, error: null }));

      const req = createMockRequest({
        user: { id: "u1" },
        body: { phone_number: "+919876543210" },
      });
      const res = createMockResponse();
      await handler(req, res);

      expect(sendSmsOtp).toHaveBeenCalledWith(
        expect.objectContaining({ to: "+919876543210", otp: expect.any(String) })
      );
      expect(res.json).toHaveBeenCalledWith({
        message: "Verification code sent to your phone number.",
      });
    });
  });

  // ─── POST /sms/verify ─────────────────────────────────────────────────────
  describe("POST /sms/verify", () => {
    it("returns 400 when code is missing", async () => {
      const handler = getRouteHandler(router, "post", "/sms/verify");

      const req = createMockRequest({ user: { id: "u1" }, body: {} });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 400 when no SMS factor exists", async () => {
      const handler = getRouteHandler(router, "post", "/sms/verify");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "123456" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 400 when stored secret is corrupted JSON", async () => {
      const handler = getRouteHandler(router, "post", "/sms/verify");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: { id: "f1", secret_encrypted: "{{not-json" },
          error: null,
        })
      );

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "123456" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: "Corrupted enrollment state. Please re-enroll.",
      });
    });

    it("returns 400 when OTP has expired", async () => {
      const handler = getRouteHandler(router, "post", "/sms/verify");

      const stored = JSON.stringify({
        phone: "+919876543210",
        otp: "123456",
        expires_at: new Date(Date.now() - 60000).toISOString(), // expired
      });

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: { id: "f1", secret_encrypted: stored }, error: null })
      );

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "123456" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: "Verification code has expired. Please request a new one.",
      });
    });

    it("returns 400 when OTP does not match", async () => {
      const handler = getRouteHandler(router, "post", "/sms/verify");

      const stored = JSON.stringify({
        phone: "+919876543210",
        otp: "111111",
        expires_at: new Date(Date.now() + 300000).toISOString(),
      });

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: { id: "f1", secret_encrypted: stored }, error: null })
      );

      const req = createMockRequest({ user: { id: "u1" }, body: { code: "999999" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Invalid verification code" });
    });

    it("enables factor on valid OTP", async () => {
      const handler = getRouteHandler(router, "post", "/sms/verify");
      const otp = "654321";

      const stored = JSON.stringify({
        phone: "+919876543210",
        otp,
        expires_at: new Date(Date.now() + 300000).toISOString(),
      });

      vi.mocked(supabaseAdmin.from)
        // 1) fetch factor
        .mockReturnValueOnce(
          queryChain({ data: { id: "f1", secret_encrypted: stored }, error: null })
        )
        // 2) update factor (enable)
        .mockReturnValueOnce(queryChain({ data: null, error: null }));

      const req = createMockRequest({ user: { id: "u1" }, body: { code: otp } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith({ message: "SMS MFA enabled successfully" });
    });
  });

  // ─── POST /sms/challenge ──────────────────────────────────────────────────
  describe("POST /sms/challenge", () => {
    it("returns 400 when SMS factor is not enabled", async () => {
      const handler = getRouteHandler(router, "post", "/sms/challenge");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({ user: { id: "u1" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 400 when stored factor is corrupted", async () => {
      const handler = getRouteHandler(router, "post", "/sms/challenge");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({
          data: { id: "f1", secret_encrypted: "not-json", enabled_at: "2024-01-01" },
          error: null,
        })
      );

      const req = createMockRequest({ user: { id: "u1" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: "Corrupted factor state. Please re-enroll.",
      });
    });

    it("sends new OTP and responds successfully", async () => {
      const handler = getRouteHandler(router, "post", "/sms/challenge");

      const stored = JSON.stringify({ phone: "+919876543210" });

      vi.mocked(supabaseAdmin.from)
        // 1) fetch factor
        .mockReturnValueOnce(
          queryChain({
            data: { id: "f1", secret_encrypted: stored, enabled_at: "2024-01-01" },
            error: null,
          })
        )
        // 2) update factor with new OTP
        .mockReturnValueOnce(queryChain({ data: null, error: null }));

      const req = createMockRequest({ user: { id: "u1" } });
      const res = createMockResponse();
      await handler(req, res);

      expect(sendSmsOtp).toHaveBeenCalledWith(
        expect.objectContaining({ to: "+919876543210" })
      );
      expect(res.json).toHaveBeenCalledWith({ message: "Verification code sent." });
    });
  });

  // ─── POST /disable ────────────────────────────────────────────────────────
  describe("POST /disable", () => {
    it("returns 400 when challenge_id is missing", async () => {
      const handler = getRouteHandler(router, "post", "/disable");

      const req = createMockRequest({ user: { id: "u1" }, body: {} });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: "MFA challenge verification required to disable MFA",
      });
    });

    it("returns 400 when challenge is invalid or expired", async () => {
      const handler = getRouteHandler(router, "post", "/disable");

      vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
        queryChain({ data: null, error: { message: "not found" } })
      );

      const req = createMockRequest({
        user: { id: "u1" },
        body: { challenge_id: "ch-bad" },
      });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: "Invalid or expired MFA challenge",
      });
    });

    it("disables TOTP MFA on valid challenge", async () => {
      const handler = getRouteHandler(router, "post", "/disable");

      vi.mocked(supabaseAdmin.from)
        // 1) verify challenge
        .mockReturnValueOnce(
          queryChain({
            data: { id: "c1", verified_at: "2024-01-01", expires_at: "2099-01-01" },
            error: null,
          })
        )
        // 2) delete factor
        .mockReturnValueOnce(queryChain({ data: null, error: null }));

      const req = createMockRequest({
        user: { id: "u1" },
        body: { challenge_id: "ch-valid" },
      });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith({
        message: "TOTP MFA disabled successfully",
      });
    });

    it("disables SMS MFA when type=sms", async () => {
      const handler = getRouteHandler(router, "post", "/disable");

      vi.mocked(supabaseAdmin.from)
        .mockReturnValueOnce(
          queryChain({
            data: { id: "c1", verified_at: "2024-01-01", expires_at: "2099-01-01" },
            error: null,
          })
        )
        .mockReturnValueOnce(queryChain({ data: null, error: null }));

      const req = createMockRequest({
        user: { id: "u1" },
        body: { challenge_id: "ch-valid", type: "sms" },
      });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.json).toHaveBeenCalledWith({
        message: "SMS MFA disabled successfully",
      });
    });

    it("returns 500 when delete fails", async () => {
      const handler = getRouteHandler(router, "post", "/disable");

      vi.mocked(supabaseAdmin.from)
        .mockReturnValueOnce(
          queryChain({
            data: { id: "c1", verified_at: "2024-01-01", expires_at: "2099-01-01" },
            error: null,
          })
        )
        .mockReturnValueOnce(
          queryChain({ data: null, error: { message: "delete failed" } })
        );

      const req = createMockRequest({
        user: { id: "u1" },
        body: { challenge_id: "ch-valid" },
      });
      const res = createMockResponse();
      await handler(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
