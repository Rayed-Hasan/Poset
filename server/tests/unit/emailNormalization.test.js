import { describe, expect, it } from "vitest";
import { normalizeEmailAddress } from "../../lib/emailNormalization.js";

describe("normalizeEmailAddress", () => {
  it("normalizes gmail dots and plus aliases", () => {
    expect(normalizeEmailAddress("R.AY+test@Gmail.com")).toBe("ray@gmail.com");
  });

  it("normalizes plus aliases for non-gmail providers", () => {
    expect(normalizeEmailAddress("user+demo@yahoo.com")).toBe("user@yahoo.com");
  });

  it("canonicalizes googlemail.com to gmail.com", () => {
    expect(normalizeEmailAddress("first.last@googlemail.com")).toBe("firstlast@gmail.com");
  });
});
