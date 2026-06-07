import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/node", () => ({
  init: vi.fn(),
  withScope: (callback) =>
    callback({
      setTag: vi.fn(),
      setUser: vi.fn(),
      setExtras: vi.fn(),
      setLevel: vi.fn(),
    }),
  captureException: vi.fn(),
  flush: vi.fn().mockResolvedValue(true),
}));

import * as Sentry from "@sentry/node";
import { initSentry, captureException, flushSentry } from "../../../lib/sentry.js";

describe("sentry helpers", () => {
  const originalDsn = process.env.SENTRY_DSN;
  const originalTraces = process.env.SENTRY_TRACES_SAMPLE_RATE;
  const originalProfiles = process.env.SENTRY_PROFILES_SAMPLE_RATE;
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.SENTRY_DSN = originalDsn;
    process.env.SENTRY_TRACES_SAMPLE_RATE = originalTraces;
    process.env.SENTRY_PROFILES_SAMPLE_RATE = originalProfiles;
    process.env.NODE_ENV = originalNodeEnv;
    vi.clearAllMocks();
  });

  it("disables when DSN is missing", () => {
    delete process.env.SENTRY_DSN;

    const enabled = initSentry({ environment: "test" });
    expect(enabled).toBe(false);

    captureException(new Error("boom"));
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it("initializes with fallback sample rates", () => {
    process.env.SENTRY_DSN = "https://example@sentry.io/123";
    process.env.SENTRY_TRACES_SAMPLE_RATE = "nope";
    process.env.SENTRY_PROFILES_SAMPLE_RATE = "2";

    const enabled = initSentry({ environment: "staging" });
    expect(enabled).toBe(true);

    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: "https://example@sentry.io/123",
        environment: "staging",
        tracesSampleRate: 0.1,
        profilesSampleRate: 0.0,
      })
    );
  });

  it("captures exception with context when enabled", () => {
    process.env.SENTRY_DSN = "https://example@sentry.io/123";

    initSentry({ environment: "test" });

    captureException("boom", {
      tags: { feature: "reports" },
      user: { id: "user-1" },
      extra: { detail: "extra" },
      level: "warning",
    });

    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it("returns false when flush fails", async () => {
    process.env.SENTRY_DSN = "https://example@sentry.io/123";

    initSentry({ environment: "test" });
    Sentry.flush.mockRejectedValueOnce(new Error("fail"));

    const result = await flushSentry(1000);
    expect(result).toBe(false);
  });
});
