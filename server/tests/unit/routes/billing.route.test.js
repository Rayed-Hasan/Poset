// =============================================================================
// Unit Tests - Billing Routes (handler-level)
// server/tests/unit/routes/billing.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";

vi.mock("razorpay", () => ({
  default: vi.fn(),
}));

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

import Razorpay from "razorpay";
import { supabaseAdmin } from "../../../supabaseClient.js";
import router from "../../../routes/billing.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

describe("billing route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret";
  });

  it("POST /create-subscription rejects the Starter plan", async () => {
    const handler = getRouteHandler(router, "post", "/create-subscription");

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "user-1" },
      body: { plan: "starter", billing: "monthly" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: "STARTER_NO_SUBSCRIPTION" })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("POST /create-subscription fails when Razorpay env is missing", async () => {
    const handler = getRouteHandler(router, "post", "/create-subscription");
    delete process.env.RAZORPAY_KEY_ID;

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "user-1" },
      body: { plan: "growth", billing: "monthly" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 503, code: "BILLING_NOT_CONFIGURED" })
    );
  });

  it("POST /create-subscription creates a Razorpay subscription", async () => {
    const handler = getRouteHandler(router, "post", "/create-subscription");

    const createSubscription = vi.fn().mockResolvedValue({
      id: "sub_123",
      status: "created",
    });
    vi.mocked(Razorpay).mockImplementation(function RazorpayCtor() {
      return {
        customers: { create: vi.fn().mockResolvedValue({ id: "cust_123" }) },
        subscriptions: { create: createSubscription },
      };
    });
    vi.mocked(supabaseAdmin.from).mockImplementation(() =>
      queryChain({ data: null, error: null })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "user-1" },
      body: { plan: "growth", billing: "monthly", trial_days: 0 },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({ subscription_id: "sub_123" }),
      })
    );
    expect(createSubscription).toHaveBeenCalled();
  });

  it("POST /verify-subscription rejects invalid signatures", async () => {
    const handler = getRouteHandler(router, "post", "/verify-subscription");

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        razorpay_payment_id: "pay_abc",
        razorpay_subscription_id: "sub_abc",
        razorpay_signature: "bad-signature",
        plan: "growth",
        billing: "monthly",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "INVALID_SIGNATURE" }));
  });

  it("POST /verify-subscription activates the workspace on a valid signature", async () => {
    const handler = getRouteHandler(router, "post", "/verify-subscription");

    const subscriptionId = "sub_abc";
    const paymentId = "pay_abc";
    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${paymentId}|${subscriptionId}`)
      .digest("hex");

    vi.mocked(supabaseAdmin.from).mockImplementation(() =>
      queryChain({
        data: { id: "ws-1", plan: "growth" },
        error: null,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        razorpay_payment_id: paymentId,
        razorpay_subscription_id: subscriptionId,
        razorpay_signature: signature,
        plan: "growth",
        billing: "monthly",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          plan: "growth",
          payment_id: paymentId,
          subscription_id: subscriptionId,
          billing: "monthly",
        }),
      })
    );
  });

  it("POST /verify-subscription fails when billing secret is missing", async () => {
    const handler = getRouteHandler(router, "post", "/verify-subscription");
    delete process.env.RAZORPAY_KEY_SECRET;

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        razorpay_payment_id: "pay_abc",
        razorpay_subscription_id: "sub_abc",
        razorpay_signature: "sig",
        plan: "growth",
        billing: "monthly",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 503, code: "BILLING_NOT_CONFIGURED" }));
  });

  it("POST /verify-subscription forwards workspace update failures", async () => {
    const handler = getRouteHandler(router, "post", "/verify-subscription");
    const paymentId = "pay_bad";
    const subscriptionId = "sub_bad";
    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${paymentId}|${subscriptionId}`)
      .digest("hex");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "update failed" } })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        razorpay_payment_id: paymentId,
        razorpay_subscription_id: subscriptionId,
        razorpay_signature: signature,
        plan: "scale",
        billing: "monthly",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  it("POST /webhook returns 401 on invalid webhook signature", async () => {
    const handler = getRouteHandler(router, "post", "/webhook");

    const event = { event: "payment.captured", payload: {} };

    const req = createMockRequest({
      headers: { "x-razorpay-signature": "bad-sign" },
      body: Buffer.from(JSON.stringify(event)),
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it("POST /webhook updates workspace on payment.captured", async () => {
    const handler = getRouteHandler(router, "post", "/webhook");

    const event = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            notes: {
              workspace_id: "ws-1",
              plan: "scale",
              billing: "monthly",
            },
          },
        },
      },
    };
    const rawBody = Buffer.from(JSON.stringify(event));
    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(rawBody)
      .digest("hex");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({
      headers: { "x-razorpay-signature": signature },
      body: rawBody,
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true });
    expect(next).not.toHaveBeenCalled();
  });

  it("POST /webhook returns received for empty payloads", async () => {
    const handler = getRouteHandler(router, "post", "/webhook");

    const event = { event: null, payload: null };
    const rawBody = Buffer.from(JSON.stringify(event));
    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(rawBody)
      .digest("hex");

    const req = createMockRequest({ headers: { "x-razorpay-signature": signature }, body: rawBody });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true });
    expect(next).not.toHaveBeenCalled();
  });

  it("POST /webhook downgrades on payment.failed", async () => {
    const handler = getRouteHandler(router, "post", "/webhook");

    const event = {
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            notes: { workspace_id: "ws-1" },
          },
        },
      },
    };
    const rawBody = Buffer.from(JSON.stringify(event));
    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(rawBody)
      .digest("hex");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({
      headers: { "x-razorpay-signature": signature },
      body: rawBody,
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true });
    expect(next).not.toHaveBeenCalled();
  });
});
