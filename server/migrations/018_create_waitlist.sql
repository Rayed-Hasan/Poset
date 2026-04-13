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
