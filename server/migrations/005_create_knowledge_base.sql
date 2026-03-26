-- =============================================================================
-- Migration 005: Create knowledge_base_documents table
-- =============================================================================

CREATE TABLE IF NOT EXISTS knowledge_base_documents (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id        UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source_type   TEXT NOT NULL CHECK (source_type IN ('pdf','docx','txt','csv','url','manual_faq')),
  source_url    TEXT,
  file_path     TEXT,
  file_name     VARCHAR(500),
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','processing','ready','failed')),
  chunk_count   INTEGER DEFAULT 0,
  error_message TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kb_docs_bot       ON knowledge_base_documents(bot_id);
CREATE INDEX IF NOT EXISTS idx_kb_docs_workspace ON knowledge_base_documents(workspace_id);
