-- =============================================================================
-- VELORA — Complete Database Setup (Run ALL at once)
-- Paste this ENTIRE file into Supabase SQL Editor → Click "Run"
-- =============================================================================


-- ===================== 001: pgvector =====================
CREATE EXTENSION IF NOT EXISTS vector;


-- ===================== 002: users =====================
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  full_name     VARCHAR(255) NOT NULL,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NULL)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();


-- ===================== 003: workspaces + members =====================
CREATE TABLE IF NOT EXISTS workspaces (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             VARCHAR(255) NOT NULL,
  slug             VARCHAR(100) UNIQUE NOT NULL,
  plan             TEXT NOT NULL DEFAULT 'starter'
                     CHECK (plan IN ('starter', 'growth', 'pro')),
  plan_expires_at  TIMESTAMPTZ,
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  conversation_count_this_month INTEGER DEFAULT 0,
  settings         JSONB DEFAULT '{}',
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workspaces_owner ON workspaces(owner_id);
CREATE INDEX IF NOT EXISTS idx_workspaces_slug  ON workspaces(slug);

CREATE TABLE IF NOT EXISTS workspace_members (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role          TEXT NOT NULL DEFAULT 'member'
                  CHECK (role IN ('admin', 'member', 'viewer')),
  invited_by    UUID REFERENCES users(id),
  joined_at     TIMESTAMPTZ DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_workspace_members_workspace ON workspace_members(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user      ON workspace_members(user_id);


-- ===================== 004: bots =====================
CREATE TABLE IF NOT EXISTS bots (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name             VARCHAR(255) NOT NULL,
  persona_prompt   TEXT NOT NULL,
  fallback_message TEXT NOT NULL DEFAULT 'I''m not sure about that. Let me connect you with a team member.',
  widget_config    JSONB DEFAULT '{"primaryColor": "#6C63FF", "greeting": "Hi! How can I help you today?", "position": "bottom-right"}',
  is_active        BOOLEAN DEFAULT TRUE,
  api_key          TEXT UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bots_workspace ON bots(workspace_id);
CREATE INDEX IF NOT EXISTS idx_bots_api_key   ON bots(api_key);


-- ===================== 005: knowledge_base_documents =====================
CREATE TABLE IF NOT EXISTS knowledge_base_documents (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id        UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source_type   TEXT NOT NULL CHECK (source_type IN ('pdf','docx','txt','csv','url','manual_faq')),
  source_url    TEXT,
  file_path     TEXT,
  file_name     VARCHAR(500),
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','processing','ready','failed')),
  chunk_count   INTEGER DEFAULT 0,
  error_message TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kb_docs_bot       ON knowledge_base_documents(bot_id);
CREATE INDEX IF NOT EXISTS idx_kb_docs_workspace ON knowledge_base_documents(workspace_id);


-- ===================== 006: embeddings =====================
CREATE TABLE IF NOT EXISTS embeddings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id   UUID NOT NULL REFERENCES knowledge_base_documents(id) ON DELETE CASCADE,
  bot_id        UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  chunk_index   INTEGER NOT NULL,
  content       TEXT NOT NULL,
  embedding     VECTOR(1536) NOT NULL,
  metadata      JSONB DEFAULT '{}',
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_embeddings_hnsw ON embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS idx_embeddings_bot       ON embeddings(bot_id);
CREATE INDEX IF NOT EXISTS idx_embeddings_workspace ON embeddings(workspace_id);


-- ===================== 007: conversations + messages =====================
CREATE TABLE IF NOT EXISTS conversations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id           UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  channel          TEXT NOT NULL CHECK (channel IN ('web_widget','whatsapp','instagram')),
  external_id      VARCHAR(255) UNIQUE,
  visitor_id       VARCHAR(255) NOT NULL,
  status           TEXT NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active','resolved','handed_off')),
  sales_stage      TEXT DEFAULT 'awareness'
                     CHECK (sales_stage IN ('awareness','interest','consideration','intent','purchase')),
  lead_id          UUID,
  started_at       TIMESTAMPTZ DEFAULT now(),
  last_message_at  TIMESTAMPTZ DEFAULT now(),
  resolved_at      TIMESTAMPTZ,
  metadata         JSONB DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_conversations_bot       ON conversations(bot_id);
CREATE INDEX IF NOT EXISTS idx_conversations_workspace ON conversations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_conversations_visitor   ON conversations(visitor_id);
CREATE INDEX IF NOT EXISTS idx_conversations_status    ON conversations(status);
CREATE INDEX IF NOT EXISTS idx_conversations_last_msg  ON conversations(last_message_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  workspace_id    UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content         TEXT NOT NULL,
  intent          TEXT,
  confidence      NUMERIC(4,3),
  tokens_used     INTEGER,
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created      ON messages(created_at);


-- ===================== 008: leads + lead_notes =====================
CREATE TABLE IF NOT EXISTS leads (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bot_id           UUID NOT NULL REFERENCES bots(id),
  conversation_id  UUID REFERENCES conversations(id),
  name             VARCHAR(255),
  email            VARCHAR(255),
  phone            VARCHAR(50),
  channel          TEXT NOT NULL CHECK (channel IN ('web_widget','whatsapp','instagram')),
  query_summary    TEXT,
  status           TEXT NOT NULL DEFAULT 'new'
                     CHECK (status IN ('new','contacted','qualified','proposal','converted','lost')),
  score            INTEGER DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  tags             TEXT[] DEFAULT '{}',
  opted_out        BOOLEAN DEFAULT FALSE,
  opted_out_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (workspace_id, email),
  UNIQUE NULLS NOT DISTINCT (workspace_id, phone)
);

CREATE INDEX IF NOT EXISTS idx_leads_workspace ON leads(workspace_id);
CREATE INDEX IF NOT EXISTS idx_leads_status    ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_score     ON leads(score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_created   ON leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_email     ON leads(workspace_id, email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leads_phone     ON leads(workspace_id, phone) WHERE phone IS NOT NULL;

-- Add deferred FK from conversations → leads
ALTER TABLE conversations
  ADD CONSTRAINT fk_conversations_lead
  FOREIGN KEY (lead_id) REFERENCES leads(id);

CREATE TABLE IF NOT EXISTS lead_notes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id      UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  author_id    UUID NOT NULL REFERENCES users(id),
  content      TEXT NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now()
);


-- ===================== 009: integrations =====================
CREATE TABLE IF NOT EXISTS integrations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id          UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bot_id                UUID REFERENCES bots(id),
  channel               TEXT CHECK (channel IN ('whatsapp','instagram')),
  type                  TEXT NOT NULL CHECK (type IN ('whatsapp','instagram','email','slack')),
  status                TEXT NOT NULL DEFAULT 'disconnected'
                          CHECK (status IN ('connected','disconnected','error')),
  meta_phone_number_id  VARCHAR(255) UNIQUE,
  meta_waba_id          VARCHAR(255),
  meta_business_account_id VARCHAR(255),
  meta_access_token     TEXT,
  config                JSONB DEFAULT '{}',
  connected_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_integrations_workspace ON integrations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_integrations_phone     ON integrations(meta_phone_number_id)
  WHERE meta_phone_number_id IS NOT NULL;


-- ===================== 010: workflows =====================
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

-- ===================== 015: automation rules + logs =====================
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


-- ===================== 011: RLS Policies =====================

ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY workspaces_isolation ON workspaces
  FOR ALL USING (
    id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY workspace_members_isolation ON workspace_members
  FOR ALL USING (
    user_id = auth.uid()
    OR workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

ALTER TABLE bots ENABLE ROW LEVEL SECURITY;
CREATE POLICY bots_isolation ON bots
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE knowledge_base_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY kb_docs_isolation ON knowledge_base_documents
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE embeddings ENABLE ROW LEVEL SECURITY;
CREATE POLICY embeddings_isolation ON embeddings
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversations_isolation ON conversations
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_isolation ON messages
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY leads_isolation ON leads
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE lead_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY lead_notes_isolation ON lead_notes
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY integrations_isolation ON integrations
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;
CREATE POLICY workflows_isolation ON workflows
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE workflow_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY workflow_steps_isolation ON workflow_steps
  FOR ALL USING (
    workflow_id IN (
      SELECT id FROM workflows WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );

ALTER TABLE rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY rules_isolation ON rules
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

ALTER TABLE automation_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY automation_logs_isolation ON automation_logs
  FOR ALL USING (
    workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

-- ===================== 017: audit_logs =====================
CREATE TABLE IF NOT EXISTS audit_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES users(id),
  action        VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50) NOT NULL,
  resource_id   UUID,
  metadata      JSONB DEFAULT '{}',
  ip_address    VARCHAR(45),
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace ON audit_logs(workspace_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_logs_isolation ON audit_logs
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- ===================== 031: LLM usage events =====================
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

-- ===================== DONE =====================
SELECT 'All tables created, all indexes built, all RLS policies enabled.' AS status;
