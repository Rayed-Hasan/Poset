// =============================================================================
// Document Parser — Extract text from PDF, DOCX, and URLs (SSRF Protected)
// =============================================================================
// Supports:
//   - PDF  → pdf-parse
//   - DOCX → mammoth
//   - URL  → cheerio + node-fetch (HTML → text) — with SSRF protection
//   - TXT  → passthrough
// =============================================================================

import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

import mammoth from "mammoth";
import * as cheerio from "cheerio";
import fetch from "node-fetch";
import dns from "dns";
import { promisify } from "util";

const lookup = promisify(dns.lookup);

// =============================================================================
// SSRF Protection Configuration
// =============================================================================

// Private IP ranges that must be blocked (RFC 1918 + others)
const PRIVATE_IP_RANGES = [
  // Loopback
  { start: ipToLong("127.0.0.0"), end: ipToLong("127.255.255.255") },
  // RFC 1918 Private
  { start: ipToLong("10.0.0.0"), end: ipToLong("10.255.255.255") },
  { start: ipToLong("172.16.0.0"), end: ipToLong("172.31.255.255") },
  { start: ipToLong("192.168.0.0"), end: ipToLong("192.168.255.255") },
  // Link-local (RFC 3927)
  { start: ipToLong("169.254.0.0"), end: ipToLong("169.254.255.255") },
  // Carrier-grade NAT (RFC 6598)
  { start: ipToLong("100.64.0.0"), end: ipToLong("100.127.255.255") },
  // Docker bridge default
  { start: ipToLong("172.17.0.0"), end: ipToLong("172.17.255.255") },
  // Kubernetes service CIDR (common default)
  { start: ipToLong("10.96.0.0"), end: ipToLong("10.111.255.255") },
];

// Blocked hostnames (metadata services, etc.)
const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google.internal",
  "metadata.azure.com",
  "169.254.169.254", // AWS/GCP/Azure metadata
  "instance-data",
  "instance-data.ec2.internal",
]);

// Allowed schemes
const ALLOWED_SCHEMES = new Set(["http:", "https:"]);

// Maximum redirect hops
const MAX_REDIRECTS = 5;

/**
 * Convert IP string to long integer for range comparison
 */
function ipToLong(ip) {
  const parts = ip.split(".").map(Number);
  return (parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3];
}

/**
 * Check if an IP address is in a private/reserved range
 */
function isPrivateIP(ip) {
  if (!ip || typeof ip !== "string") return false;
  // Handle IPv6 loopback
  if (ip === "::1" || ip === "::ffff:127.0.0.1") return true;
  
  // Handle IPv4-mapped IPv6
  const ipv4Match = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  const checkIp = ipv4Match ? ipv4Match[1] : ip;
  
  // Validate IPv4 format
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(checkIp)) return false;
  
  const ipLong = ipToLong(checkIp);
  
  for (const range of PRIVATE_IP_RANGES) {
    if (ipLong >= range.start && ipLong <= range.end) {
      return true;
    }
  }
  
  return false;
}

/**
 * Validate URL against SSRF protection rules
 */
function validateURL(urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    throw new Error("Invalid URL format.");
  }

  // Check scheme
  if (!ALLOWED_SCHEMES.has(url.protocol)) {
    throw new Error(`URL scheme ${url.protocol} not allowed. Only HTTP/HTTPS permitted.`);
  }

  // Check hostname
  const hostname = url.hostname.toLowerCase();
  
  // Block known bad hostnames
  if (BLOCKED_HOSTNAMES.has(hostname)) {
    throw new Error("Access to this hostname is blocked.");
  }

  // Block localhost variants
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "0.0.0.0") {
    throw new Error("Access to localhost is blocked.");
  }

  // Resolve hostname to IP and check against private ranges
  // Note: We do this asynchronously in the actual fetch, but we can do a quick check here
  // for obvious private IPs in the URL itself
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) {
    if (isPrivateIP(hostname)) {
      throw new Error("Access to private IP addresses is blocked.");
    }
  }

  return url;
}

/**
 * Perform DNS resolution and validate IPs before connecting
 */
async function resolveAndValidate(hostname) {
  try {
    const results = await lookup(hostname, { family: 4 });
    
    // Check all resolved IPs
    if (Array.isArray(results)) {
      for (const { address } of results) {
        if (isPrivateIP(address)) {
          throw new Error(`Hostname resolves to private IP: ${address}`);
        }
      }
    } else {
      if (isPrivateIP(results.address)) {
        throw new Error(`Hostname resolves to private IP: ${results.address}`);
      }
    }
  } catch (err) {
    if (err.code === "ENOTFOUND" || err.code === "ENODATA") {
      throw new Error(`DNS resolution failed for ${hostname}`);
    }
    throw err;
  }
}

/**
 * Scrapes a URL and returns the visible text content.
 * Includes comprehensive SSRF protection.
 *
 * @param {string} url - The URL to scrape
 * @param {Object} options
 * @param {number} options.timeout - Request timeout in ms (default: 15000)
 * @returns {Promise<string>}
 */
export async function scrapeURL(url, options = {}) {
  const { timeout = 15000 } = options;

  // Step 1: Validate URL format and basic rules
  const parsedUrl = validateURL(url);
  const hostname = parsedUrl.hostname.toLowerCase();

  // Step 2: DNS resolution with private IP check
  await resolveAndValidate(hostname);

  // Step 3: Fetch with redirect tracking and validation
  let response;
  let currentUrl = url;
  let redirectCount = 0;

  while (redirectCount <= MAX_REDIRECTS) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      response = await fetch(currentUrl, {
        method: "GET",
        headers: {
          "User-Agent": "posetBot/1.0 (Knowledge Base Indexer)",
          Accept: "text/html,application/xhtml+xml,text/plain,*/*",
        },
        signal: controller.signal,
        redirect: "manual", // Handle redirects manually to validate each hop
      });

      clearTimeout(timeoutId);
    } catch (err) {
      if (err.name === "AbortError") {
        throw new Error(`Request timed out after ${timeout}ms.`);
      }
      throw new Error(`Failed to fetch URL: ${err.message}`);
    }

    // Handle redirects manually
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new Error(`Redirect without Location header (HTTP ${response.status})`);
      }

      // Resolve relative redirects
      let nextUrl;
      try {
        nextUrl = new URL(location, currentUrl).toString();
      } catch {
        throw new Error(`Invalid redirect URL: ${location}`);
      }

      // Validate redirect target
      validateURL(nextUrl);
      const nextHostname = new URL(nextUrl).hostname.toLowerCase();
      await resolveAndValidate(nextHostname);

      currentUrl = nextUrl;
      redirectCount++;
      continue;
    }

    // Not a redirect, break
    break;
  }

  if (redirectCount > MAX_REDIRECTS) {
    throw new Error(`Too many redirects (max ${MAX_REDIRECTS})`);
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
 * Parses a PDF buffer into plain text.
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
 */
export async function parseDOCX(buffer) {
  if (!buffer || buffer.length === 0) {
    throw new Error("Empty DOCX buffer.");
  }
  const result = await mammoth.extractRawText({ buffer });
  return (result.value || "").trim();
}

/**
 * Detects file type from filename/mimetype and parses accordingly.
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

export { validateURL, isPrivateIP, resolveAndValidate };