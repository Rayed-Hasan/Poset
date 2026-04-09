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
    process.env.RAZORPAY_WEBHOOK_SECRET = "rzp_webhook_secret";
  });

  it("POST /create-order validates plan", async () => {
    const handler = getRouteHandler(router, "post", "/create-order");

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "user-1" },
      body: { plan: "starter" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "INVALID_PLAN" }));
  });

  it("POST /create-order fails when Razorpay env is missing", async () => {
    const handler = getRouteHandler(router, "post", "/create-order");
    delete process.env.RAZORPAY_KEY_ID;

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "user-1" },
      body: { plan: "growth" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 503, code: "BILLING_NOT_CONFIGURED" })
    );
  });

  it("POST /create-order creates Razorpay order", async () => {
    const handler = getRouteHandler(router, "post", "/create-order");

    const createOrder = vi.fn().mockResolvedValue({
      id: "order_123",
      amount: 299900,
      currency: "INR",
    });
    vi.mocked(Razorpay).mockImplementation(function RazorpayCtor() {
      return { orders: { create: createOrder } };
    });

    const req = createMockRequest({
      workspaceId: "ws-1",
      user: { id: "user-1" },
      body: { plan: "growth" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ order_id: "order_123", currency: "INR" }),
      })
    );
    expect(createOrder).toHaveBeenCalled();
  });

  it("POST /verify rejects invalid signatures", async () => {
    const handler = getRouteHandler(router, "post", "/verify");

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        razorpay_order_id: "order_abc",
        razorpay_payment_id: "pay_abc",
        razorpay_signature: "bad-signature",
        plan: "growth",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "INVALID_SIGNATURE" }));
  });

  it("POST /verify upgrades workspace on valid signature", async () => {
    const handler = getRouteHandler(router, "post", "/verify");

    const orderId = "order_abc";
    const paymentId = "pay_abc";
    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({
        data: { id: "ws-1", plan: "growth" },
        error: null,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
        plan: "growth",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ plan: "growth", payment_id: paymentId }),
      })
    );
  });

  it("POST /verify fails when billing secret is missing", async () => {
    const handler = getRouteHandler(router, "post", "/verify");
    delete process.env.RAZORPAY_KEY_SECRET;

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        razorpay_order_id: "order_abc",
        razorpay_payment_id: "pay_abc",
        razorpay_signature: "sig",
        plan: "growth",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 503, code: "BILLING_NOT_CONFIGURED" }));
  });

  it("POST /verify forwards workspace update failures", async () => {
    const handler = getRouteHandler(router, "post", "/verify");

    const orderId = "order_bad";
    const paymentId = "pay_bad";
    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "update failed" } })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
        plan: "pro",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  it("POST /webhook returns 401 on invalid webhook signature", async () => {
    const handler = getRouteHandler(router, "post", "/webhook");

    const req = createMockRequest({
      headers: { "x-razorpay-signature": "bad-sign" },
      body: { event: "payment.captured", payload: {} },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("POST /webhook updates workspace on payment.captured", async () => {
    const handler = getRouteHandler(router, "post", "/webhook");
    delete process.env.RAZORPAY_WEBHOOK_SECRET;

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({
      headers: {},
      body: {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              notes: {
                workspace_id: "ws-1",
                plan: "pro",
              },
            },
          },
        },
      },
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
    delete process.env.RAZORPAY_WEBHOOK_SECRET;

    const req = createMockRequest({ headers: {}, body: { event: null, payload: null } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true });
    expect(next).not.toHaveBeenCalled();
  });

  it("POST /webhook downgrades on payment.failed", async () => {
    const handler = getRouteHandler(router, "post", "/webhook");
    delete process.env.RAZORPAY_WEBHOOK_SECRET;

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({
      headers: {},
      body: {
        event: "payment.failed",
        payload: {
          payment: {
            entity: {
              notes: { workspace_id: "ws-1" },
            },
          },
        },
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true });
    expect(next).not.toHaveBeenCalled();
  });
});
