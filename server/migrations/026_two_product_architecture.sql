-- =============================================================================
-- Migration 026: Two-product architecture support
-- =============================================================================

-- Track whether a workspace is using WhatsApp or widget-only mode
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS primary_channel TEXT NOT NULL DEFAULT 'widget'
    CHECK (primary_channel IN ('widget', 'whatsapp', 'both'));

-- Track source of signup for analytics (helps identify Support vs Growth path)
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS signup_source TEXT DEFAULT 'direct'
    CHECK (signup_source IN ('direct', 'interakt_migration', 'zoko_migration', 'organic', 'referral'));

-- Index for channel-based filtering
CREATE INDEX IF NOT EXISTS idx_workspaces_primary_channel
  ON workspaces(primary_channel);
