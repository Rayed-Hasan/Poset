-- =============================================================================
-- Migration 004: Create bots table
-- =============================================================================

CREATE TABLE IF NOT EXISTS bots (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name             VARCHAR(255) NOT NULL,
  persona_prompt   TEXT NOT NULL,
  fallback_message TEXT NOT NULL DEFAULT 'I''m not sure about that. Let me connect you with a team member.',
  widget_config    JSONB DEFAULT '{
    "primaryColor": "#6C63FF",
    "greeting": "Hi! How can I help you today?",
    "position": "bottom-right"
  }',
  is_active        BOOLEAN DEFAULT TRUE,
  api_key          TEXT UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bots_workspace ON bots(workspace_id);
CREATE INDEX IF NOT EXISTS idx_bots_api_key   ON bots(api_key);
