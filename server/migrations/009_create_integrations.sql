-- =============================================================================
-- Migration 009: Create integrations table
-- =============================================================================

CREATE TABLE IF NOT EXISTS integrations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id          UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bot_id                UUID NOT NULL REFERENCES bots(id),
  type                  TEXT NOT NULL CHECK (type IN ('whatsapp','email','slack')),
  status                TEXT NOT NULL DEFAULT 'disconnected'
                          CHECK (status IN ('connected','disconnected','error')),
  meta_phone_number_id  VARCHAR(255) UNIQUE,
  meta_waba_id          VARCHAR(255),
  meta_access_token     TEXT,
  config                JSONB DEFAULT '{}',
  connected_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_integrations_workspace ON integrations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_integrations_phone     ON integrations(meta_phone_number_id)
  WHERE meta_phone_number_id IS NOT NULL;
