-- =============================================================================
-- Migration 014: Add content_hash for duplicate detection
-- =============================================================================

ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64);

-- Prevent duplicate documents within the same workspace
CREATE UNIQUE INDEX IF NOT EXISTS idx_kb_docs_content_hash
  ON knowledge_base_documents(workspace_id, content_hash)
  WHERE content_hash IS NOT NULL;

-- Update workspaces table to support Razorpay
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS razorpay_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_subscription_id TEXT;

SELECT 'Migration 014 complete: content_hash + razorpay columns added.' AS status;
