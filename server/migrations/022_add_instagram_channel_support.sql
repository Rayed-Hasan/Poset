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
