// =============================================================================
// Unit Tests - Knowledge Parser
// server/tests/unit/services/knowledge.parser.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from "vitest";
import fetch from "node-fetch";
import mammoth from "mammoth";
import {
  parsePDF,
  parseDOCX,
  scrapeURL,
  parseFile,
} from "../../../services/knowledge/parser.js";

vi.mock("node-fetch", () => ({
  default: vi.fn(),
}));

vi.mock("mammoth", () => ({
  default: {
    extractRawText: vi.fn(),
  },
}));

vi.mock("dns", () => ({
  default: {
    lookup: (_hostname, _options, cb) => {
      const callback = typeof _options === 'function' ? _options : cb;
      callback(null, '93.184.216.34', 4);
    },
  },
  lookup: (_hostname, _options, cb) => {
    const callback = typeof _options === 'function' ? _options : cb;
    callback(null, '93.184.216.34', 4);
  },
}));

describe("parsePDF", () => {
  it("throws for empty PDF buffer", async () => {
    await expect(parsePDF(Buffer.alloc(0))).rejects.toThrow("Empty PDF buffer.");
  });
});

describe("parseDOCX", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws for empty DOCX buffer", async () => {
    await expect(parseDOCX(Buffer.alloc(0))).rejects.toThrow("Empty DOCX buffer.");
  });

  it("extracts and trims DOCX text", async () => {
    vi.mocked(mammoth.extractRawText).mockResolvedValueOnce({ value: "  Parsed DOCX text  " });

    const result = await parseDOCX(Buffer.from("not-real-docx"));
    expect(result).toBe("Parsed DOCX text");
  });
});

describe("scrapeURL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws for invalid URL input", async () => {
    await expect(scrapeURL(123)).rejects.toThrow("Invalid URL");
  });

  it("returns trimmed plain text response", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: { get: vi.fn().mockReturnValue("text/plain") },
      text: vi.fn().mockResolvedValue("  plain text body  "),
    });

    const result = await scrapeURL("https://example.com");
    expect(result).toBe("plain text body");
  });

  it("extracts meaningful text from HTML", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: { get: vi.fn().mockReturnValue("text/html") },
      text: vi.fn().mockResolvedValue(
        "<html><body><header>Header</header><main>Hello <b>poset</b> world.</main><footer>Footer</footer></body></html>"
      ),
    });

    const result = await scrapeURL("https://example.com/page");
    expect(result).toContain("Hello poset world.");
    expect(result).not.toContain("Header");
    expect(result).not.toContain("Footer");
  });

  it("throws when HTTP response is not ok", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 503,
      headers: { get: vi.fn().mockReturnValue("text/plain") },
      text: vi.fn().mockResolvedValue("Service unavailable"),
    });

    await expect(scrapeURL("https://example.com/down")).rejects.toThrow("URL returned HTTP 503.");
  });

  it("throws timeout error for aborted fetch", async () => {
    vi.mocked(fetch).mockRejectedValueOnce({ name: "AbortError" });

    await expect(scrapeURL("https://slow.example.com", { timeout: 1 })).rejects.toThrow(
      "Request timed out"
    );
  });

  it("throws when meaningful content cannot be extracted", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: { get: vi.fn().mockReturnValue("text/html") },
      text: vi.fn().mockResolvedValue("<html><body><main>short</main></body></html>"),
    });

    await expect(scrapeURL("https://example.com/short")).rejects.toThrow(
      "Could not extract meaningful content"
    );
  });
});

describe("parseFile", () => {
  it("parses plain text formats directly", async () => {
    const result = await parseFile(Buffer.from("  hello from txt  "), "notes.txt", "text/plain");
    expect(result).toBe("hello from txt");
  });

  it("parses markdown by extension", async () => {
    const result = await parseFile(Buffer.from("# Heading\nBody"), "guide.md", "application/octet-stream");
    expect(result).toContain("Heading");
  });

  it("throws for unsupported file type", async () => {
    await expect(parseFile(Buffer.from("abc"), "archive.zip", "application/zip")).rejects.toThrow(
      "Unsupported file type"
    );
  });
});
