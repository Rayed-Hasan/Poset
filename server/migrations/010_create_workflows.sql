-- =============================================================================
-- Migration 010: Create workflows + workflow_steps tables
-- =============================================================================

CREATE TABLE IF NOT EXISTS workflows (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bot_id       UUID NOT NULL REFERENCES bots(id),
  name         VARCHAR(255) NOT NULL,
  is_active    BOOLEAN DEFAULT FALSE,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN
    ('message_received','intent_detected','lead_captured','inactivity','score_threshold')),
  trigger_config JSONB DEFAULT '{}',
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workflows_workspace ON workflows(workspace_id);

-- =============================================================================

CREATE TABLE IF NOT EXISTS workflow_steps (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id  UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  step_order   INTEGER NOT NULL,
  action_type  TEXT NOT NULL CHECK (action_type IN
    ('send_message','update_lead_status','add_tag','send_email','webhook_post')),
  config       JSONB NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workflow_steps_workflow ON workflow_steps(workflow_id);
