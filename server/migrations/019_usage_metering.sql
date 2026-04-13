-- 019_usage_metering.sql

-- Add plan_limits JSONB for runtime enforcement without hardcoding limits
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS usage_reset_at TIMESTAMPTZ DEFAULT date_trunc('month', now()),
  ADD COLUMN IF NOT EXISTS is_usage_locked BOOLEAN DEFAULT false;

-- Normalize legacy plan naming and enforce current plan catalog
UPDATE workspaces
SET plan = 'scale'
WHERE plan = 'pro';

ALTER TABLE workspaces DROP CONSTRAINT IF EXISTS workspaces_plan_check;
ALTER TABLE workspaces
  ADD CONSTRAINT workspaces_plan_check CHECK (plan IN ('starter', 'growth', 'scale'));

-- Index for fast plan + usage queries
CREATE INDEX IF NOT EXISTS idx_workspaces_plan ON workspaces(plan);
CREATE INDEX IF NOT EXISTS idx_workspaces_locked ON workspaces(is_usage_locked) WHERE is_usage_locked = true;

-- Function: reset all workspace counts on the 1st of each month
-- Call this from a BullMQ cron job, not a DB cron (for observability)
CREATE OR REPLACE FUNCTION reset_monthly_usage()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  rows_updated INTEGER;
BEGIN
  UPDATE workspaces
  SET
    conversation_count_this_month = 0,
    is_usage_locked = false,
    usage_reset_at = date_trunc('month', now())
  WHERE usage_reset_at < date_trunc('month', now());

  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RETURN rows_updated;
END;
$$;
