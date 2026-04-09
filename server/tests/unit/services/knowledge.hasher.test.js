// =============================================================================
// Unit Tests - Knowledge Hasher
// server/tests/unit/services/knowledge.hasher.test.js
// =============================================================================

import { describe, it, expect, vi } from "vitest";
import { hashContent, checkDuplicate } from "../../../services/knowledge/hasher.js";

describe("hashContent", () => {
  it("returns null for empty content", () => {
    expect(hashContent("")).toBeNull();
    expect(hashContent(null)).toBeNull();
    expect(hashContent(undefined)).toBeNull();
  });

  it("returns deterministic hash for equivalent trimmed strings", () => {
    const a = hashContent("Hello Velora");
    const b = hashContent("  Hello Velora  ");

    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });

  it("hashes Buffer input", () => {
    const hash = hashContent(Buffer.from("buffer text"));
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("checkDuplicate", () => {
  it("returns exists false when contentHash is missing", async () => {
    const supabase = { from: vi.fn() };
    const result = await checkDuplicate(supabase, "ws-1", null);

    expect(result).toEqual({ exists: false });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("returns exists true with documentId when duplicate exists", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: "doc-1" }, error: null }),
    };
    const supabase = { from: vi.fn().mockReturnValue(chain) };

    const result = await checkDuplicate(supabase, "ws-1", "hash-1");

    expect(supabase.from).toHaveBeenCalledWith("knowledge_base_documents");
    expect(result).toEqual({ exists: true, documentId: "doc-1" });
  });

  it("returns exists false when no duplicate exists", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    const supabase = { from: vi.fn().mockReturnValue(chain) };

    const result = await checkDuplicate(supabase, "ws-1", "hash-2");
    expect(result).toEqual({ exists: false });
  });
});
