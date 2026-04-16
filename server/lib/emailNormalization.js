// =============================================================================
// Email normalization helpers used during registration and abuse checks.
// =============================================================================

const GMAIL_DOMAINS = new Set(["gmail.com", "googlemail.com"]);

/**
 * Normalizes an email address for duplicate detection.
 * - Lowercases everything
 * - Removes plus aliases for all providers
 * - Removes dots for Gmail / Googlemail local part
 * - Canonicalizes googlemail.com to gmail.com
 */
export function normalizeEmailAddress(rawEmail) {
  const email = String(rawEmail ?? "").trim().toLowerCase();

  if (!email || !email.includes("@")) {
    return email;
  }

  const atIndex = email.lastIndexOf("@");
  let localPart = email.slice(0, atIndex);
  let domainPart = email.slice(atIndex + 1);

  if (!localPart || !domainPart) {
    return email;
  }

  // Plus aliases are ignored by many providers and are a common abuse vector.
  localPart = localPart.split("+")[0];

  if (GMAIL_DOMAINS.has(domainPart)) {
    localPart = localPart.replace(/\./g, "");
    domainPart = "gmail.com";
  }

  return `${localPart}@${domainPart}`;
}
