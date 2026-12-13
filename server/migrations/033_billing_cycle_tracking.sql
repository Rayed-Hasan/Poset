-- Add billing cycle and trial tracking for workspaces
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS billing_cycle_start TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_converted BOOLEAN DEFAULT false;

UPDATE workspaces
SET billing_cycle_start = date_trunc('month', COALESCE(plan_expires_at, created_at))
WHERE billing_cycle_start IS NULL;

CREATE OR REPLACE FUNCTION expire_trials()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  rows_updated INTEGER;
BEGIN
  UPDATE workspaces
  SET
    plan = 'starter',
    plan_expires_at = NULL,
    trial_converted = false,
    is_usage_locked = true,
    updated_at = now()
  WHERE trial_ends_at IS NOT NULL
    AND trial_ends_at < now()
    AND trial_converted = false
    AND plan != 'starter';

  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RETURN rows_updated;
END;
$$;

CREATE OR REPLACE FUNCTION expire_subscriptions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  rows_updated INTEGER;
BEGIN
  UPDATE workspaces
  SET
    plan = 'starter',
    plan_expires_at = NULL,
    is_usage_locked = true,
    updated_at = now()
  WHERE plan IN ('growth', 'scale')
    AND plan_expires_at IS NOT NULL
    AND plan_expires_at < now()
    AND razorpay_subscription_id IS NULL;

  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RETURN rows_updated;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_workspaces_trial_ends
  ON workspaces(trial_ends_at)
  WHERE trial_ends_at IS NOT NULL AND trial_converted = false;

CREATE INDEX IF NOT EXISTS idx_workspaces_plan_expires
  ON workspaces(plan_expires_at)
  WHERE plan_expires_at IS NOT NULL AND plan IN ('growth', 'scale');
