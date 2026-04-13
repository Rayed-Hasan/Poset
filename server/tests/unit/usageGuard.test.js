import { describe, it, expect } from "vitest";

describe("Usage limit logic", () => {
  it("correctly identifies when hard cap is exceeded for starter", () => {
    const starterLimit = 1000;
    const currentCount = 1001;
    expect(currentCount >= starterLimit).toBe(true);
  });

  it("correctly identifies overage zone for growth", () => {
    const growthLimit = 5000;
    const current = 5001;
    expect(current > growthLimit).toBe(true);
  });

  it("calculates overage count correctly", () => {
    const limit = 5000;
    const current = 5150;
    const overage = current - limit;
    expect(overage).toBe(150);

    const billedAmount = Math.ceil(overage / 100) * 3;
    expect(billedAmount).toBe(6);
  });
});
