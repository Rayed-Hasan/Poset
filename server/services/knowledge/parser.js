// =============================================================================
// Document Parser — Extract text from PDF, DOCX, and URLs
// services/knowledge/parser.js
//
// Supports:
//   - PDF  → pdf-parse
//   - DOCX → mammoth
//   - URL  → cheerio + node-fetch (HTML → text)
//   - TXT  → passthrough
// =============================================================================

import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

import mammoth from "mammoth";
import * as cheerio from "cheerio";
import fetch from "node-fetch";

/**
 * Parses a PDF buffer into plain text.
 *
 * @param {Buffer} buffer - Raw PDF file buffer
 * @returns {Promise<string>}
 */
export async function parsePDF(buffer) {
  if (!buffer || buffer.length === 0) {
    throw new Error("Empty PDF buffer.");
  }
  const result = await pdfParse(buffer);
  return (result.text || "").trim();
}

/**
 * Parses a DOCX buffer into plain text.
 *
 * @param {Buffer} buffer - Raw DOCX file buffer
 * @returns {Promise<string>}
 */
export async function parseDOCX(buffer) {
  if (!buffer || buffer.length === 0) {
    throw new Error("Empty DOCX buffer.");
  }
  const result = await mammoth.extractRawText({ buffer });
  return (result.value || "").trim();
}

/**
 * Scrapes a URL and returns the visible text content.
 * Strips scripts, styles, navigation, and other non-content elements.
 *
 * @param {string} url - The URL to scrape
 * @param {Object} options
 * @param {number} options.timeout - Request timeout in ms (default: 15000)
 * @returns {Promise<string>}
 */
export async function scrapeURL(url, options = {}) {
  const { timeout = 15000 } = options;

  if (!url || typeof url !== "string") {
    throw new Error("Invalid URL.");
  }

  let response;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    response = await fetch(url, {
      headers: {
        "User-Agent": "VeloraBot/1.0 (Knowledge Base Indexer)",
        Accept: "text/html,application/xhtml+xml,text/plain,*/*",
      },
      signal: controller.signal,
      redirect: "follow",
    });

    clearTimeout(timeoutId);
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error(`Request timed out after ${timeout}ms.`);
    }
    throw new Error(`Failed to fetch URL: ${err.message}`);
  }

  if (!response.ok) {
    throw new Error(`URL returned HTTP ${response.status}.`);
  }

  const contentType = response.headers.get("content-type") || "";
  const body = await response.text();

  // If it's plain text, return directly
  if (contentType.includes("text/plain")) {
    return body.trim();
  }

  // Parse HTML and extract text
  const $ = cheerio.load(body);

  // Remove unwanted elements
  $(
    "script, style, noscript, nav, header, footer, iframe, svg, " +
    "form, button, input, select, textarea, [role='navigation'], " +
    "[role='banner'], [role='complementary'], .nav, .navbar, .footer, " +
    ".sidebar, .menu, .ad, .advertisement, .cookie-banner"
  ).remove();

  // Extract text from main content areas first, then fall back to body
  const mainContent =
    $("main").text() ||
    $("article").text() ||
    $('[role="main"]').text() ||
    $("#content").text() ||
    $(".content").text() ||
    $("body").text();

  // Clean up whitespace
  const text = mainContent
    .replace(/\s+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!text || text.length < 10) {
    throw new Error("Could not extract meaningful content from URL.");
  }

  return text;
}

/**
 * Detects file type from filename/mimetype and parses accordingly.
 *
 * @param {Buffer} buffer - File buffer
 * @param {string} filename - Original filename
 * @param {string} mimetype - MIME type
 * @returns {Promise<string>} Extracted text
 */
export async function parseFile(buffer, filename, mimetype) {
  const ext = (filename || "").split(".").pop().toLowerCase();
  const mime = (mimetype || "").toLowerCase();

  if (ext === "pdf" || mime.includes("pdf")) {
    return parsePDF(buffer);
  }

  if (
    ext === "docx" ||
    mime.includes("wordprocessingml") ||
    mime.includes("officedocument")
  ) {
    return parseDOCX(buffer);
  }

  if (ext === "txt" || ext === "csv" || ext === "md" || mime.includes("text")) {
    return buffer.toString("utf-8").trim();
  }

  throw new Error(
    `Unsupported file type: .${ext} (${mime}). Supported: PDF, DOCX, TXT, CSV, MD.`
  );
}
