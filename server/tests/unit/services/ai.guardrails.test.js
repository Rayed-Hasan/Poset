import { describe, expect, it, vi } from "vitest";

const originalEnv = { ...process.env };

function guardrailChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

async function loadGuardrails(envOverrides) {
  Object.assign(process.env, envOverrides);
  vi.resetModules();
  const module = await import("../../../services/ai/guardrails.js");
  const { supabase } = await import("../../../supabaseClient.js");
  return { module, supabase };
}

describe("guardrails", () => {
  it("formats and caches guardrails when redis is unavailable", async () => {
    const { module, supabase } = await loadGuardrails({
      REDIS_URL: "",
      UPSTASH_REDIS_REST_URL: "",
    });

    vi.mocked(supabase.from).mockReturnValueOnce(
      guardrailChain({
        data: {
          guardrails: {
            never: ["share secrets"],
            always: ["be polite"],
            escalate_topics: ["refund"],
          },
        },
        error: null,
      })
    );

    const text = await module.getGuardrails("bot-1");
    const cached = await module.getGuardrails("bot-1");

    expect(text).toContain("NEVER do any of the following:");
    expect(cached).toContain("ALWAYS do the following:");
    expect(supabase.from).toHaveBeenCalledTimes(1);

    await module.invalidateGuardrailCache("bot-1");

    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) {
        delete process.env[key];
      }
    }
    Object.assign(process.env, originalEnv);
  });
});
