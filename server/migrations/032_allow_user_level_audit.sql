-- =============================================================================
-- Migration 032: Allow user-level audit events (no workspace)
-- MFA and auth events don't have a workspace context.
-- =============================================================================

ALTER TABLE audit_logs ALTER COLUMN workspace_id DROP NOT NULL;

-- Add an index for user-level audit queries (no workspace filter)
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_action ON audit_logs(user_id, action);
