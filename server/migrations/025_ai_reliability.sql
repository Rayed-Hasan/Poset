-- =============================================================================
-- Migration 025: AI reliability improvements
-- Adds: guardrails config, conversation summary storage, confidence logging
-- =============================================================================

-- Add guardrails JSONB column to bots table
ALTER TABLE bots
  ADD COLUMN IF NOT EXISTS guardrails JSONB DEFAULT '{
    "never": [],
    "always": [],
    "escalate_topics": []
  }';

-- Add AI summary columns to conversations
ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS ai_summary TEXT,
  ADD COLUMN IF NOT EXISTS ai_summary_message_count INTEGER DEFAULT 0;

-- Add confidence tier logging to messages (for analytics + debugging)
ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS confidence_tier TEXT
    CHECK (confidence_tier IN ('HIGH_CONFIDENCE', 'MEDIUM_CONFIDENCE', 'NO_CONTEXT')),
  ADD COLUMN IF NOT EXISTS top_similarity NUMERIC(5,4);

-- Index for confidence analytics
CREATE INDEX IF NOT EXISTS idx_messages_confidence
  ON messages(confidence_tier)
  WHERE confidence_tier IS NOT NULL;

-- Comment describing guardrails JSONB structure
COMMENT ON COLUMN bots.guardrails IS
  'Workspace-level AI constraints. Structure: { never: string[], always: string[], escalate_topics: string[] }';
