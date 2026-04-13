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
