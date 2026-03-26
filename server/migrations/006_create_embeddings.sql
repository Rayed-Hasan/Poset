-- =============================================================================
-- Migration 006: Create embeddings table with HNSW index
-- Requires pgvector extension (migration 001)
-- =============================================================================

CREATE TABLE IF NOT EXISTS embeddings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id   UUID NOT NULL REFERENCES knowledge_base_documents(id) ON DELETE CASCADE,
  bot_id        UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  chunk_index   INTEGER NOT NULL,
  content       TEXT NOT NULL,
  embedding     VECTOR(1536) NOT NULL,
  metadata      JSONB DEFAULT '{}',
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- HNSW index for fast approximate nearest-neighbor search
CREATE INDEX IF NOT EXISTS idx_embeddings_hnsw ON embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Scoped retrieval index (always filter by bot_id)
CREATE INDEX IF NOT EXISTS idx_embeddings_bot       ON embeddings(bot_id);
CREATE INDEX IF NOT EXISTS idx_embeddings_workspace ON embeddings(workspace_id);
