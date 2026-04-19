import { describe, it, expect } from "vitest";
import { PLAN_LIMITS } from "../../routes/billing.js";

describe("PLAN_LIMITS correctness", () => {
  it("starter has correct conversation limit", () => {
    expect(PLAN_LIMITS.starter.conversations_per_month).toBe(1000);
    expect(PLAN_LIMITS.starter.overage_allowed).toBe(false);
  });

  it("growth has correct conversation limit and overage", () => {
    expect(PLAN_LIMITS.growth.conversations_per_month).toBe(5000);
    expect(PLAN_LIMITS.growth.overage_allowed).toBe(true);
    expect(PLAN_LIMITS.growth.overage_rate_per_100).toBe(5);
  });

  it("scale has correct conversation limit", () => {
    expect(PLAN_LIMITS.scale.conversations_per_month).toBe(20000);
    expect(PLAN_LIMITS.scale.overage_rate_per_100).toBe(4);
  });

  it("no plan has kb_documents limit for scale/growth", () => {
    expect(PLAN_LIMITS.growth.kb_documents).toBeNull();
    expect(PLAN_LIMITS.scale.kb_documents).toBeNull();
  });
});
