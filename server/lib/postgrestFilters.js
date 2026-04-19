// PostgREST filter helpers - see docs/SERVICE_ROLE_AUDIT.md
export function sanitizePostgrestOrSearch(raw) {
  const s = String(raw ?? "")
    .normalize("NFKC")
    .split("\0")
    .join("");
  return s.replace(/[(),%_]/g, "").trim();
}
