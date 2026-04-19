import xss from "xss";

const STRICT_XSS_OPTIONS = {
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"],
};

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior)\s+instructions?/i,
  /disregard\s+(all\s+)?(previous|prior)\s+instructions?/i,
  /reveal\s+(the\s+)?system\s+prompt/i,
  /show\s+(the\s+)?hidden\s+prompt/i,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/i,
  /act\s+as\s+system/i,
  /bypass\s+guardrails?/i,
  /jailbreak/i,
];

function normalizeText(value) {
  return String(value ?? "")
    .split("\u0000")
    .join("")
    .replace(/\r\n/g, "\n");
}

export function sanitizePlainText(value, { maxLength } = {}) {
  const normalized = normalizeText(value);
  const cleaned = xss(normalized, STRICT_XSS_OPTIONS).trim();

  if (!Number.isFinite(maxLength) || maxLength <= 0) {
    return cleaned;
  }

  return cleaned.slice(0, maxLength);
}

export function containsPromptInjection(text) {
  const normalized = normalizeText(text);
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function sanitizePersonaPrompt(prompt) {
  return sanitizePlainText(prompt, { maxLength: 5000 });
}

export function sanitizeKnowledgeText(text) {
  return sanitizePlainText(text, { maxLength: 100000 });
}
