// =============================================================================
// Unit Tests — Public Routes (handler-level)
// server/tests/unit/routes/public.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../lib/logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock("../../../lib/sentry.js", () => ({
  captureException: vi.fn(),
}));

vi.mock("../../../services/email/resend.js", () => ({
  sendWaitlistConfirmationEmail: vi.fn().mockResolvedValue({}),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import { captureException } from "../../../lib/sentry.js";
import { sendWaitlistConfirmationEmail } from "../../../services/email/resend.js";
import router from "../../../routes/public.js";
import { getRouteHandler } from "./routeTestUtils.js";

function createRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.send = vi.fn().mockReturnValue(res);
  return res;
}

describe("public route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /waitlist", () => {
    it("accepts valid email and returns success", async () => {
      const handler = getRouteHandler(router, "post", "/waitlist");
      const res = createRes();

      vi.mocked(supabaseAdmin.from).mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: null }),
      });

      await handler({ body: { email: "user@example.com" } }, res, vi.fn());

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true })
      );
      expect(sendWaitlistConfirmationEmail).toHaveBeenCalledWith({ email: "user@example.com" });
    });

    it("returns 400 for invalid email", async () => {
      const handler = getRouteHandler(router, "post", "/waitlist");
      const res = createRes();

      await handler({ body: { email: "not-an-email" } }, res, vi.fn());

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Invalid email address" });
    });

    it("handles db insert failure gracefully", async () => {
      const handler = getRouteHandler(router, "post", "/waitlist");
      const res = createRes();

      vi.mocked(supabaseAdmin.from).mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: { code: "23505", message: "duplicate" } }),
      });

      await handler({ body: { email: "user@example.com", source: "blog" } }, res, vi.fn());

      // Still returns 200 — table might not exist, which is expected
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe("POST /client-errors", () => {
    it("accepts valid client error payload", async () => {
      const handler = getRouteHandler(router, "post", "/client-errors");
      const res = createRes();

      await handler(
        {
          body: {
            message: "Uncaught TypeError",
            stack: "at Component.render",
            url: "https://app.example.com/dashboard",
            userAgent: "Mozilla/5.0",
            timestamp: "2024-01-01T00:00:00Z",
          },
        },
        res,
        vi.fn()
      );

      expect(res.status).toHaveBeenCalledWith(202);
      expect(res.json).toHaveBeenCalledWith({ success: true });
      expect(captureException).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({
          tags: { source: "frontend", route: "public-client-errors" },
        })
      );
    });

    it("returns 400 for invalid payload", async () => {
      const handler = getRouteHandler(router, "post", "/client-errors");
      const res = createRes();

      await handler({ body: {} }, res, vi.fn());

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Invalid client error payload" });
    });
  });
});
