-- =============================================================================
-- Migration 011: Enable RLS + Create isolation policies on ALL tenant tables
-- =============================================================================

-- ===== workspaces =====
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;

CREATE POLICY workspaces_isolation ON workspaces
  FOR ALL USING (
    id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== workspace_members =====
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY workspace_members_isolation ON workspace_members
  FOR ALL USING (
    user_id = auth.uid()
    OR workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- ===== bots =====
ALTER TABLE bots ENABLE ROW LEVEL SECURITY;

CREATE POLICY bots_isolation ON bots
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== knowledge_base_documents =====
ALTER TABLE knowledge_base_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY kb_docs_isolation ON knowledge_base_documents
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== embeddings =====
ALTER TABLE embeddings ENABLE ROW LEVEL SECURITY;

CREATE POLICY embeddings_isolation ON embeddings
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== conversations =====
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY conversations_isolation ON conversations
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== messages =====
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY messages_isolation ON messages
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== leads =====
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY leads_isolation ON leads
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== lead_notes =====
ALTER TABLE lead_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY lead_notes_isolation ON lead_notes
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== integrations =====
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY integrations_isolation ON integrations
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== workflows =====
ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;

CREATE POLICY workflows_isolation ON workflows
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()
    )
  );

-- ===== workflow_steps (inherits via workflow_id → workflows → workspace_id) =====
-- workflow_steps doesn't have workspace_id directly, so we join through workflows
ALTER TABLE workflow_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY workflow_steps_isolation ON workflow_steps
  FOR ALL USING (
    workflow_id IN (
      SELECT id FROM workflows
      WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members
        WHERE user_id = auth.uid()
      )
    )
  );
