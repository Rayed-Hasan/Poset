-- =============================================================================
-- Migration 023: Monthly workspace reports
-- =============================================================================

CREATE TABLE IF NOT EXISTS monthly_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('starter', 'growth', 'scale')),
  model_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'generating', 'completed', 'failed')),
  metrics_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_markdown TEXT,
  generated_at TIMESTAMPTZ,
  email_sent_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, month_key)
);

CREATE INDEX IF NOT EXISTS idx_monthly_reports_workspace_month
  ON monthly_reports (workspace_id, month_key DESC);

CREATE INDEX IF NOT EXISTS idx_monthly_reports_status
  ON monthly_reports (status);