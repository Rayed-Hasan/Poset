// =============================================================================
// SMS Provider — Twilio Integration
// services/sms/smsProvider.js
//
// Sends SMS OTP codes via Twilio. Falls back to console logging in
// development mode or when Twilio credentials are not configured.
// =============================================================================

import { logger } from "../../lib/logger.js";

const {
  TWILIO_ACCOUNT_SID = "",
  TWILIO_AUTH_TOKEN = "",
  TWILIO_PHONE_NUMBER = "",
  NODE_ENV = "development",
} = process.env;

const isTwilioConfigured =
  TWILIO_ACCOUNT_SID.startsWith("AC") &&
  TWILIO_AUTH_TOKEN.length > 10 &&
  TWILIO_PHONE_NUMBER.length > 5;

/**
 * Send an SMS OTP via Twilio REST API.
 * In development (or if Twilio is not configured), logs the OTP to console.
 *
 * @param {Object} params
 * @param {string} params.to   — E.164 phone number (e.g. +919876543210)
 * @param {string} params.otp  — Numeric OTP code
 * @returns {Promise<{ success: boolean, sid?: string }>}
 */
export async function sendSmsOtp({ to, otp }) {
  const body = `Your Velora verification code is: ${otp}. It expires in 5 minutes. Do not share this code.`;

  // Development/fallback mode — log to console
  if (!isTwilioConfigured) {
    if (NODE_ENV === "production") {
      logger.error(
        "[smsProvider] Twilio credentials not configured in production. SMS will NOT be delivered."
      );
      throw new Error("SMS provider not configured");
    }

    logger.info(
      { to, otp: "REDACTED_IN_PROD" },
      `[smsProvider] DEV MODE — SMS OTP for ${to}: ${otp}`
    );
    return { success: true, sid: `dev_mock_${Date.now()}` };
  }

  // Production Twilio delivery via REST API
  try {
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;

    const credentials = Buffer.from(
      `${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`
    ).toString("base64");

    const formBody = new URLSearchParams({
      To: to,
      From: TWILIO_PHONE_NUMBER,
      Body: body,
    });

    const response = await fetch(twilioUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formBody.toString(),
    });

    const result = await response.json();

    if (!response.ok) {
      logger.error(
        {
          status: response.status,
          code: result.code,
          message: result.message,
          to,
        },
        "[smsProvider] Twilio API error"
      );
      throw new Error(`Twilio error: ${result.message || response.status}`);
    }

    logger.info(
      { to, sid: result.sid },
      "[smsProvider] SMS OTP sent successfully"
    );

    return { success: true, sid: result.sid };
  } catch (err) {
    logger.error(
      { error: err.message, to },
      "[smsProvider] Failed to send SMS"
    );
    throw err;
  }
}
