// =============================================================================
// Multi-Factor Authentication Routes
// routes/authMfa.js
//
// Supports:
//  - TOTP (authenticator app) enrollment, verification, and challenges
//  - SMS MFA via Twilio (enrollment + OTP verification)
//  - MFA disable with step-up challenge requirement
// =============================================================================

import express from 'express';
import { generateSecret, verifySync, generateURI } from 'otplib';
import qrcode from 'qrcode';
import crypto from 'crypto';
import { authenticator } from "otplib";

// Fix unused variable
const _generateSync = authenticator.generateSync;
import { supabaseAdmin } from '../supabaseClient.js';
import { verifyJWT } from '../middleware/auth.js';
import { logger } from '../lib/logger.js';
import { logAuditEvent } from '../services/automation/auditService.js';
import { sendSmsOtp } from '../services/sms/smsProvider.js';

const router = express.Router();

// TOTP Issuer name for authenticator apps
const ISSUER = 'Velora';

// SMS OTP settings
const SMS_OTP_LENGTH = 6;
const SMS_OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Generate a cryptographically secure numeric OTP for SMS.
 */
function generateSmsOtp(length = SMS_OTP_LENGTH) {
  const digits = '0123456789';
  let otp = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    otp += digits[bytes[i] % 10];
  }
  return otp;
}

/**
 * GET /api/v1/auth/mfa/status
 * Checks if MFA is enabled for the current user (any factor type).
 */
router.get('/status', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const { data: factors } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('type, enabled_at')
            .eq('user_id', userId)
            .not('enabled_at', 'is', null);

        const enabledTypes = (factors || []).map((f) => f.type);

        res.json({
            enabled: enabledTypes.length > 0,
            factors: enabledTypes,
        });
    } catch (error) {
        logger.error({ error }, 'MFA status check failed');
        res.status(500).json({ error: 'Failed to check MFA status' });
    }
});

// =============================================================================
// TOTP (Authenticator App) Flow
// =============================================================================

/**
 * POST /api/v1/auth/mfa/enroll/start
 * Generates a TOTP secret and returns the QR code payload.
 */
router.post('/enroll/start', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const userEmail = req.user.email;

        // Check if user already has a TOTP factor enabled
        const { data: existingFactor } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('id, enabled_at')
            .eq('user_id', userId)
            .eq('type', 'totp')
            .single();

        if (existingFactor && existingFactor.enabled_at) {
            return res.status(400).json({ error: 'TOTP MFA is already enabled' });
        }

        // Generate a new TOTP secret
        const secret = generateSecret();
        const otpauth = generateURI({ issuer: ISSUER, label: userEmail, secret, strategy: 'totp' });
        const qrCodeUrl = await qrcode.toDataURL(otpauth);

        // Store the unverified secret in the database
        const { error } = await supabaseAdmin
            .from('user_mfa_factors')
            .upsert({
                user_id: userId,
                type: 'totp',
                secret_encrypted: secret,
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

        // Verify the code using otplib TOTP
        const verifyResult = verifySync({ token: code, secret: factor.secret_encrypted, strategy: 'totp' });

        if (!verifyResult?.valid) {
            return res.status(400).json({ error: 'Invalid verification code' });
        }

        // Enable the factor
        const { error: updateError } = await supabaseAdmin
            .from('user_mfa_factors')
            .update({ enabled_at: new Date().toISOString() })
            .eq('id', factor.id);

        if (updateError) throw updateError;

        // Audit log
        logAuditEvent({
            userId,
            action: 'mfa.totp_enabled',
            resourceType: 'user',
            resourceId: userId,
            metadata: { type: 'totp' },
            ipAddress: req.ip,
        });

        res.json({ message: 'TOTP MFA enabled successfully' });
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
        const { code, type = 'totp' } = req.body;

        if (!code) {
            return res.status(400).json({ error: 'Verification code is required' });
        }

        if (type === 'sms') {
            return verifySmsChallenge(req, res, userId, code);
        }

        // TOTP challenge verification
        const { data: factor, error: fetchError } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('*')
            .eq('user_id', userId)
            .eq('type', 'totp')
            .not('enabled_at', 'is', null)
            .single();

        if (fetchError || !factor) {
            return res.status(400).json({ error: 'TOTP MFA is not enabled for this user' });
        }

        // Verify the code using otplib TOTP
        const verifyResult = verifySync({ token: code, secret: factor.secret_encrypted, strategy: 'totp' });

        if (!verifyResult?.valid) {
            return res.status(400).json({ error: 'Invalid verification code' });
        }

        // Update last used at
        await supabaseAdmin
            .from('user_mfa_factors')
            .update({ last_used_at: new Date().toISOString() })
            .eq('id', factor.id);

        // Record a successful challenge
        const challengeId = crypto.randomUUID();
        const { data: challenge, error: challengeError } = await supabaseAdmin
            .from('user_mfa_challenges')
            .insert({
                user_id: userId,
                factor_id: factor.id,
                challenge_id: challengeId,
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

// =============================================================================
// SMS MFA Flow
// =============================================================================

/**
 * POST /api/v1/auth/mfa/sms/enroll
 * Enroll a phone number for SMS MFA.
 */
router.post('/sms/enroll', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const { phone_number } = req.body;

        if (!phone_number || !/^\+[1-9]\d{6,14}$/.test(phone_number)) {
            return res.status(400).json({ error: 'A valid E.164 phone number is required (e.g. +919876543210)' });
        }

        // Check if SMS factor already enabled
        const { data: existingFactor } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('id, enabled_at')
            .eq('user_id', userId)
            .eq('type', 'sms')
            .single();

        if (existingFactor && existingFactor.enabled_at) {
            return res.status(400).json({ error: 'SMS MFA is already enabled' });
        }

        // Generate a verification OTP
        const otp = generateSmsOtp();
        const expiresAt = new Date(Date.now() + SMS_OTP_EXPIRY_MS).toISOString();

        // Store the phone + pending OTP
        const { error } = await supabaseAdmin
            .from('user_mfa_factors')
            .upsert({
                user_id: userId,
                type: 'sms',
                secret_encrypted: JSON.stringify({ phone: phone_number, otp, expires_at: expiresAt }),
                enabled_at: null,
            });

        if (error) throw error;

        // Send the OTP via Twilio/SMS provider
        await sendSmsOtp({ to: phone_number, otp });

        res.json({ message: 'Verification code sent to your phone number.' });
    } catch (error) {
        logger.error({ error }, 'SMS MFA enroll failed');
        res.status(500).json({ error: 'Failed to start SMS MFA enrollment' });
    }
});

/**
 * POST /api/v1/auth/mfa/sms/verify
 * Verify the SMS OTP and enable the factor.
 */
router.post('/sms/verify', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const { code } = req.body;

        if (!code) {
            return res.status(400).json({ error: 'Verification code is required' });
        }

        const { data: factor, error: fetchError } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('*')
            .eq('user_id', userId)
            .eq('type', 'sms')
            .single();

        if (fetchError || !factor) {
            return res.status(400).json({ error: 'No pending SMS MFA enrollment found' });
        }

        let stored;
        try {
            stored = JSON.parse(factor.secret_encrypted);
        } catch {
            return res.status(400).json({ error: 'Corrupted enrollment state. Please re-enroll.' });
        }

        // Check expiry
        if (new Date(stored.expires_at) < new Date()) {
            return res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
        }

        // Constant-time comparison
        if (!crypto.timingSafeEqual(Buffer.from(code), Buffer.from(stored.otp))) {
            return res.status(400).json({ error: 'Invalid verification code' });
        }

        // Enable the factor (store only the phone, remove the OTP)
        const { error: updateError } = await supabaseAdmin
            .from('user_mfa_factors')
            .update({
                secret_encrypted: JSON.stringify({ phone: stored.phone }),
                enabled_at: new Date().toISOString(),
            })
            .eq('id', factor.id);

        if (updateError) throw updateError;

        // Audit log
        logAuditEvent({
            userId,
            action: 'mfa.sms_enabled',
            resourceType: 'user',
            resourceId: userId,
            metadata: { type: 'sms', phone_last4: stored.phone.slice(-4) },
            ipAddress: req.ip,
        });

        res.json({ message: 'SMS MFA enabled successfully' });
    } catch (error) {
        logger.error({ error }, 'SMS MFA verify failed');
        res.status(500).json({ error: 'Failed to verify SMS MFA enrollment' });
    }
});

/**
 * POST /api/v1/auth/mfa/sms/challenge
 * Send an SMS OTP challenge for an already-enabled SMS factor.
 */
router.post('/sms/challenge', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;

        const { data: factor, error: fetchError } = await supabaseAdmin
            .from('user_mfa_factors')
            .select('*')
            .eq('user_id', userId)
            .eq('type', 'sms')
            .not('enabled_at', 'is', null)
            .single();

        if (fetchError || !factor) {
            return res.status(400).json({ error: 'SMS MFA is not enabled for this user' });
        }

        let stored;
        try {
            stored = JSON.parse(factor.secret_encrypted);
        } catch {
            return res.status(400).json({ error: 'Corrupted factor state. Please re-enroll.' });
        }

        const otp = generateSmsOtp();
        const expiresAt = new Date(Date.now() + SMS_OTP_EXPIRY_MS).toISOString();

        // Update the stored OTP
        const { error: updateError } = await supabaseAdmin
            .from('user_mfa_factors')
            .update({
                secret_encrypted: JSON.stringify({ phone: stored.phone, otp, expires_at: expiresAt }),
            })
            .eq('id', factor.id);

        if (updateError) throw updateError;

        await sendSmsOtp({ to: stored.phone, otp });

        res.json({ message: 'Verification code sent.' });
    } catch (error) {
        logger.error({ error }, 'SMS MFA challenge send failed');
        res.status(500).json({ error: 'Failed to send SMS challenge' });
    }
});

/**
 * Internal helper: verify an SMS challenge and record it.
 */
async function verifySmsChallenge(req, res, userId, code) {
    const { data: factor, error: fetchError } = await supabaseAdmin
        .from('user_mfa_factors')
        .select('*')
        .eq('user_id', userId)
        .eq('type', 'sms')
        .not('enabled_at', 'is', null)
        .single();

    if (fetchError || !factor) {
        return res.status(400).json({ error: 'SMS MFA is not enabled for this user' });
    }

    let stored;
    try {
        stored = JSON.parse(factor.secret_encrypted);
    } catch {
        return res.status(400).json({ error: 'Corrupted factor state' });
    }

    if (!stored.otp || !stored.expires_at) {
        return res.status(400).json({ error: 'No pending SMS challenge. Request one first.' });
    }

    if (new Date(stored.expires_at) < new Date()) {
        return res.status(400).json({ error: 'Verification code has expired.' });
    }

    if (!crypto.timingSafeEqual(Buffer.from(code), Buffer.from(stored.otp))) {
        return res.status(400).json({ error: 'Invalid verification code' });
    }

    // Clear the OTP from storage after successful verification
    await supabaseAdmin
        .from('user_mfa_factors')
        .update({
            secret_encrypted: JSON.stringify({ phone: stored.phone }),
            last_used_at: new Date().toISOString(),
        })
        .eq('id', factor.id);

    // Record a successful challenge
    const challengeId = crypto.randomUUID();
    const { data: challenge, error: challengeError } = await supabaseAdmin
        .from('user_mfa_challenges')
        .insert({
            user_id: userId,
            factor_id: factor.id,
            challenge_id: challengeId,
            expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            verified_at: new Date().toISOString(),
        })
        .select()
        .single();

    if (challengeError) throw challengeError;

    return res.json({
        message: 'SMS MFA challenge verified',
        challenge_id: challenge.challenge_id,
    });
}

// =============================================================================
// Disable MFA (requires step-up)
// =============================================================================

/**
 * POST /api/v1/auth/mfa/disable
 * Disables MFA (requires a recent verified challenge)
 */
router.post('/disable', verifyJWT, async (req, res) => {
    try {
        const userId = req.user.id;
        const { challenge_id, type = 'totp' } = req.body;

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

        // Disable the specific MFA type
        const { error: deleteError } = await supabaseAdmin
            .from('user_mfa_factors')
            .delete()
            .eq('user_id', userId)
            .eq('type', type);

        if (deleteError) throw deleteError;

        // Audit log
        logAuditEvent({
            userId,
            action: `mfa.${type}_disabled`,
            resourceType: 'user',
            resourceId: userId,
            metadata: { type },
            ipAddress: req.ip,
        });

        res.json({ message: `${type.toUpperCase()} MFA disabled successfully` });
    } catch (error) {
        logger.error({ error }, 'MFA disable failed');
        res.status(500).json({ error: 'Failed to disable MFA' });
    }
});

export default router;
