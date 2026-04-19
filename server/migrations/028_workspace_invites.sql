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
