// =============================================================================
// Integrations Routes — Connect/disconnect WhatsApp
// routes/integrations.js
//
// Managed by authenticated users (dashboard)
// Handles WhatsApp setup: connect, disconnect, list
// =============================================================================

import { Router } from "express";
import { supabase } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole, verifyBotApiKey } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import { z } from "zod";
import { logger, getRequestId } from "../lib/logger.js";

const router = Router();

// =============================================================================
// Validation Schemas
// =============================================================================

const WhatsAppConnectSchema = z.object({
  bot_id: z.string().uuid("Invalid bot_id format"),
  meta_phone_number_id: z.string().min(1, "Phone number ID required"),
  meta_access_token: z.string().min(1, "Access token required"),
  meta_business_account_id: z.string().optional(),
});

const WhatsAppDisconnectSchema = z.object({
  integration_id: z.string().uuid("Invalid integration_id format"),
});

// =============================================================================
// POST /api/integrations/whatsapp/connect — Create a WhatsApp integration
// =============================================================================
// Dashboard endpoint: user provides Meta credentials
// We validate and store the integration record

router.post(
  "/whatsapp/connect",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(WhatsAppConnectSchema),
  async (req, res, next) => {
    try {
      const { bot_id, meta_phone_number_id, meta_access_token, meta_business_account_id } =
        req.body;

      // 1. Verify bot exists in this workspace
      const { data: bot, error: botError } = await supabase
        .from("bots")
        .select("id")
        .eq("id", bot_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (botError || !bot) {
        throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
      }

      // 2. Check if integration already exists for this phone number
      const { data: existing } = await supabase
        .from("integrations")
        .select("id, status")
        .eq("meta_phone_number_id", meta_phone_number_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (existing) {
        if (existing.status === "connected") {
          throw new AppError(
            "This phone number is already connected.",
            409,
            "ALREADY_CONNECTED"
          );
        }
        // If disconnected, we'll update the record below
      }

      // 3. Test Meta API connection (validate token + phone number)
      const testResult = await testMetaConnection(meta_phone_number_id, meta_access_token);

      if (!testResult.success) {
        throw new AppError(
          `Failed to connect to WhatsApp: ${testResult.error}`,
          400,
          "META_CONNECTION_FAILED"
        );
      }

      // 4. Create or update integration record
      const integrationData = {
        workspace_id: req.workspaceId,
        bot_id,
        channel: "whatsapp",
        status: "connected",
        meta_phone_number_id,
        meta_access_token, // TODO: Encrypt this in production
        meta_business_account_id: meta_business_account_id || null,
        last_tested_at: new Date().toISOString(),
      };

      let integration;

      if (existing) {
        const { data, error } = await supabase
          .from("integrations")
          .update(integrationData)
          .eq("id", existing.id)
          .eq("workspace_id", req.workspaceId)
          .select()
          .single();

        if (error) {
          throw new Error(`Failed to update integration: ${error.message}`);
        }
        integration = data;
      } else {
        const { data, error } = await supabase
          .from("integrations")
          .insert(integrationData)
          .select()
          .single();

        if (error) {
          throw new Error(`Failed to create integration: ${error.message}`);
        }
        integration = data;
      }

      logger.info({
        requestId: getRequestId(req),
        integrationId: integration.id,
        botId: bot_id
      }, `[integrations] WhatsApp connected successfully`);

      return res.status(200).json({
        id: integration.id,
        status: "connected",
        channel: "whatsapp",
        phone_number_id: integration.meta_phone_number_id,
        message: "WhatsApp integration connected successfully",
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/whatsapp/disconnect — Disconnect WhatsApp
// =============================================================================

router.post(
  "/whatsapp/disconnect",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(WhatsAppDisconnectSchema),
  async (req, res, next) => {
    try {
      const { integration_id } = req.body;

      // 1. Verify integration exists and belongs to this workspace
      const { data: integration, error: intError } = await supabase
        .from("integrations")
        .select("id, channel, status")
        .eq("id", integration_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (intError || !integration) {
        throw new AppError("Integration not found.", 404, "INTEGRATION_NOT_FOUND");
      }

      if (integration.channel !== "whatsapp") {
        throw new AppError("This integration is not a WhatsApp channel.", 400, "WRONG_CHANNEL");
      }

      // 2. Mark as disconnected
      const { error: updateError } = await supabase
        .from("integrations")
        .update({
          status: "disconnected",
        })
        .eq("id", integration_id)
        .eq("workspace_id", req.workspaceId);

      if (updateError) {
        throw new Error(`Failed to disconnect: ${updateError.message}`);
      }

      logger.info({
        requestId: getRequestId(req),
        integrationId: integration_id,
        workspaceId: req.workspaceId
      }, `[integrations] WhatsApp disconnected successfully`);

      return res.status(200).json({
        id: integration_id,
        status: "disconnected",
        message: "WhatsApp integration disconnected",
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/integrations — List integrations for workspace
// =============================================================================

router.get(
  "/",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const { data: integrations, error } = await supabase
        .from("integrations")
        .select("id, channel, status, meta_phone_number_id, bot_id, created_at")
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        throw new Error(`Failed to fetch integrations: ${error.message}`);
      }

      return res.status(200).json({
        integrations: integrations || [],
        total: (integrations || []).length,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// Helpers
// =============================================================================

/**
 * testMetaConnection — Verify Meta API credentials work
 *
 * Makes a simple API call to validate the access token and phone number ID.
 *
 * @private
 * @param {string} phoneNumberId - Meta phone_number_id
 * @param {string} accessToken - Meta access token
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function testMetaConnection(phoneNumberId, accessToken) {
  try {
    const url = `https://graph.instagram.com/v18.0/${phoneNumberId}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: data.error?.message || `HTTP ${response.status}`,
      };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err.message,
    };
  }
}

export default router;
