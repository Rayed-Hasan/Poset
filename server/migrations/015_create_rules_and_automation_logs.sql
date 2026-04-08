-- =============================================================================
-- Migration 015: Create rules + automation_logs tables
-- =============================================================================

CREATE TABLE IF NOT EXISTS rules (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bot_id       UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  name         VARCHAR(255) NOT NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('onLeadScoreIncreased','onSalesStageUpdated','onNewMessage')),
  condition    JSONB NOT NULL,
  action_type  TEXT NOT NULL CHECK (action_type IN ('slack','email','webhook')),
  action_config JSONB NOT NULL DEFAULT '{}',
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rules_workspace ON rules(workspace_id);
CREATE INDEX IF NOT EXISTS idx_rules_bot ON rules(bot_id);
CREATE INDEX IF NOT EXISTS idx_rules_trigger ON rules(trigger_type);
CREATE INDEX IF NOT EXISTS idx_rules_active ON rules(is_active);

CREATE TABLE IF NOT EXISTS automation_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  rule_id      UUID REFERENCES rules(id) ON DELETE SET NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('onLeadScoreIncreased','onSalesStageUpdated','onNewMessage')),
  action_type  TEXT NOT NULL CHECK (action_type IN ('slack','email','webhook')),
  payload      JSONB NOT NULL DEFAULT '{}',
  status       TEXT NOT NULL CHECK (status IN ('success','failed')),
  error_message TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_automation_logs_workspace ON automation_logs(workspace_id);
CREATE INDEX IF NOT EXISTS idx_automation_logs_rule ON automation_logs(rule_id);
CREATE INDEX IF NOT EXISTS idx_automation_logs_created ON automation_logs(created_at DESC);
