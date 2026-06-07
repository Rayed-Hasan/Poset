import { beforeEach, describe, expect, it, vi } from "vitest";

import { supabaseAdmin } from "../../../supabaseClient.js";
import { attachWorkspacePlan, requirePlanAtLeast } from "../../../middleware/planGuard.js";

function workspaceChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  };
}

describe("planGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("attaches workspace plan and name", async () => {
    const req = { workspaceId: "ws-1" };
    const next = vi.fn();

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      workspaceChain({ data: { plan: "pro", name: "Acme" }, error: null })
    );

    await attachWorkspacePlan(req, {}, next);

    expect(req.workspacePlan).toBe("scale");
    expect(req.workspaceName).toBe("Acme");
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("returns error when workspace context is missing", async () => {
    const req = {};
    const next = vi.fn();

    await attachWorkspacePlan(req, {}, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 500 })
    );
  });

  it("blocks when plan is below minimum", async () => {
    const req = { workspacePlan: "starter" };
    const next = vi.fn();

    const middleware = requirePlanAtLeast("growth", { featureName: "Reports" });
    await middleware(req, {}, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 403 })
    );
  });

  it("auto-attaches plan when missing", async () => {
    const req = { workspaceId: "ws-1" };
    const next = vi.fn();

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      workspaceChain({ data: { plan: "growth", name: "Acme" }, error: null })
    );

    const middleware = requirePlanAtLeast("growth");
    await middleware(req, {}, next);

    expect(req.workspacePlan).toBe("growth");
    expect(next).toHaveBeenCalledTimes(1);
  });
});
