# Velora — Database Schema & ER Diagram

| Version | 1.0 | Engine | PostgreSQL 15 + pgvector |
|---|---|---|---|

---

## 1. ER Diagram (Text)

```
users ──────────────── workspace_members ──────── workspaces
  │                          │                        │
  │                          │               ┌────────┼────────┐
  │                          │               │        │        │
  │                      (role)            bots  integrations  workflows
  │                                          │                   │
  │                              ┌───────────┼────────┐     workflow_steps
  │                              │           │        │
  │                    knowledge_base_docs  convos  leads
  │                              │           │        │
  │                          embeddings   messages  notes
  │                                           │
  │                                      (linked to leads)
```

---

## 2. Table Definitions

### 2.1 `users`

```sql
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  full_name     VARCHAR(255) NOT NULL,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);
```

> Managed by Supabase Auth — this table mirrors `auth.users`.

---

### 2.2 `workspaces`

```sql
CREATE TABLE workspaces (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             VARCHAR(255) NOT NULL,
  slug             VARCHAR(100) UNIQUE NOT NULL,
  plan             TEXT NOT NULL DEFAULT 'starter'
                     CHECK (plan IN ('starter', 'growth', 'scale')),
  plan_expires_at  TIMESTAMPTZ,
  razorpay_customer_id TEXT UNIQUE,
  razorpay_subscription_id TEXT UNIQUE,
  conversation_count_this_month INTEGER DEFAULT 0,
  settings         JSONB DEFAULT '{}',
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_workspaces_owner ON workspaces(owner_id);
CREATE INDEX idx_workspaces_slug  ON workspaces(slug);
```

---

### 2.3 `workspace_members`

```sql
CREATE TABLE workspace_members (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role          TEXT NOT NULL DEFAULT 'member'
                  CHECK (role IN ('admin', 'member', 'viewer')),
  invited_by    UUID REFERENCES users(id),
  joined_at     TIMESTAMPTZ DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX idx_workspace_members_workspace ON workspace_members(workspace_id);
CREATE INDEX idx_workspace_members_user      ON workspace_members(user_id);

-- RLS
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY workspace_members_isolation ON workspace_members
  FOR ALL USING (user_id = auth.uid() OR
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
```

---

### 2.4 `bots`

```sql
CREATE TABLE bots (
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
  api_key          TEXT UNIQUE DEFAULT encode(gen_random_bytes(32), ''hex''),
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE bots ENABLE ROW LEVEL SECURITY;
CREATE POLICY bots_isolation ON bots
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

---

### 2.5 `knowledge_base_documents`

```sql
CREATE TABLE knowledge_base_documents (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id        UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source_type   TEXT NOT NULL CHECK (source_type IN ('pdf','docx','txt','csv','url','manual_faq')),
  source_url    TEXT,
  file_path     TEXT,      -- Supabase Storage path
  file_name     VARCHAR(500),
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','processing','ready','failed')),
  chunk_count   INTEGER DEFAULT 0,
  error_message TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_kb_docs_bot ON knowledge_base_documents(bot_id);
CREATE INDEX idx_kb_docs_workspace ON knowledge_base_documents(workspace_id);

ALTER TABLE knowledge_base_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY kb_docs_isolation ON knowledge_base_documents
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

---

### 2.6 `embeddings`

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE embeddings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id   UUID NOT NULL REFERENCES knowledge_base_documents(id) ON DELETE CASCADE,
  bot_id        UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  chunk_index   INTEGER NOT NULL,
  content       TEXT NOT NULL,
  embedding     VECTOR(1536) NOT NULL,
  metadata      JSONB DEFAULT '{}',   -- page_number, section, source_url
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- HNSW index for fast approximate nearest-neighbor search
CREATE INDEX idx_embeddings_hnsw ON embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Index for scoped retrieval (always filter by bot_id)
CREATE INDEX idx_embeddings_bot ON embeddings(bot_id);

ALTER TABLE embeddings ENABLE ROW LEVEL SECURITY;
CREATE POLICY embeddings_isolation ON embeddings
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

**RAG Query:**
```sql
SELECT content, metadata,
       1 - (embedding <=> $1::vector) AS similarity
FROM embeddings
WHERE bot_id = $2
ORDER BY embedding <=> $1::vector
LIMIT 5;
```

---

### 2.7 `conversations`

```sql
CREATE TABLE conversations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id           UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  channel          TEXT NOT NULL CHECK (channel IN ('web_widget','whatsapp','instagram')),
  external_id      VARCHAR(255) UNIQUE,   -- WhatsApp thread ID from Meta
  visitor_id       VARCHAR(255) NOT NULL, -- anonymous UUID or WA contact phone
  status           TEXT NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active','resolved','handed_off')),
  sales_stage      TEXT DEFAULT 'awareness'
                     CHECK (sales_stage IN ('awareness','interest','consideration','intent','purchase')),
  lead_id          UUID REFERENCES leads(id),
  started_at       TIMESTAMPTZ DEFAULT now(),
  last_message_at  TIMESTAMPTZ DEFAULT now(),
  resolved_at      TIMESTAMPTZ,
  metadata         JSONB DEFAULT '{}'
);

CREATE INDEX idx_conversations_bot       ON conversations(bot_id);
CREATE INDEX idx_conversations_workspace ON conversations(workspace_id);
CREATE INDEX idx_conversations_visitor   ON conversations(visitor_id);
CREATE INDEX idx_conversations_status    ON conversations(status);
CREATE INDEX idx_conversations_last_msg  ON conversations(last_message_at DESC);

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversations_isolation ON conversations
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

---

### 2.8 `messages`

```sql
CREATE TABLE messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  workspace_id    UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content         TEXT NOT NULL,
  intent          TEXT,         -- classified intent for this message
  confidence      NUMERIC(4,3), -- intent confidence 0.000–1.000
  tokens_used     INTEGER,      -- for cost tracking
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id);
CREATE INDEX idx_messages_created      ON messages(created_at);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_isolation ON messages
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

---

### 2.9 `leads`

```sql
CREATE TABLE leads (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bot_id           UUID NOT NULL REFERENCES bots(id),
  conversation_id  UUID REFERENCES conversations(id),
  name             VARCHAR(255),
  email            VARCHAR(255),
  phone            VARCHAR(50),
  channel          TEXT NOT NULL CHECK (channel IN ('web_widget','whatsapp','instagram')),
  query_summary    TEXT,          -- AI-generated summary of their inquiry
  status           TEXT NOT NULL DEFAULT 'new'
                     CHECK (status IN ('new','contacted','qualified','proposal','converted','lost')),
  score            INTEGER DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  tags             TEXT[] DEFAULT '{}',
  opted_out        BOOLEAN DEFAULT FALSE,
  opted_out_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now(),
  -- Deduplication: one lead per email or phone per workspace
  UNIQUE NULLS NOT DISTINCT (workspace_id, email),
  UNIQUE NULLS NOT DISTINCT (workspace_id, phone)
);

CREATE INDEX idx_leads_workspace ON leads(workspace_id);
CREATE INDEX idx_leads_status    ON leads(status);
CREATE INDEX idx_leads_score     ON leads(score DESC);
CREATE INDEX idx_leads_created   ON leads(created_at DESC);
CREATE INDEX idx_leads_email     ON leads(workspace_id, email) WHERE email IS NOT NULL;
CREATE INDEX idx_leads_phone     ON leads(workspace_id, phone) WHERE phone IS NOT NULL;

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY leads_isolation ON leads
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

---

### 2.10 `lead_notes`

```sql
CREATE TABLE lead_notes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id      UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  author_id    UUID NOT NULL REFERENCES users(id),
  content      TEXT NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE lead_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY lead_notes_isolation ON lead_notes
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

---

### 2.11 `integrations`

```sql
CREATE TABLE integrations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id          UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  bot_id                UUID NOT NULL REFERENCES bots(id),
  type                  TEXT NOT NULL CHECK (type IN ('whatsapp','instagram','email','slack')),
  status                TEXT NOT NULL DEFAULT 'disconnected'
                          CHECK (status IN ('connected','disconnected','error')),
  meta_phone_number_id  VARCHAR(255) UNIQUE,  -- for WhatsApp routing
  meta_waba_id          VARCHAR(255),
  meta_access_token     TEXT,                 -- encrypted at application level
  config                JSONB DEFAULT '{}',
  connected_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_integrations_workspace ON integrations(workspace_id);
CREATE INDEX idx_integrations_phone     ON integrations(meta_phone_number_id)
  WHERE meta_phone_number_id IS NOT NULL;

ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY integrations_isolation ON integrations
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

---

### 2.12 `workflows`

```sql
CREATE TABLE workflows (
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

CREATE TABLE workflow_steps (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id  UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  step_order   INTEGER NOT NULL,
  action_type  TEXT NOT NULL CHECK (action_type IN
    ('send_message','update_lead_status','add_tag','send_email','webhook_post')),
  config       JSONB NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;
CREATE POLICY workflows_isolation ON workflows
  FOR ALL USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));
```

---

## 3. Supabase Storage Buckets

| Bucket | Access | Contents |
|---|---|---|
| `knowledge-base` | Private (signed URLs) | Uploaded PDFs, DOCX, TXT files |
| `avatars` | Public | Bot avatars, user profile images |

---

## 4. Migration Strategy

**Current Migration Count: 33 numbered migrations**

```
server/migrations/
├── 000_FULL_PRODUCTION_SETUP.sql
├── 001_enable_pgvector.sql
├── 002_create_users.sql
├── 003_create_workspaces_and_members.sql
├── 004_create_bots.sql
├── 005_create_knowledge_base.sql
├── 006_create_embeddings.sql
├── 007_create_conversations_and_messages.sql
├── 008_create_leads.sql
├── 009_create_integrations.sql
├── 010_create_workflows.sql
├── 011_rls_policies.sql
├── 012_seed_test_data.sql
├── 013_match_embeddings_rpc.sql
├── 014_add_content_hash.sql
├── 015_create_rules_and_automation_logs.sql
├── 016_add_rls_for_automation_tables.sql
├── 017_create_audit_logs.sql
├── 018_create_waitlist.sql
├── 019_usage_metering.sql
├── 020_auth_improvements.sql
├── 021_increment_conversation_rpc.sql
├── 022_add_instagram_channel_support.sql
├── 023_create_monthly_reports.sql
├── 024_trial_abuse_prevention.sql
├── 025_ai_reliability.sql
├── 026_two_product_architecture.sql
├── 027_mfa_setup.sql
├── 028_workspace_invites.sql
├── 029_dashboard_rpc.sql
├── 030_outbound_webhooks.sql
├── 031_create_llm_usage_events.sql
└── 032_allow_user_level_audit.sql
```

**Key Recent Migrations:**
- `017_create_audit_logs.sql` - Full audit trail for security compliance
- `018_create_waitlist.sql` - Email capture with source tracking  
- `022_add_instagram_channel_support.sql` - Instagram DM support
- `023_create_monthly_reports.sql` - Automated AI report generation
- `027_mfa_setup.sql` - TOTP MFA for enhanced security

Run with: `supabase db push` (local) or via Supabase dashboard (production).
