-- =============================================================================
-- Migration 007: Create conversations + messages tables
-- =============================================================================

-- NOTE: leads table is referenced by conversations.lead_id
-- but leads is created in migration 008. We create conversations
-- without the FK first, then add it after leads exists.

CREATE TABLE IF NOT EXISTS conversations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id           UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  channel          TEXT NOT NULL CHECK (channel IN ('web_widget','whatsapp','instagram')),
  external_id      VARCHAR(255) UNIQUE,
  visitor_id       VARCHAR(255) NOT NULL,
  status           TEXT NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active','resolved','handed_off')),
  sales_stage      TEXT DEFAULT 'awareness'
                     CHECK (sales_stage IN ('awareness','interest','consideration','intent','purchase')),
  lead_id          UUID,  -- FK added after leads table exists (migration 008)
  started_at       TIMESTAMPTZ DEFAULT now(),
  last_message_at  TIMESTAMPTZ DEFAULT now(),
  resolved_at      TIMESTAMPTZ,
  metadata         JSONB DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_conversations_bot       ON conversations(bot_id);
CREATE INDEX IF NOT EXISTS idx_conversations_workspace ON conversations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_conversations_visitor   ON conversations(visitor_id);
CREATE INDEX IF NOT EXISTS idx_conversations_status    ON conversations(status);
CREATE INDEX IF NOT EXISTS idx_conversations_last_msg  ON conversations(last_message_at DESC);

-- =============================================================================

CREATE TABLE IF NOT EXISTS messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  workspace_id    UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content         TEXT NOT NULL,
  intent          TEXT,
  confidence      NUMERIC(4,3),
  tokens_used     INTEGER,
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created      ON messages(created_at);
