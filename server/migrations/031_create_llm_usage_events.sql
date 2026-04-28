-- Phase I: LLM usage and cost observability

CREATE TABLE IF NOT EXISTS llm_usage_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    operation TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'success',
    prompt_tokens INTEGER NOT NULL DEFAULT 0 CHECK (prompt_tokens >= 0),
    completion_tokens INTEGER NOT NULL DEFAULT 0 CHECK (completion_tokens >= 0),
    total_tokens INTEGER NOT NULL DEFAULT 0 CHECK (total_tokens >= 0),
    estimated_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_llm_usage_events_workspace_created_at
    ON llm_usage_events (workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_llm_usage_events_workspace_status_created_at
    ON llm_usage_events (workspace_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_llm_usage_events_workspace_provider_created_at
    ON llm_usage_events (workspace_id, provider, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_llm_usage_events_workspace_model_created_at
    ON llm_usage_events (workspace_id, model, created_at DESC);

ALTER TABLE llm_usage_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workspace members can read llm usage events" ON llm_usage_events;
CREATE POLICY "Workspace members can read llm usage events" ON llm_usage_events
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1
            FROM workspace_members wm
            WHERE wm.workspace_id = llm_usage_events.workspace_id
              AND wm.user_id = auth.uid()
        )
    );
