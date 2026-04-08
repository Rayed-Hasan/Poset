// =============================================================================
// Content Hasher — SHA-256 for duplicate detection
// services/knowledge/hasher.js
// =============================================================================

import crypto from "crypto";

/**
 * Generates a SHA-256 hex digest for the given content.
 * Used to prevent ingesting the same document twice.
 *
 * @param {string|Buffer} content
 * @returns {string} 64-char hex string
 */
export function hashContent(content) {
  if (!content) return null;
  const data = typeof content === "string" ? content : content.toString("utf-8");
  return crypto.createHash("sha256").update(data.trim()).digest("hex");
}

/**
 * Checks if a document with this hash already exists in the workspace.
 *
 * @param {import("@supabase/supabase-js").SupabaseClient} supabase
 * @param {string} workspaceId
 * @param {string} contentHash
 * @returns {Promise<{exists: boolean, documentId?: string}>}
 */
export async function checkDuplicate(supabase, workspaceId, contentHash) {
  if (!contentHash) return { exists: false };

  const { data } = await supabase
    .from("knowledge_base_documents")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("content_hash", contentHash)
    .single();

  return data ? { exists: true, documentId: data.id } : { exists: false };
}
