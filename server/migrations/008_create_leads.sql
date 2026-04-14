-- =============================================================================
-- Migration 008: Create leads + lead_notes tables
-- =============================================================================

CREATE TABLE IF NOT EXISTS leads (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bot_id           UUID NOT NULL REFERENCES bots(id),
  conversation_id  UUID REFERENCES conversations(id),
  name             VARCHAR(255),
  email            VARCHAR(255),
  phone            VARCHAR(50),
  channel          TEXT NOT NULL CHECK (channel IN ('web_widget','whatsapp','instagram')),
  query_summary    TEXT,
  status           TEXT NOT NULL DEFAULT 'new'
                     CHECK (status IN ('new','contacted','qualified','proposal','converted','lost')),
  score            INTEGER DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  tags             TEXT[] DEFAULT '{}',
  opted_out        BOOLEAN DEFAULT FALSE,
  opted_out_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (workspace_id, email),
  UNIQUE NULLS NOT DISTINCT (workspace_id, phone)
);

CREATE INDEX IF NOT EXISTS idx_leads_workspace ON leads(workspace_id);
CREATE INDEX IF NOT EXISTS idx_leads_status    ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_score     ON leads(score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_created   ON leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_email     ON leads(workspace_id, email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leads_phone     ON leads(workspace_id, phone) WHERE phone IS NOT NULL;

-- Add the FK from conversations to leads now that leads table exists
ALTER TABLE conversations
  ADD CONSTRAINT fk_conversations_lead
  FOREIGN KEY (lead_id) REFERENCES leads(id);

-- =============================================================================

CREATE TABLE IF NOT EXISTS lead_notes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id      UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  author_id    UUID NOT NULL REFERENCES users(id),
  content      TEXT NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now()
);
