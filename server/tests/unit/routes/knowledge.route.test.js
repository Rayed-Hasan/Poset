// =============================================================================
// Unit Tests - Knowledge Routes (handler-level)
// server/tests/unit/routes/knowledge.route.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "fs";

vi.mock("../../../supabaseClient.js", () => ({
  supabase: { from: vi.fn() },
  supabaseAdmin: { from: vi.fn() },
}));

vi.mock("../../../services/knowledge/parser.js", () => ({
  parseFile: vi.fn(),
  scrapeURL: vi.fn(),
}));

vi.mock("../../../services/knowledge/hasher.js", () => ({
  hashContent: vi.fn(),
  checkDuplicate: vi.fn(),
}));

import { supabaseAdmin } from "../../../supabaseClient.js";
import { scrapeURL } from "../../../services/knowledge/parser.js";
import { hashContent, checkDuplicate } from "../../../services/knowledge/hasher.js";
import { knowledgeQueue } from "../../../workers/queue.js";
import router from "../../../routes/knowledge.js";
import { createMockRequest, createMockResponse, createMockNext } from "../../helpers.js";
import { getRouteHandler } from "./routeTestUtils.js";

function queryChain(result) {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}

function mockCommonChecks() {
  vi.mocked(supabaseAdmin.from)
    // verifyBotOwnership
    .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
    // checkDocumentLimit count
    .mockReturnValueOnce(queryChain({ count: 2, error: null }))
    // workspace plan
    .mockReturnValueOnce(queryChain({ data: { plan: "starter" }, error: null }));
}

describe("knowledge route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(fs, "writeFileSync").mockImplementation(() => {});
    vi.mocked(hashContent).mockReturnValue("hash-1");
    vi.mocked(checkDuplicate).mockResolvedValue({ exists: false });
    vi.mocked(knowledgeQueue.add).mockResolvedValue({ id: "job-1" });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("POST /upload validates bot_id format", async () => {
    const handler = getRouteHandler(router, "post", "/upload");

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { bot_id: "bad-id" },
      file: { originalname: "doc.txt", buffer: Buffer.from("abc") },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it("POST /upload returns error when file is missing", async () => {
    const handler = getRouteHandler(router, "post", "/upload");

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { bot_id: "11111111-1111-1111-1111-111111111111" },
      file: null,
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "NO_FILE" }));
  });

  it("POST /upload queues document for ingestion", async () => {
    const handler = getRouteHandler(router, "post", "/upload");

    mockCommonChecks();
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "doc-1" }, error: null })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { bot_id: "11111111-1111-1111-1111-111111111111" },
      file: { originalname: "guide.txt", buffer: Buffer.from("hello world") },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith({ status: "queued", documentId: "doc-1" });
    expect(knowledgeQueue.add).toHaveBeenCalledWith("ingest_document", { documentId: "doc-1" });
  });

  it("POST /upload enforces plan document limits", async () => {
    const handler = getRouteHandler(router, "post", "/upload");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ count: 50, error: null }))
      .mockReturnValueOnce(queryChain({ data: { plan: "starter" }, error: null }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { bot_id: "11111111-1111-1111-1111-111111111111" },
      file: { originalname: "guide.txt", buffer: Buffer.from("hello world") },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403, code: "PLAN_LIMIT_REACHED" }));
  });

  it("POST /upload handles document record creation failures", async () => {
    const handler = getRouteHandler(router, "post", "/upload");

    mockCommonChecks();
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "insert failed" } })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: { bot_id: "11111111-1111-1111-1111-111111111111" },
      file: { originalname: "guide.txt", buffer: Buffer.from("hello world") },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  it("POST /text prevents duplicate content", async () => {
    const handler = getRouteHandler(router, "post", "/text");

    mockCommonChecks();
    vi.mocked(checkDuplicate).mockResolvedValueOnce({ exists: true, documentId: "doc-old" });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "11111111-1111-1111-1111-111111111111",
        title: "FAQ",
        content: "This is a long enough content block.",
        source_type: "txt",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409, code: "DUPLICATE_CONTENT" }));
  });

  it("POST /text creates pending document and queues ingestion", async () => {
    const handler = getRouteHandler(router, "post", "/text");

    mockCommonChecks();
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "doc-text-1" }, error: null })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "11111111-1111-1111-1111-111111111111",
        title: "Guide",
        content: "This is a long enough content block for ingestion.",
        source_type: "txt",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith({ status: "queued", documentId: "doc-text-1" });
  });

  it("POST /text handles document creation failures", async () => {
    const handler = getRouteHandler(router, "post", "/text");

    mockCommonChecks();
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: null, error: { message: "insert failed" } })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "11111111-1111-1111-1111-111111111111",
        title: "Guide",
        content: "This is a long enough content block for ingestion.",
        source_type: "txt",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  it("POST /url surfaces scrape failures", async () => {
    const handler = getRouteHandler(router, "post", "/url");

    mockCommonChecks();
    vi.mocked(scrapeURL).mockRejectedValueOnce(new Error("blocked by robots"));

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "11111111-1111-1111-1111-111111111111",
        url: "https://example.com/article",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, code: "SCRAPE_FAILED" }));
  });

  it("POST /url blocks duplicate scraped content", async () => {
    const handler = getRouteHandler(router, "post", "/url");

    mockCommonChecks();
    vi.mocked(scrapeURL).mockResolvedValueOnce("Example scraped content that is long enough.");
    vi.mocked(checkDuplicate).mockResolvedValueOnce({ exists: true, documentId: "doc-existing" });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "11111111-1111-1111-1111-111111111111",
        url: "https://example.com/duplicate",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409, code: "DUPLICATE_CONTENT" }));
  });

  it("POST /url queues document on successful scrape", async () => {
    const handler = getRouteHandler(router, "post", "/url");

    mockCommonChecks();
    vi.mocked(scrapeURL).mockResolvedValueOnce("Example scraped content that is long enough.");
    vi.mocked(checkDuplicate).mockResolvedValueOnce({ exists: false });
    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({ data: { id: "doc-url-1" }, error: null })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "11111111-1111-1111-1111-111111111111",
        url: "https://example.com/success",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith({ status: "queued", documentId: "doc-url-1" });
  });

  it("POST /faq blocks duplicate faq content", async () => {
    const handler = getRouteHandler(router, "post", "/faq");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }));
    vi.mocked(checkDuplicate).mockResolvedValueOnce({ exists: true });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "11111111-1111-1111-1111-111111111111",
        question: "What is poset?",
        answer: "poset is an AI sales bot.",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409, code: "DUPLICATE_CONTENT" }));
  });

  it("POST /faq creates FAQ entry when unique", async () => {
    const handler = getRouteHandler(router, "post", "/faq");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ data: { id: "doc-faq-1" }, error: null }));
    vi.mocked(checkDuplicate).mockResolvedValueOnce({ exists: false });

    const req = createMockRequest({
      workspaceId: "ws-1",
      body: {
        bot_id: "11111111-1111-1111-1111-111111111111",
        question: "What is poset?",
        answer: "poset is an AI sales bot.",
      },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith({ status: "queued", documentId: "doc-faq-1" });
  });

  it("GET /:botId returns documents for bot", async () => {
    const handler = getRouteHandler(router, "get", "/:botId");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "bot-1" }, error: null }))
      .mockReturnValueOnce(
        queryChain({
          data: [{ id: "doc-1", file_name: "Guide", status: "ready" }],
          error: null,
          count: 1,
        })
      );

    const req = createMockRequest({
      workspaceId: "ws-1",
      params: { botId: "bot-1" },
      query: { page: 1, limit: 20 },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: [{ id: "doc-1", file_name: "Guide", status: "ready" }],
      total: 1,
      page: 1,
      limit: 20,
    });
  });

  it("GET /:botId returns 404 for unknown bot", async () => {
    const handler = getRouteHandler(router, "get", "/:botId");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "missing" } }));

    const req = createMockRequest({ workspaceId: "ws-1", params: { botId: "bot-missing" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "BOT_NOT_FOUND" }));
  });

  it("GET /status/:id validates UUID format", async () => {
    const handler = getRouteHandler(router, "get", "/status/:id");

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "bad-id" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it("GET /status/:id returns document status", async () => {
    const handler = getRouteHandler(router, "get", "/status/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(
      queryChain({
        data: { id: "11111111-1111-1111-1111-111111111111", status: "ready", chunk_count: 5 },
        error: null,
      })
    );

    const req = createMockRequest({
      workspaceId: "ws-1",
      params: { id: "11111111-1111-1111-1111-111111111111" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      data: { id: "11111111-1111-1111-1111-111111111111", status: "ready", chunk_count: 5 },
    });
  });

  it("GET /status/:id returns 404 when document does not exist", async () => {
    const handler = getRouteHandler(router, "get", "/status/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: { message: "missing" } }));

    const req = createMockRequest({
      workspaceId: "ws-1",
      params: { id: "11111111-1111-1111-1111-111111111111" },
    });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" }));
  });

  it("DELETE /:id deletes document", async () => {
    const handler = getRouteHandler(router, "delete", "/:id");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "doc-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ error: null }));

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "doc-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: "Document and embeddings deleted." });
  });

  it("DELETE /:id returns error when document is not found", async () => {
    const handler = getRouteHandler(router, "delete", "/:id");

    vi.mocked(supabaseAdmin.from).mockReturnValueOnce(queryChain({ data: null, error: null }));

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "doc-404" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, code: "NOT_FOUND" }));
  });

  it("DELETE /:id forwards delete failures", async () => {
    const handler = getRouteHandler(router, "delete", "/:id");

    vi.mocked(supabaseAdmin.from)
      .mockReturnValueOnce(queryChain({ data: { id: "doc-1" }, error: null }))
      .mockReturnValueOnce(queryChain({ error: { message: "delete failed" } }));

    const req = createMockRequest({ workspaceId: "ws-1", params: { id: "doc-1" } });
    const res = createMockResponse();
    const next = createMockNext();

    await handler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });
});
