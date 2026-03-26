-- =============================================================================
-- Migration 013: pgvector similarity search RPC function
-- Required by the RAG pipeline's searchSimilarChunks()
--
-- Run this in Supabase SQL Editor AFTER the 000_run_all.sql migration.
-- =============================================================================

CREATE OR REPLACE FUNCTION match_embeddings(
  query_embedding VECTOR(1536),
  match_bot_id UUID,
  match_count INT DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    e.id,
    e.content,
    e.metadata,
    1 - (e.embedding <=> query_embedding) AS similarity
  FROM embeddings e
  WHERE e.bot_id = match_bot_id
  ORDER BY e.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
