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
