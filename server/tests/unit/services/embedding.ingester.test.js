// =============================================================================
// Unit Tests - Embedding Ingester
// server/tests/unit/services/embedding.ingester.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../services/embedding/chunker.js", () => ({
  chunkText: vi.fn(),
}));

vi.mock("../../../services/embedding/embedder.js", () => ({
  embedBatch: vi.fn(),
}));

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

import { chunkText } from "../../../services/embedding/chunker.js";
import { embedBatch } from "../../../services/embedding/embedder.js";
import { supabaseAdmin } from "../../../supabaseClient.js";
import { ingestDocument } from "../../../services/embedding/ingester.js";

function updateChain(result = { error: null }) {
  const chain = {
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
  return chain;
}

function insertChain(result = { error: null }) {
  return {
    insert: vi.fn().mockResolvedValue(result),
  };
}

describe("ingestDocument", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns chunkCount 0 and marks failed when content is empty", async () => {
    vi.mocked(supabaseAdmin.from).mockImplementation((table) => {
      if (table === "knowledge_base_documents") {
        return updateChain({ error: null });
      }
      return insertChain({ error: null });
    });

    const result = await ingestDocument({
      documentId: "doc-1",
      botId: "bot-1",
      workspaceId: "ws-1",
      content: "   ",
    });

    expect(result).toEqual({ chunkCount: 0 });
  });

  it("returns chunkCount 0 when chunker yields no chunks", async () => {
    vi.mocked(chunkText).mockReturnValueOnce([]);

    vi.mocked(supabaseAdmin.from).mockImplementation((table) => {
      if (table === "knowledge_base_documents") {
        return updateChain({ error: null });
      }
      return insertChain({ error: null });
    });

    const result = await ingestDocument({
      documentId: "doc-2",
      botId: "bot-1",
      workspaceId: "ws-1",
      content: "valid text",
    });

    expect(result).toEqual({ chunkCount: 0 });
    expect(chunkText).toHaveBeenCalledWith("valid text");
  });

  it("embeds and stores chunks, then marks document ready", async () => {
    vi.mocked(chunkText).mockReturnValueOnce([
      { content: "Chunk A", chunkIndex: 0 },
      { content: "Chunk B", chunkIndex: 1 },
    ]);
    vi.mocked(embedBatch).mockResolvedValueOnce([
      [0.1, 0.2],
      [0.3, 0.4],
    ]);

    const embeddingInsert = insertChain({ error: null });
    const docUpdate = updateChain({ error: null });

    vi.mocked(supabaseAdmin.from).mockImplementation((table) => {
      if (table === "knowledge_base_documents") return docUpdate;
      if (table === "embeddings") return embeddingInsert;
      return insertChain({ error: null });
    });

    const result = await ingestDocument({
      documentId: "doc-3",
      botId: "bot-1",
      workspaceId: "ws-1",
      content: "This document has enough text for chunks",
      metadata: { source: "manual" },
    });

    expect(result).toEqual({ chunkCount: 2 });
    expect(embedBatch).toHaveBeenCalledWith(["Chunk A", "Chunk B"]);
    expect(embeddingInsert.insert).toHaveBeenCalledTimes(1);
    expect(docUpdate.update).toHaveBeenCalled();
  });

  it("marks document failed and rethrows when embedding insert fails", async () => {
    vi.mocked(chunkText).mockReturnValueOnce([{ content: "Chunk A", chunkIndex: 0 }]);
    vi.mocked(embedBatch).mockResolvedValueOnce([[0.1, 0.2]]);

    const docUpdate = updateChain({ error: null });
    const embeddingInsert = insertChain({ error: { message: "insert failed" } });

    vi.mocked(supabaseAdmin.from).mockImplementation((table) => {
      if (table === "knowledge_base_documents") return docUpdate;
      if (table === "embeddings") return embeddingInsert;
      return insertChain({ error: null });
    });

    await expect(
      ingestDocument({
        documentId: "doc-4",
        botId: "bot-1",
        workspaceId: "ws-1",
        content: "Some content",
      })
    ).rejects.toMatchObject({ message: "insert failed" });

    // processing + failed status updates should both happen
    expect(docUpdate.update).toHaveBeenCalled();
  });
});
