// =============================================================================
// Unit Tests - Auth Routes (handler-level)
// server/tests/unit/routes/auth.route.test.js
// =============================================================================

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../supabaseClient.js", () => ({
  supabaseAdmin: {
    from: vi.fn(),
    auth: {
      admin: {
        createUser: vi.fn(),
        deleteUser: vi.fn().mockResolvedValue({ data: {}, error: null }),
      },
    },
  },
}));

vi.mock("../../../middleware/rateLimit.js", () => ({
  registerLimiter: (req, res, next) => next(),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/auth.js";
import { createMockNext, createMockRequest, createMockResponse } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function selectLimitChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue(result),
  };
}

function upsertChain(result) {
  return {
    upsert: vi.fn().mockResolvedValue(result),
  };
}

function insertChain(result) {
  return {
    insert: vi.fn().mockResolvedValue(result),
  };
}

describe("auth route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supabaseAdmin.from).mockReset();
    vi.mocked(supabaseAdmin.auth.admin.createUser).mockReset();
    vi.mocked(supabaseAdmin.auth.admin.deleteUser).mockReset();
    vi.mocked(supabaseAdmin.auth.admin.deleteUser).mockResolvedValue({ data: {}, error: null });
  });

  it("POST /register normalizes gmail aliases and stores trial attempt", async () => {
    const handler = getRouteHandler(router, "post", "/register");

    const usersLookup = selectLimitChain({ data: [], error: null });
    const deviceLookup = selectLimitChain({ data: [], error: null });
    const ipLookup = selectLimitChain({ data: [], error: null });
    const usersUpsert = upsertChain({ data: {}, error: null });
    const trialInsert = insertChain({ data: {}, error: null });

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(usersLookup)
      .mockReturnValueOnce(deviceLookup)
      .mockReturnValueOnce(ipLookup)
      .mockReturnValueOnce(usersUpsert)
      .mockReturnValueOnce(trialInsert);

    vi.mocked(supabaseAdmin.auth.admin.createUser).mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });

    const req = createMockRequest({
      ip: "::ffff:127.0.0.1",
      headers: {
        "user-agent": "vitest-agent",
      },
      body: {
        full_name: "Ray User",
        company_name: "Ray Textiles",
        email: "r.ay+test@gmail.com",
        password: "StrongPass123!",
        device_fingerprint: "device-12345",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(usersLookup.eq).toHaveBeenCalledWith("normalized_email", "ray@gmail.com");
    expect(deviceLookup.eq).toHaveBeenCalledWith("device_fingerprint", "device-12345");
    expect(ipLookup.eq).toHaveBeenCalledWith("ip_address", "127.0.0.1");

    expect(supabaseAdmin.auth.admin.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "r.ay+test@gmail.com",
        user_metadata: expect.objectContaining({
          raw_email: "r.ay+test@gmail.com",
          normalized_email: "ray@gmail.com",
        }),
      })
    );

    expect(usersUpsert.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "user-1",
        raw_email: "r.ay+test@gmail.com",
        normalized_email: "ray@gmail.com",
      }),
      { onConflict: "id" }
    );

    expect(trialInsert.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        normalized_email: "ray@gmail.com",
        raw_email: "r.ay+test@gmail.com",
        device_fingerprint: "device-12345",
        ip_address: "127.0.0.1",
      })
    );

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        user_id: "user-1",
        email: "r.ay+test@gmail.com",
      },
    });
  });

  it("POST /register blocks trial reuse by fingerprint", async () => {
    const handler = getRouteHandler(router, "post", "/register");

    const usersLookup = selectLimitChain({ data: [], error: null });
    const deviceLookup = selectLimitChain({ data: [{ id: "trial-1" }], error: null });

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(usersLookup)
      .mockReturnValueOnce(deviceLookup);

    const req = createMockRequest({
      body: {
        full_name: "Ray User",
        company_name: "Ray Textiles",
        email: "ray@gmail.com",
        password: "StrongPass123!",
        device_fingerprint: "device-12345",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(supabaseAdmin.auth.admin.createUser).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        code: "TRIAL_ALREADY_USED",
        message:
          "A trial was already used from this device. Contact support@poset.ai if you believe this is an error.",
      })
    );
  });

  it("POST /register blocks when email already registered", async () => {
    const handler = getRouteHandler(router, "post", "/register");

    const usersLookup = selectLimitChain({ data: [{ id: "user-1" }], error: null });

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(usersLookup);

    const req = createMockRequest({
      body: {
        full_name: "Ray User",
        company_name: "Ray Textiles",
        email: "ray@gmail.com",
        password: "StrongPass123!",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(supabaseAdmin.auth.admin.createUser).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        code: "EMAIL_EXISTS",
      })
    );
  });

  it("POST /register handles auth user creation failure", async () => {
    const handler = getRouteHandler(router, "post", "/register");

    const usersLookup = selectLimitChain({ data: [], error: null });
    const deviceLookup = selectLimitChain({ data: [], error: null });
    const ipLookup = selectLimitChain({ data: [], error: null });
    const usersUpsert = upsertChain({ data: {}, error: null });
    const trialInsert = insertChain({ data: {}, error: null });

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(usersLookup)
      .mockReturnValueOnce(deviceLookup)
      .mockReturnValueOnce(ipLookup)
      .mockReturnValueOnce(usersUpsert)
      .mockReturnValueOnce(trialInsert);

    vi.mocked(supabaseAdmin.auth.admin.createUser).mockResolvedValue({
      data: null,
      error: { message: "Email already registered" },
    });

    const req = createMockRequest({
      body: {
        full_name: "Ray User",
        company_name: "Ray Textiles",
        email: "ray@gmail.com",
        password: "StrongPass123!",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        code: "EMAIL_EXISTS",
      })
    );
  });

  it("POST /register handles database lookup errors", async () => {
    const handler = getRouteHandler(router, "post", "/register");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      selectLimitChain({ data: null, error: { message: "database error" } })
    );

    const req = createMockRequest({
      body: {
        full_name: "Ray User",
        company_name: "Ray Textiles",
        email: "ray@gmail.com",
        password: "StrongPass123!",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
      })
    );
  });
});
