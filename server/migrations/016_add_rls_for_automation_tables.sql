-- =============================================================================
-- Migration 016: Enable RLS for rules + automation_logs
-- =============================================================================

ALTER TABLE rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY rules_isolation ON rules
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

ALTER TABLE automation_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY automation_logs_isolation ON automation_logs
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );
