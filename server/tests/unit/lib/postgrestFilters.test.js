import { describe, it, expect } from "vitest";
import { sanitizePostgrestOrSearch } from "../../../lib/postgrestFilters.js";

describe("sanitizePostgrestOrSearch", () => {
  it("strips characters that can break PostgREST .or() filter strings", () => {
    expect(sanitizePostgrestOrSearch("a),id.eq.1")).toBe("aid.eq.1");
    expect(sanitizePostgrestOrSearch("foo,bar")).toBe("foobar");
    expect(sanitizePostgrestOrSearch("(test)")).toBe("test");
  });

  it("removes LIKE wildcards for substring-only search", () => {
    expect(sanitizePostgrestOrSearch("100%")).toBe("100");
    expect(sanitizePostgrestOrSearch("a_b")).toBe("ab");
  });

  it("trims and drops null bytes", () => {
    expect(sanitizePostgrestOrSearch("  x \u0000 ")).toBe("x");
  });
});