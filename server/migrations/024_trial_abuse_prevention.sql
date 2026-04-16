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
