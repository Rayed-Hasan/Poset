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
