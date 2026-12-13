-- =============================================================================
-- Migration 001: Enable pgvector extension
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
-- =============================================================================
-- Migration 002: Create users table
-- Mirrors auth.users — Supabase Auth manages the source of truth.
-- This public.users table syncs via trigger or manual insert after signup.
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  full_name     VARCHAR(255) NOT NULL,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- =============================================================================
-- Trigger: auto-create public.users row when a new auth.users row is inserted
-- =============================================================================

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

-- Drop existing trigger if it exists, then create
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
-- =============================================================================
-- Migration 003: Create workspaces + workspace_members tables
-- =============================================================================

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

-- =============================================================================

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
-- =============================================================================
-- Migration 004: Create bots table
-- =============================================================================

CREATE TABLE IF NOT EXISTS bots (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name             VARCHAR(255) NOT NULL,
  persona_prompt   TEXT NOT NULL,
  fallback_message TEXT NOT NULL DEFAULT 'I''m not sure about that. Let me connect you with a team member.',
  widget_config    JSONB DEFAULT '{
    "primaryColor": "#6C63FF",
    "greeting": "Hi! How can I help you today?",
    "position": "bottom-right"
  }',
  is_active        BOOLEAN DEFAULT TRUE,
  api_key          TEXT UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bots_workspace ON bots(workspace_id);
CREATE INDEX IF NOT EXISTS idx_bots_api_key   ON bots(api_key);
-- =============================================================================
-- Migration 005: Create knowledge_base_documents table
-- =============================================================================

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
-- =============================================================================
-- Migration 006: Create embeddings table with HNSW index
-- Requires pgvector extension (migration 001)
-- =============================================================================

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

-- HNSW index for fast approximate nearest-neighbor search
CREATE INDEX IF NOT EXISTS idx_embeddings_hnsw ON embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Scoped retrieval index (always filter by bot_id)
CREATE INDEX IF NOT EXISTS idx_embeddings_bot       ON embeddings(bot_id);
CREATE INDEX IF NOT EXISTS idx_embeddings_workspace ON embeddings(workspace_id);
-- =============================================================================
-- Migration 007: Create conversations + messages tables
-- =============================================================================

-- NOTE: leads table is referenced by conversations.lead_id
-- but leads is created in migration 008. We create conversations
-- without the FK first, then add it after leads exists.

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
  lead_id          UUID,  -- FK added after leads table exists (migration 008)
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

-- =============================================================================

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
-- =============================================================================
-- Migration 008: Create leads + lead_notes tables
-- =============================================================================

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

-- Add the FK from conversations to leads now that leads table exists
ALTER TABLE conversations
  ADD CONSTRAINT fk_conversations_lead
  FOREIGN KEY (lead_id) REFERENCES leads(id);

-- =============================================================================

CREATE TABLE IF NOT EXISTS lead_notes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id      UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  author_id    UUID NOT NULL REFERENCES users(id),
  content      TEXT NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now()
);
-- =============================================================================
-- Migration 009: Create integrations table
-- =============================================================================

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
-- =============================================================================
-- Migration 012: Seed test data
-- Run ONLY in development — never in production.
-- =============================================================================

-- NOTE: This seed file assumes you've already signed up a test user
-- through Supabase Auth. Replace the UUID below with your actual auth.users id.
-- The trigger from migration 002 will auto-create the public.users row.

-- If you don't have a user yet, you can create one via:
--   1. Supabase Dashboard → Authentication → Create User
--   2. Or via the client-side signup flow

-- Placeholder: replace this UUID with your actual test user's ID
-- DO NOT RUN THIS AS-IS — update the UUID first.


-- Example seed data (uncomment and update UUIDs after creating a test user):

-- Insert test workspace
INSERT INTO workspaces (id, owner_id, name, slug, plan)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'e72beb5e-9487-4a91-98f7-3d51abe2e664',
  'Test Company',
  'test-company',
  'growth'
) ON CONFLICT DO NOTHING;

-- Add owner as admin member
INSERT INTO workspace_members (workspace_id, user_id, role)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'e72beb5e-9487-4a91-98f7-3d51abe2e664',
  'admin'
) ON CONFLICT DO NOTHING;

-- Insert test bot
INSERT INTO bots (id, workspace_id, name, persona_prompt)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'Support Bot',
  'You are a helpful customer support assistant for Test Company. Be friendly, professional, and solution-oriented.'
) ON CONFLICT DO NOTHING;



-- Confirmation message
SELECT 'Seed file loaded. Uncomment and update UUIDs to insert test data.' AS status;
-- =============================================================================
-- Migration 013: pgvector similarity search RPC function
-- Required by the RAG pipeline's searchSimilarChunks()
--
-- Run this in Supabase SQL Editor AFTER the 000_run_all.sql migration.
-- =============================================================================

CREATE OR REPLACE FUNCTION match_embeddings(
  query_embedding VECTOR(1536),
  match_bot_id UUID,
  match_count INT DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    e.id,
    e.content,
    e.metadata,
    1 - (e.embedding <=> query_embedding) AS similarity
  FROM embeddings e
  WHERE e.bot_id = match_bot_id
  ORDER BY e.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
-- =============================================================================
-- Migration 014: Add content_hash for duplicate detection
-- =============================================================================

ALTER TABLE knowledge_base_documents
  ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64);

-- Prevent duplicate documents within the same workspace
CREATE UNIQUE INDEX IF NOT EXISTS idx_kb_docs_content_hash
  ON knowledge_base_documents(workspace_id, content_hash)
  WHERE content_hash IS NOT NULL;

-- Update workspaces table to support Razorpay
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS razorpay_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_subscription_id TEXT;

SELECT 'Migration 014 complete: content_hash + razorpay columns added.' AS status;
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
-- =============================================================================
-- Migration 017: Create audit_logs table
-- Tracks sensitive operations for security compliance.
-- =============================================================================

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

-- RLS
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_logs_isolation ON audit_logs
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );
-- 018_create_waitlist.sql
CREATE TABLE IF NOT EXISTS waitlist (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email      VARCHAR(255) UNIQUE NOT NULL,
  source     VARCHAR(100) NOT NULL DEFAULT 'landing_page',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_waitlist_email ON waitlist(email);
CREATE INDEX IF NOT EXISTS idx_waitlist_created_at ON waitlist(created_at);

-- Waitlist is public (no auth needed) but INSERT-only via server
-- No RLS needed since access is controlled at API layer via supabaseAdmin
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
-- 020_auth_improvements.sql

-- Track onboarding completion state
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_steps_completed JSONB DEFAULT '{
    "bot_created": false,
    "kb_uploaded": false,
    "widget_customized": false,
    "widget_installed": false,
    "whatsapp_connected": false
  }'::JSONB;
-- 021_increment_conversation_rpc.sql
CREATE OR REPLACE FUNCTION increment_conversation_count(p_workspace_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE workspaces
  SET
    conversation_count_this_month = conversation_count_this_month + 1,
    updated_at = now()
  WHERE id = p_workspace_id;
END;
$$;
-- =============================================================================
-- Migration 022: Instagram channel support + integrations compatibility
-- =============================================================================

-- conversations.channel: allow instagram
ALTER TABLE conversations
  DROP CONSTRAINT IF EXISTS conversations_channel_check;

ALTER TABLE conversations
  ADD CONSTRAINT conversations_channel_check
  CHECK (channel IN ('web_widget','whatsapp','instagram'));

-- leads.channel: allow instagram
ALTER TABLE leads
  DROP CONSTRAINT IF EXISTS leads_channel_check;

ALTER TABLE leads
  ADD CONSTRAINT leads_channel_check
  CHECK (channel IN ('web_widget','whatsapp','instagram'));

-- integrations compatibility columns used by runtime routes
ALTER TABLE integrations
  ADD COLUMN IF NOT EXISTS channel TEXT;

ALTER TABLE integrations
  ADD COLUMN IF NOT EXISTS meta_business_account_id VARCHAR(255);

-- Slack is workspace-level in routes, so bot_id cannot be NOT NULL.
ALTER TABLE integrations
  ALTER COLUMN bot_id DROP NOT NULL;

-- Backfill channel where possible
UPDATE integrations
SET channel = type
WHERE channel IS NULL
  AND type IN ('whatsapp', 'instagram');

-- Backfill naming compatibility for WABA id
UPDATE integrations
SET meta_business_account_id = meta_waba_id
WHERE meta_business_account_id IS NULL
  AND meta_waba_id IS NOT NULL;

-- integrations.type: include instagram
ALTER TABLE integrations
  DROP CONSTRAINT IF EXISTS integrations_type_check;

ALTER TABLE integrations
  ADD CONSTRAINT integrations_type_check
  CHECK (type IN ('whatsapp','instagram','email','slack'));

-- integrations.channel: optional, but if set, must be known realtime channels
ALTER TABLE integrations
  DROP CONSTRAINT IF EXISTS integrations_channel_check;

ALTER TABLE integrations
  ADD CONSTRAINT integrations_channel_check
  CHECK (channel IS NULL OR channel IN ('whatsapp','instagram'));

CREATE INDEX IF NOT EXISTS idx_integrations_instagram_account
  ON integrations ((config->>'instagram_business_account_id'))
  WHERE (config->>'instagram_business_account_id') IS NOT NULL;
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
-- =============================================================================
-- Migration 024: Trial abuse prevention + email normalization
-- =============================================================================

-- Canonical email normalization used by triggers and backfills.
CREATE OR REPLACE FUNCTION public.normalize_email(input_email TEXT)
RETURNS TEXT AS $$
DECLARE
  local_part TEXT;
  domain_part TEXT;
  normalized TEXT;
BEGIN
  IF input_email IS NULL THEN
    RETURN NULL;
  END IF;

  normalized := lower(trim(input_email));

  IF position('@' IN normalized) = 0 THEN
    RETURN normalized;
  END IF;

  local_part := split_part(normalized, '@', 1);
  domain_part := split_part(normalized, '@', 2);

  -- Strip plus alias for all providers where aliasing is common.
  local_part := split_part(local_part, '+', 1);

  IF domain_part = 'googlemail.com' THEN
    domain_part := 'gmail.com';
  END IF;

  -- Gmail ignores dots in local-part.
  IF domain_part = 'gmail.com' THEN
    local_part := replace(local_part, '.', '');
  END IF;

  RETURN local_part || '@' || domain_part;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS raw_email TEXT,
  ADD COLUMN IF NOT EXISTS normalized_email TEXT;

UPDATE users
SET
  raw_email = COALESCE(raw_email, email),
  normalized_email = COALESCE(normalized_email, public.normalize_email(COALESCE(raw_email, email)));

ALTER TABLE users
  ALTER COLUMN raw_email SET NOT NULL,
  ALTER COLUMN normalized_email SET NOT NULL;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_normalized_email_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_normalized_email_key'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_normalized_email_key UNIQUE (normalized_email);
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_users_normalized_email ON users(normalized_email);

-- Keep trigger behavior aligned with the new email fields.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  provided_raw_email TEXT;
  computed_raw_email TEXT;
  computed_normalized_email TEXT;
BEGIN
  provided_raw_email := NEW.raw_user_meta_data->>'raw_email';
  computed_raw_email := COALESCE(NULLIF(provided_raw_email, ''), NEW.email);

  computed_normalized_email := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'normalized_email', ''),
    public.normalize_email(computed_raw_email)
  );

  INSERT INTO public.users (id, email, raw_email, normalized_email, full_name, avatar_url)
  VALUES (
    NEW.id,
    computed_raw_email,
    computed_raw_email,
    computed_normalized_email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NULL)
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    raw_email = EXCLUDED.raw_email,
    normalized_email = EXCLUDED.normalized_email,
    full_name = COALESCE(EXCLUDED.full_name, public.users.full_name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.users.avatar_url),
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TABLE IF NOT EXISTS trial_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  normalized_email TEXT NOT NULL,
  raw_email TEXT NOT NULL,
  device_fingerprint TEXT,
  ip_address INET,
  user_agent TEXT,
  org_id UUID REFERENCES workspaces(id),
  trial_started_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trial_attempts_normalized_email ON trial_attempts(normalized_email);
CREATE INDEX IF NOT EXISTS idx_trial_attempts_device_fingerprint ON trial_attempts(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_trial_attempts_ip_address ON trial_attempts(ip_address);
-- =============================================================================
-- Migration 025: AI reliability improvements
-- Adds: guardrails config, conversation summary storage, confidence logging
-- =============================================================================

-- Add guardrails JSONB column to bots table
ALTER TABLE bots
  ADD COLUMN IF NOT EXISTS guardrails JSONB DEFAULT '{
    "never": [],
    "always": [],
    "escalate_topics": []
  }';

-- Add AI summary columns to conversations
ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS ai_summary TEXT,
  ADD COLUMN IF NOT EXISTS ai_summary_message_count INTEGER DEFAULT 0;

-- Add confidence tier logging to messages (for analytics + debugging)
ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS confidence_tier TEXT
    CHECK (confidence_tier IN ('HIGH_CONFIDENCE', 'MEDIUM_CONFIDENCE', 'NO_CONTEXT')),
  ADD COLUMN IF NOT EXISTS top_similarity NUMERIC(5,4);

-- Index for confidence analytics
CREATE INDEX IF NOT EXISTS idx_messages_confidence
  ON messages(confidence_tier)
  WHERE confidence_tier IS NOT NULL;

-- Comment describing guardrails JSONB structure
COMMENT ON COLUMN bots.guardrails IS
  'Workspace-level AI constraints. Structure: { never: string[], always: string[], escalate_topics: string[] }';
-- =============================================================================
-- Migration 026: Two-product architecture support
-- =============================================================================

-- Track whether a workspace is using WhatsApp or widget-only mode
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS primary_channel TEXT NOT NULL DEFAULT 'widget'
    CHECK (primary_channel IN ('widget', 'whatsapp', 'both'));

-- Track source of signup for analytics (helps identify Support vs Growth path)
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS signup_source TEXT DEFAULT 'direct'
    CHECK (signup_source IN ('direct', 'interakt_migration', 'zoko_migration', 'organic', 'referral'));

-- Index for channel-based filtering
CREATE INDEX IF NOT EXISTS idx_workspaces_primary_channel
  ON workspaces(primary_channel);
-- Phase B: Custom MFA (TOTP) + enforcement

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create user_mfa_factors table
CREATE TABLE IF NOT EXISTS user_mfa_factors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'totp',
    secret_encrypted TEXT NOT NULL,
    enabled_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, type)
);

-- Create user_mfa_challenges table
CREATE TABLE IF NOT EXISTS user_mfa_challenges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    factor_id UUID NOT NULL REFERENCES user_mfa_factors(id) ON DELETE CASCADE,
    challenge_id UUID DEFAULT uuid_generate_v4(),
    issued_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create user_mfa_backup_codes table
CREATE TABLE IF NOT EXISTS user_mfa_backup_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    code_hashed TEXT NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE user_mfa_factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_mfa_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_mfa_backup_codes ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own MFA factors" ON user_mfa_factors
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own MFA factors" ON user_mfa_factors
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own MFA challenges" ON user_mfa_challenges
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own MFA challenges" ON user_mfa_challenges
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own MFA backup codes" ON user_mfa_backup_codes
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own MFA backup codes" ON user_mfa_backup_codes
    FOR ALL USING (auth.uid() = user_id);

-- Add updated_at trigger for user_mfa_factors
CREATE TRIGGER set_user_mfa_factors_updated_at
BEFORE UPDATE ON user_mfa_factors
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
-- Phase C: Team invites via shareable links

-- Create workspace_invites table
CREATE TABLE IF NOT EXISTS workspace_invites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    email TEXT, -- Optional: restrict to specific email
    role TEXT NOT NULL DEFAULT 'member',
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    accepted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    accepted_at TIMESTAMPTZ,
    max_uses INTEGER DEFAULT 1,
    used_count INTEGER DEFAULT 0,
    CONSTRAINT valid_role CHECK (role IN ('admin', 'member'))
);

-- Enable RLS
ALTER TABLE workspace_invites ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can manage workspace invites" ON workspace_invites
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_id = workspace_invites.workspace_id
            AND user_id = auth.uid()
            AND role = 'admin'
        )
    );

CREATE POLICY "Anyone with a token can view an invite" ON workspace_invites
    FOR SELECT USING (true); -- Token check happens in the API layer via token_hash

-- Index for token lookup
CREATE INDEX idx_workspace_invites_token_hash ON workspace_invites(token_hash);
-- Phase D: Performance: kill N+1 + add Redis caching

-- RPC: dashboard_stats
CREATE OR REPLACE FUNCTION dashboard_stats(p_workspace_id UUID, p_start_iso TIMESTAMPTZ)
RETURNS JSONB AS $$
DECLARE
    v_today_start TIMESTAMPTZ := date_trunc('day', NOW());
    v_result JSONB;
BEGIN
    WITH stats AS (
        SELECT
            COUNT(*) FILTER (WHERE started_at >= p_start_iso) as total_convos,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND status = 'active') as open_convos,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND status = 'resolved') as resolved_convos,
            COUNT(*) FILTER (WHERE started_at >= v_today_start) as today_convos,
            COUNT(*) FILTER (WHERE started_at >= v_today_start AND status = 'active') as today_open,
            COUNT(*) FILTER (WHERE started_at >= v_today_start AND status = 'resolved') as today_resolved,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND channel = 'web_widget') as web_convos,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND channel = 'whatsapp') as wa_convos,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND channel = 'instagram') as ig_convos
        FROM conversations
        WHERE workspace_id = p_workspace_id
    ),
    lead_stats AS (
        SELECT
            COUNT(*) FILTER (WHERE created_at >= p_start_iso) as total_leads,
            COUNT(*) FILTER (WHERE created_at >= p_start_iso AND score >= 70) as hot_leads,
            COUNT(*) FILTER (WHERE created_at >= p_start_iso AND status = 'converted') as converted_leads
        FROM leads
        WHERE workspace_id = p_workspace_id
    ),
    automation_stats AS (
        SELECT
            COUNT(*) as total_runs,
            COUNT(*) FILTER (WHERE status = 'success') as success_runs
        FROM automation_logs
        WHERE workspace_id = p_workspace_id AND created_at >= p_start_iso
    )
    SELECT jsonb_build_object(
        'total_convos', s.total_convos,
        'open_convos', s.open_convos,
        'resolved_convos', s.resolved_convos,
        'today_convos', s.today_convos,
        'today_open', s.today_open,
        'today_resolved', s.today_resolved,
        'web_convos', s.web_convos,
        'wa_convos', s.wa_convos,
        'ig_convos', s.ig_convos,
        'total_leads', l.total_leads,
        'hot_leads', l.hot_leads,
        'converted_leads', l.converted_leads,
        'total_automation_runs', a.total_runs,
        'automation_success_runs', a.success_runs
    ) INTO v_result
    FROM stats s, lead_stats l, automation_stats a;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: dashboard_funnel
CREATE OR REPLACE FUNCTION dashboard_funnel(p_workspace_id UUID, p_start_iso TIMESTAMPTZ)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH stage_counts AS (
        SELECT 
            status as stage,
            COUNT(*) as count
        FROM leads
        WHERE workspace_id = p_workspace_id AND created_at >= p_start_iso
        GROUP BY status
    ),
    total_stats AS (
        SELECT SUM(count) as total_leads FROM stage_counts
    )
    SELECT jsonb_build_object(
        'stages', (SELECT jsonb_agg(jsonb_build_object('stage', stage, 'count', count)) FROM stage_counts),
        'total_leads', t.total_leads
    ) INTO v_result
    FROM total_stats t;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: dashboard_bot_performance
CREATE OR REPLACE FUNCTION dashboard_bot_performance(p_workspace_id UUID, p_start_iso TIMESTAMPTZ)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH bot_metrics AS (
        SELECT 
            b.id as bot_id,
            b.name as bot_name,
            b.is_active,
            COUNT(c.id) as total_conversations,
            COUNT(c.id) FILTER (WHERE c.status = 'resolved') as resolved_count,
            COUNT(c.id) FILTER (WHERE c.channel = 'web_widget') as web_convos,
            COUNT(c.id) FILTER (WHERE c.channel = 'whatsapp') as wa_convos,
            COUNT(c.id) FILTER (WHERE c.channel = 'instagram') as ig_convos,
            (SELECT COUNT(*) FROM leads l WHERE l.bot_id = b.id AND l.workspace_id = p_workspace_id) as leads_generated
        FROM bots b
        LEFT JOIN conversations c ON c.bot_id = b.id AND c.workspace_id = p_workspace_id
        WHERE b.workspace_id = p_workspace_id
        GROUP BY b.id, b.name, b.is_active
    )
    SELECT jsonb_agg(jsonb_build_object(
        'bot_id', bot_id,
        'bot_name', bot_name,
        'is_active', is_active,
        'total_conversations', total_conversations,
        'resolution_rate', CASE WHEN total_conversations > 0 THEN ROUND((resolved_count::float / total_conversations) * 100) ELSE 0 END,
        'channels', jsonb_build_object(
            'web_widget', web_convos,
            'whatsapp', wa_convos,
            'instagram', ig_convos
        ),
        'leads_generated', leads_generated
    )) INTO v_result
    FROM bot_metrics;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: lead_pipeline_stats
CREATE OR REPLACE FUNCTION lead_pipeline_stats(p_workspace_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH lead_counts AS (
        SELECT 
            status as stage,
            COUNT(*) as count
        FROM leads
        WHERE workspace_id = p_workspace_id
        GROUP BY status
    ),
    top_leads AS (
        SELECT 
            status as stage,
            jsonb_agg(jsonb_build_object(
                'id', id,
                'name', name,
                'email', email,
                'score', score,
                'created_at', created_at
            )) FILTER (WHERE row_num <= 3) as leads
        FROM (
            SELECT 
                *,
                row_number() OVER (PARTITION BY status ORDER BY score DESC) as row_num
            FROM leads
            WHERE workspace_id = p_workspace_id
        ) t
        GROUP BY status
    )
    SELECT jsonb_build_object(
        'pipeline', jsonb_agg(jsonb_build_object(
            'stage', stages.stage,
            'count', COALESCE(lc.count, 0),
            'top_leads', COALESCE(tl.leads, '[]'::jsonb)
        )),
        'total', SUM(COALESCE(lc.count, 0))
    ) INTO v_result
    FROM (SELECT unnest(ARRAY['new', 'contacted', 'qualified', 'proposal', 'converted', 'lost']) as stage) stages
    LEFT JOIN lead_counts lc ON lc.stage = stages.stage
    LEFT JOIN top_leads tl ON tl.stage = stages.stage;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- Phase H: Outbound webhooks

-- Create webhook_subscriptions table
CREATE TABLE IF NOT EXISTS webhook_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    secret TEXT NOT NULL,
    enabled_events TEXT[] NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'active', -- active, disabled, failing
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create webhook_deliveries table
CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscription_id UUID NOT NULL REFERENCES webhook_subscriptions(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    attempts INTEGER DEFAULT 0,
    last_status INTEGER,
    last_error TEXT,
    next_retry_at TIMESTAMPTZ,
    response_ms INTEGER,
    idempotency_key TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    delivered_at TIMESTAMPTZ
);

-- Enable RLS
ALTER TABLE webhook_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can manage webhook subscriptions" ON webhook_subscriptions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_id = webhook_subscriptions.workspace_id
            AND user_id = auth.uid()
            AND role = 'admin'
        )
    );

CREATE POLICY "Admins can view webhook deliveries" ON webhook_deliveries
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM webhook_subscriptions s
            JOIN workspace_members m ON m.workspace_id = s.workspace_id
            WHERE s.id = webhook_deliveries.subscription_id
            AND m.user_id = auth.uid()
            AND m.role = 'admin'
        )
    );

-- Trigger for updated_at
CREATE TRIGGER set_webhook_subscriptions_updated_at
BEFORE UPDATE ON webhook_subscriptions
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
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
-- =============================================================================
-- Migration 027: Billing cycle tracking + Trial expiry automation
-- =============================================================================

-- Add billing_cycle_start for accurate cycle tracking
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS billing_cycle_start TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_converted BOOLEAN DEFAULT false;

-- Update existing workspaces to have billing_cycle_start
UPDATE workspaces
SET billing_cycle_start = date_trunc('month', COALESCE(plan_expires_at, created_at))
WHERE billing_cycle_start IS NULL;

-- Function: Check and expire trials daily
CREATE OR REPLACE FUNCTION expire_trials()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  rows_updated INTEGER;
BEGIN
  -- Expire trials that have ended and haven't converted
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

-- Function: Check and downgrade expired subscriptions
CREATE OR REPLACE FUNCTION expire_subscriptions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  rows_updated INTEGER;
BEGIN
  -- Downgrade expired paid plans to starter
  UPDATE workspaces
  SET
    plan = 'starter',
    plan_expires_at = NULL,
    is_usage_locked = true,
    updated_at = now()
  WHERE plan IN ('growth', 'scale')
    AND plan_expires_at IS NOT NULL
    AND plan_expires_at < now()
    AND razorpay_subscription_id IS NULL; -- Only if no active subscription

  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RETURN rows_updated;
END;
$$;

-- Index for trial expiry queries
CREATE INDEX IF NOT EXISTS idx_workspaces_trial_ends
  ON workspaces(trial_ends_at)
  WHERE trial_ends_at IS NOT NULL AND trial_converted = false;

CREATE INDEX IF NOT EXISTS idx_workspaces_plan_expires
  ON workspaces(plan_expires_at)
  WHERE plan_expires_at IS NOT NULL AND plan IN ('growth', 'scale');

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
-- =============================================================================
-- Migration 032: Allow user-level audit events (no workspace)
-- MFA and auth events don't have a workspace context.
-- =============================================================================

ALTER TABLE audit_logs ALTER COLUMN workspace_id DROP NOT NULL;

-- Add an index for user-level audit queries (no workspace filter)
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_action ON audit_logs(user_id, action);
