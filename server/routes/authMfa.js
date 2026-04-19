import express from 'express';
import { OTP } from 'otplib';
import qrcode from 'qrcode';
import { supabaseAdmin } from '../supabaseClient.js';
import { verifyJWT } from '../middleware/auth.js';
import { logger } from '../lib/logger.js';

const router = express.Router();
const totp = new OTP({ strategy: 'totp' });

// TOTP Issuer name for authenticator apps
const ISSUER = 'Velora';

/**
 * GET /api/v1/auth/mfa/status
 * Checks if MFA is enabled for the current user.
 */
router.get('/status', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const { data: factor } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('enabled_at')
            .eq('user_id', userId)
            .eq('type', 'totp')
            .single();

        res.json({ enabled: !!(factor && factor.enabled_at) });
    } catch (error) {
        logger.error({ error }, 'MFA status check failed');
        res.status(500).json({ error: 'Failed to check MFA status' });
    }
});

/**
 * POST /api/v1/auth/mfa/enroll/start
 * Generates a TOTP secret and returns the QR code payload.
 */
router.post('/enroll/start', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const userEmail = req.user.email;

        // Check if user already has an MFA factor enabled
        const { data: existingFactor } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('id, enabled_at')
            .eq('user_id', userId)
            .eq('type', 'totp')
            .single();

        if (existingFactor && existingFactor.enabled_at) {
            return res.status(400).json({ error: 'MFA is already enabled' });
        }

        // Generate a new secret
        const secret = totp.generateSecret();
        const otpauth = totp.generateURI({
            issuer: ISSUER,
            label: userEmail,
            secret
        });
        const qrCodeUrl = await qrcode.toDataURL(otpauth);

        // Store the unverified secret in the database
        // In a real production app, you should encrypt this secret before storing
        const { error } = await supabaseAdmin
            .from('user_mfa_factors')
            .upsert({
                user_id: userId,
                type: 'totp',
                secret_encrypted: secret, // TODO: Add encryption
                enabled_at: null
            });

        if (error) throw error;

        res.json({
            secret,
            otpauth,
            qrCodeUrl
        });
    } catch (error) {
        logger.error({ error }, 'MFA enroll start failed');
        res.status(500).json({ error: 'Failed to start MFA enrollment' });
    }
});

/**
 * POST /api/v1/auth/mfa/enroll/verify
 * Verifies the first TOTP code and enables the MFA factor.
 */
router.post('/enroll/verify', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const { code } = req.body;

        if (!code) {
            return res.status(400).json({ error: 'Verification code is required' });
        }

        // Fetch the unverified secret
        const { data: factor, error: fetchError } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('*')
            .eq('user_id', userId)
            .eq('type', 'totp')
            .single();

        if (fetchError || !factor) {
            return res.status(400).json({ error: 'No pending MFA enrollment found' });
        }

        // Verify the code
        const verification = totp.verifySync({
            token: code,
            secret: factor.secret_encrypted // TODO: Decrypt
        });

        if (!verification.valid) {
            return res.status(400).json({ error: 'Invalid verification code' });
        }

        // Enable the factor
        const { error: updateError } = await supabaseAdmin
            .from('user_mfa_factors')
            .update({ enabled_at: new Date().toISOString() })
            .eq('id', factor.id);

        if (updateError) throw updateError;

        res.json({ message: 'MFA enabled successfully' });
    } catch (error) {
        logger.error({ error }, 'MFA enroll verify failed');
        res.status(500).json({ error: 'Failed to verify MFA enrollment' });
    }
});

/**
 * POST /api/v1/auth/mfa/challenge/verify
 * Issues/verifies a "recent MFA" proof for the current session.
 */
router.post('/challenge/verify', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const { code } = req.body;

        if (!code) {
            return res.status(400).json({ error: 'Verification code is required' });
        }

        // Fetch the enabled factor
        const { data: factor, error: fetchError } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('*')
            .eq('user_id', userId)
            .eq('type', 'totp')
            .not('enabled_at', 'is', null)
            .single();

        if (fetchError || !factor) {
            return res.status(400).json({ error: 'MFA is not enabled for this user' });
        }

        // Verify the code
        const verification = totp.verifySync({
            token: code,
            secret: factor.secret_encrypted // TODO: Decrypt
        });

        if (!verification.valid) {
            return res.status(400).json({ error: 'Invalid verification code' });
        }

        // Update last used at
        await supabaseAdmin
            .from('user_mfa_factors')
            .update({ last_used_at: new Date().toISOString() })
            .eq('id', factor.id);

        // Record a successful challenge
        const { data: challenge, error: challengeError } = await supabaseAdmin
            .from('user_mfa_challenges')
            .insert({
                user_id: userId,
                factor_id: factor.id,
                expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // Valid for 1 hour
                verified_at: new Date().toISOString()
            })
            .select()
            .single();

        if (challengeError) throw challengeError;

        res.json({
            message: 'MFA challenge verified',
            challenge_id: challenge.challenge_id
        });
    } catch (error) {
        logger.error({ error }, 'MFA challenge verify failed');
        res.status(500).json({ error: 'Failed to verify MFA challenge' });
    }
});

/**
 * POST /api/v1/auth/mfa/disable
 * Disables MFA (requires step-up)
 */
router.post('/disable', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const { challenge_id } = req.body;

        if (!challenge_id) {
            return res.status(400).json({ error: 'MFA challenge verification required to disable MFA' });
        }

        // Verify the challenge was recent and verified
        const { data: challenge, error: challengeError } = await supabaseAdmin
            .from('user_mfa_challenges')
            .select('*')
            .eq('user_id', userId)
            .eq('challenge_id', challenge_id)
            .not('verified_at', 'is', null)
            .gt('expires_at', new Date().toISOString())
            .single();

        if (challengeError || !challenge) {
            return res.status(400).json({ error: 'Invalid or expired MFA challenge' });
        }

        // Disable MFA
        const { error: deleteError } = await supabaseAdmin
            .from('user_mfa_factors')
            .delete()
            .eq('user_id', userId)
            .eq('type', 'totp');

        if (deleteError) throw deleteError;

        res.json({ message: 'MFA disabled successfully' });
    } catch (error) {
        logger.error({ error }, 'MFA disable failed');
        res.status(500).json({ error: 'Failed to disable MFA' });
    }
});

export default router;
