// =============================================================================
// Integrations Routes — Connect/disconnect WhatsApp & Slack
// routes/integrations.js
//
// Managed by authenticated users (dashboard)
// Handles WhatsApp & Slack setup: connect, disconnect, list, test
// =============================================================================

import { Router } from "express";
import { supabase, supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import { requireWorkspaceFeatureFlag } from "../middleware/workspaceFeatures.js";
import { z } from "zod";
import { logger, getRequestId } from "../lib/logger.js";
import { logAuditEvent } from "../services/automation/auditService.js";
import { hashContent, checkDuplicate } from "../services/knowledge/hasher.js";
import { knowledgeQueue } from "../workers/queue.js";
import { PLAN_LIMITS } from "./billing.js";
import { attachWorkspacePlan, normalizePlan } from "../middleware/planGuard.js";
import { sendWhatsAppMessage, sendWhatsAppTemplateMessage } from "../services/whatsapp/sender.js";
import { sendInstagramMessage } from "../services/instagram/sender.js";
import { encryptCredential, decryptCredential, isEncryptedCredential } from "../lib/credentials.js";

const router = Router();
const requireSelfServeIntegrations = requireWorkspaceFeatureFlag("self_serve_enabled", {
  message:
    "Self-serve integrations are disabled for this workspace. Contact poset Concierge to manage channel integrations.",
  code: "SELF_SERVE_DISABLED",
});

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

const InstagramConnectSchema = z.object({
  bot_id: z.string().uuid("Invalid bot_id format"),
  instagram_business_account_id: z.string().min(1, "Instagram business account ID required"),
  instagram_page_id: z.string().min(1).optional(),
  instagram_access_token: z.string().min(1, "Instagram access token required"),
});

const InstagramDisconnectSchema = z.object({
  integration_id: z.string().uuid("Invalid integration_id format"),
});

const WhatsAppTestSchema = z.object({
  recipient_phone: z.string().trim().min(7, "Recipient phone number is required").max(25),
  integration_id: z.string().uuid("Invalid integration_id format"),
});

const WhatsAppTemplateSchema = z.object({
  recipient_phone: z.string().trim().min(7, "Recipient phone number is required").max(25),
  integration_id: z.string().uuid("Invalid integration_id format"),
  template_name: z.string().min(1, "Template name is required"),
  template_components: z.object({}).optional(),
});

const InstagramTestSchema = z.object({
  recipient_id: z.string().trim().min(1, "Recipient Instagram ID is required"),
  integration_id: z.string().uuid("Invalid integration_id format"),
});

const SlackConnectSchema = z.object({
  webhook_url: z
    .string()
    .url("Must be a valid URL")
    .refine(
      (url) => url.startsWith("https://hooks.slack.com/"),
      "Must be a valid Slack Incoming Webhook URL"
    ),
  channel_name: z.string().max(100).optional(),
  label: z.string().max(255).trim().optional(),
});

const SlackDisconnectSchema = z.object({
  integration_id: z.string().uuid("Invalid integration_id format"),
});

const RotateIntegrationSecretsSchema = z.object({
  dry_run: z.boolean().optional().default(false),
});

const ImportTemplatesSchema = z.object({
  waba_id: z.string().min(1, "WABA ID is required"),
  access_token: z.string().min(1, "Access token is required"),
  bot_id: z.string().uuid("Invalid bot_id format").optional(),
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
  requireSelfServeIntegrations,
  attachWorkspacePlan,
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

      const { planName, limits } = getWorkspacePlanAndLimits(req.workspacePlan);
      await assertMessagingChannelCapacity({
        workspaceId: req.workspaceId,
        planName,
        limits,
      });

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
        meta_access_token: encryptCredential(meta_access_token),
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

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "integration.connected",
        resourceType: "integration",
        resourceId: integration.id,
        metadata: { channel: "whatsapp", phone_number_id: meta_phone_number_id },
        ipAddress: req.ip,
      });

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
  requireSelfServeIntegrations,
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

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "integration.disconnected",
        resourceType: "integration",
        resourceId: integration_id,
        metadata: { channel: "whatsapp" },
        ipAddress: req.ip,
      });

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
// POST /api/integrations/instagram/connect — Create an Instagram integration
// =============================================================================

router.post(
  "/instagram/connect",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  attachWorkspacePlan,
  requireRole("admin"),
  validateBody(InstagramConnectSchema),
  async (req, res, next) => {
    try {
      const {
        bot_id,
        instagram_business_account_id,
        instagram_page_id,
        instagram_access_token,
      } = req.body;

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

      // 2. Check if integration already exists for this Instagram account
      const { data: existing } = await supabase
        .from("integrations")
        .select("id, status")
        .eq("workspace_id", req.workspaceId)
        .or("channel.eq.instagram,type.eq.instagram")
        .contains("config", {
          instagram_business_account_id,
        })
        .single();

      if (existing && existing.status === "connected") {
        throw new AppError(
          "This Instagram account is already connected.",
          409,
          "ALREADY_CONNECTED"
        );
      }

      const { planName, limits } = getWorkspacePlanAndLimits(req.workspacePlan);
      await assertMessagingChannelCapacity({
        workspaceId: req.workspaceId,
        planName,
        limits,
      });

      // 3. Test Meta API connection (validate token + instagram business account)
      const testResult = await testInstagramConnection(
        instagram_business_account_id,
        instagram_access_token
      );

      if (!testResult.success) {
        throw new AppError(
          `Failed to connect to Instagram: ${testResult.error}`,
          400,
          "INSTAGRAM_CONNECTION_FAILED"
        );
      }

      // 4. Create or update integration record
      const encryptedInstagramToken = encryptCredential(instagram_access_token);
      const integrationData = {
        workspace_id: req.workspaceId,
        bot_id,
        channel: "instagram",
        type: "instagram",
        status: "connected",
        meta_access_token: encryptedInstagramToken,
        connected_at: new Date().toISOString(),
        config: {
          instagram_business_account_id,
          instagram_page_id: instagram_page_id || null,
          instagram_access_token: encryptedInstagramToken,
        },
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

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "integration.connected",
        resourceType: "integration",
        resourceId: integration.id,
        metadata: {
          channel: "instagram",
          instagram_business_account_id,
        },
        ipAddress: req.ip,
      });

      logger.info(
        {
          requestId: getRequestId(req),
          integrationId: integration.id,
          botId: bot_id,
          instagramBusinessAccountId: instagram_business_account_id,
        },
        "[integrations] Instagram connected successfully"
      );

      return res.status(200).json({
        id: integration.id,
        status: "connected",
        channel: "instagram",
        instagram_business_account_id,
        message: "Instagram integration connected successfully",
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/instagram/disconnect — Disconnect Instagram
// =============================================================================

router.post(
  "/instagram/disconnect",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  requireRole("admin"),
  validateBody(InstagramDisconnectSchema),
  async (req, res, next) => {
    try {
      const { integration_id } = req.body;

      const { data: integration, error: intError } = await supabase
        .from("integrations")
        .select("id, channel, type, status")
        .eq("id", integration_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (intError || !integration) {
        throw new AppError("Integration not found.", 404, "INTEGRATION_NOT_FOUND");
      }

      if (integration.channel !== "instagram" && integration.type !== "instagram") {
        throw new AppError("This integration is not an Instagram channel.", 400, "WRONG_CHANNEL");
      }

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

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "integration.disconnected",
        resourceType: "integration",
        resourceId: integration_id,
        metadata: { channel: "instagram" },
        ipAddress: req.ip,
      });

      logger.info(
        {
          requestId: getRequestId(req),
          integrationId: integration_id,
          workspaceId: req.workspaceId,
        },
        "[integrations] Instagram disconnected successfully"
      );

      return res.status(200).json({
        id: integration_id,
        status: "disconnected",
        message: "Instagram integration disconnected",
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/import-templates — Import approved Meta templates to KB
// =============================================================================

router.post(
  "/import-templates",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  requireRole("admin"),
  validateBody(ImportTemplatesSchema),
  async (req, res, next) => {
    try {
      const { waba_id, access_token, bot_id } = req.body;
      const workspaceId = req.workspaceId;

      const targetBotId = await resolveTemplateImportBotId({
        workspaceId,
        requestedBotId: bot_id,
        wabaId: waba_id,
      });

      const templatesRes = await fetch(
        `https://graph.facebook.com/v18.0/${waba_id}/message_templates?limit=100`,
        {
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        }
      );

      if (!templatesRes.ok) {
        const errorBody = await templatesRes.text().catch(() => "(unreadable)");
        throw new AppError(
          `Could not fetch templates. Check WABA credentials. (${templatesRes.status}) ${errorBody}`,
          400,
          "TEMPLATE_IMPORT_FAILED"
        );
      }

      const templatePayload = await templatesRes.json();
      const templates = Array.isArray(templatePayload?.data) ? templatePayload.data : [];
      const approvedTemplates = templates.filter((template) => template?.status === "APPROVED");

      if (approvedTemplates.length === 0) {
        return res.status(200).json({
          success: true,
          imported: 0,
          skipped: 0,
          failed: 0,
          message: "No approved templates found for this WABA.",
        });
      }

      let imported = 0;
      let skipped = 0;
      let failed = 0;

      for (const template of approvedTemplates) {
        try {
          const content = extractTemplateText(template);
          const contentHash = hashContent(content);
          const { exists } = await checkDuplicate(supabase, workspaceId, contentHash);

          if (exists) {
            skipped += 1;
            continue;
          }

          const { data: doc, error: docError } = await supabase
            .from("knowledge_base_documents")
            .insert({
              bot_id: targetBotId,
              workspace_id: workspaceId,
              source_type: "manual_faq",
              source_url: content,
              file_name: `Template: ${template?.name || "Untitled"}`,
              status: "pending",
              content_hash: contentHash,
            })
            .select("id")
            .single();

          if (docError || !doc) {
            failed += 1;
            continue;
          }

          await knowledgeQueue.add("ingest_document", { documentId: doc.id });
          imported += 1;
        } catch (templateErr) {
          failed += 1;
          logger.warn(
            {
              workspaceId,
              templateName: template?.name,
              error: templateErr.message,
            },
            "[integrations] Template import item failed"
          );
        }
      }

      logger.info(
        {
          requestId: getRequestId(req),
          workspaceId,
          targetBotId,
          imported,
          skipped,
          failed,
        },
        "[integrations] WhatsApp template import completed"
      );

      return res.status(200).json({
        success: true,
        imported,
        skipped,
        failed,
        message: `${imported} templates queued for knowledge base import.`,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/slack/connect — Store Slack webhook URL
// =============================================================================

router.post(
  "/slack/connect",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  requireRole("admin"),
  validateBody(SlackConnectSchema),
  async (req, res, next) => {
    try {
      const { webhook_url, channel_name, label } = req.body;

      // Check if a Slack integration already exists
      const { data: existing } = await supabase
        .from("integrations")
        .select("id, status")
        .eq("workspace_id", req.workspaceId)
        .eq("type", "slack")
        .single();

      const integrationData = {
        workspace_id: req.workspaceId,
        bot_id: null, // Slack is workspace-level, not bot-specific
        type: "slack",
        status: "connected",
        config: {
          webhook_url: encryptCredential(webhook_url),
          channel_name: channel_name || null,
          label: label || "Slack Notifications",
        },
        connected_at: new Date().toISOString(),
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

        if (error) throw new Error(`Failed to update Slack integration: ${error.message}`);
        integration = data;
      } else {
        const { data, error } = await supabase
          .from("integrations")
          .insert(integrationData)
          .select()
          .single();

        if (error) throw new Error(`Failed to create Slack integration: ${error.message}`);
        integration = data;
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "integration.connected",
        resourceType: "integration",
        resourceId: integration.id,
        metadata: { channel: "slack", channel_name },
        ipAddress: req.ip,
      });

      logger.info({
        requestId: getRequestId(req),
        integrationId: integration.id,
      }, "[integrations] Slack connected successfully");

      return res.status(200).json({
        id: integration.id,
        status: "connected",
        channel: "slack",
        message: "Slack integration connected successfully",
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/slack/disconnect — Disconnect Slack
// =============================================================================

router.post(
  "/slack/disconnect",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  requireRole("admin"),
  validateBody(SlackDisconnectSchema),
  async (req, res, next) => {
    try {
      const { integration_id } = req.body;

      const { data: integration, error: intError } = await supabase
        .from("integrations")
        .select("id, type, status")
        .eq("id", integration_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (intError || !integration) {
        throw new AppError("Integration not found.", 404, "INTEGRATION_NOT_FOUND");
      }

      if (integration.type !== "slack") {
        throw new AppError("This integration is not a Slack channel.", 400, "WRONG_CHANNEL");
      }

      const { error: updateError } = await supabase
        .from("integrations")
        .update({ status: "disconnected" })
        .eq("id", integration_id)
        .eq("workspace_id", req.workspaceId);

      if (updateError) throw new Error(`Failed to disconnect: ${updateError.message}`);

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "integration.disconnected",
        resourceType: "integration",
        resourceId: integration_id,
        metadata: { channel: "slack" },
        ipAddress: req.ip,
      });

      return res.status(200).json({
        id: integration_id,
        status: "disconnected",
        message: "Slack integration disconnected",
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/slack/test — Send a test message to Slack
// =============================================================================

router.post(
  "/slack/test",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      // Look up the connected Slack integration
      const { data: integration, error } = await supabase
        .from("integrations")
        .select("id, config")
        .eq("workspace_id", req.workspaceId)
        .eq("type", "slack")
        .eq("status", "connected")
        .single();

      if (error || !integration) {
        throw new AppError("No active Slack integration found.", 404, "NO_SLACK");
      }

      const webhookUrl = decryptCredential(integration.config?.webhook_url);
      if (!webhookUrl) {
        throw new AppError("Slack webhook URL not configured.", 400, "NO_WEBHOOK_URL");
      }

      // Send test message
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "✅ poset test message — your Slack integration is working!",
          blocks: [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: "✅ *poset Slack Integration Test*\n\nIf you can see this message, your Slack integration is configured correctly.",
              },
            },
            {
              type: "context",
              elements: [
                { type: "mrkdwn", text: `Sent at ${new Date().toISOString()}` },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "(unreadable)");
        throw new AppError(
          `Slack webhook returned ${response.status}: ${body}`,
          400,
          "SLACK_WEBHOOK_FAILED"
        );
      }

      const { error: updateError } = await supabase
        .from("integrations")
        .update({ last_tested_at: new Date().toISOString() })
        .eq("id", integration.id)
        .eq("workspace_id", req.workspaceId);

      if (updateError) {
        logger.warn(
          {
            requestId: getRequestId(req),
            integrationId: integration.id,
            workspaceId: req.workspaceId,
            error: updateError.message,
          },
          "[integrations] Failed to update Slack last_tested_at"
        );
      }

      return res.status(200).json({
        success: true,
        message: "Test message sent to Slack successfully",
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/whatsapp/test — Send a test WhatsApp message
// =============================================================================

router.post(
  "/whatsapp/test",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  requireRole("admin"),
  validateBody(WhatsAppTestSchema),
  async (req, res, next) => {
    try {
      const { recipient_phone, integration_id } = req.body;

      // Look up integration
      const { data: integration, error } = await supabase
        .from("integrations")
        .select("*")
        .eq("id", integration_id)
        .eq("workspace_id", req.workspaceId)
        .eq("channel", "whatsapp")
        .eq("status", "connected")
        .single();

      if (error || !integration) {
        throw new AppError("Active WhatsApp integration not found.", 404, "NOT_FOUND");
      }

      const accessToken = decryptCredential(integration.meta_access_token);

      const result = await sendWhatsAppMessage(
        accessToken,
        integration.meta_phone_number_id,
        recipient_phone,
        "✅ poset test message — your WhatsApp integration is connected correctly!"
      );

      const { error: updateError } = await supabase
        .from("integrations")
        .update({ last_tested_at: new Date().toISOString() })
        .eq("id", integration.id)
        .eq("workspace_id", req.workspaceId);

      if (updateError) {
        logger.warn(
          {
            requestId: getRequestId(req),
            integrationId: integration.id,
            workspaceId: req.workspaceId,
            error: updateError.message,
          },
          "[integrations] Failed to update WhatsApp last_tested_at"
        );
      }

      return res.status(200).json({
        success: true,
        message: "Test message sent successfully.",
        messageId: result.messageId,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/whatsapp/template — Send a WhatsApp template message
// =============================================================================

router.post(
  "/whatsapp/template",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  requireRole("admin"),
  validateBody(WhatsAppTemplateSchema),
  async (req, res, next) => {
    try {
      const { recipient_phone, integration_id, template_name, template_components } = req.body;

      // Look up integration
      const { data: integration, error } = await supabase
        .from("integrations")
        .select("*")
        .eq("id", integration_id)
        .eq("workspace_id", req.workspaceId)
        .eq("channel", "whatsapp")
        .eq("status", "connected")
        .single();

      if (error || !integration) {
        throw new AppError("Active WhatsApp integration not found.", 404, "NOT_FOUND");
      }

      const accessToken = decryptCredential(integration.meta_access_token);

      const result = await sendWhatsAppTemplateMessage(
        accessToken,
        integration.meta_phone_number_id,
        recipient_phone,
        template_name,
        template_components
      );

      logger.info({
        requestId: getRequestId(req),
        integrationId: integration.id,
        templateName: template_name,
        recipientPhone: recipient_phone,
      }, "[integrations] WhatsApp template message sent");

      return res.status(200).json({
        success: true,
        message: "Template message sent successfully.",
        messageId: result.messageId,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/instagram/test — Send a test Instagram message
// =============================================================================

router.post(
  "/instagram/test",
  verifyJWT,
  requireWorkspace,
  requireSelfServeIntegrations,
  requireRole("admin"),
  validateBody(InstagramTestSchema),
  async (req, res, next) => {
    try {
      const { recipient_id, integration_id } = req.body;

      // Look up integration
      const { data: integration, error } = await supabase
        .from("integrations")
        .select("*")
        .eq("id", integration_id)
        .eq("workspace_id", req.workspaceId)
        .or("channel.eq.instagram,type.eq.instagram")
        .eq("status", "connected")
        .single();

      if (error || !integration) {
        throw new AppError("Active Instagram integration not found.", 404, "NOT_FOUND");
      }

      const config = integration.config || {};
      const accessToken = decryptCredential(
        integration.meta_access_token || config.instagram_access_token
      );
      const result = await sendInstagramMessage(
        accessToken,
        config.instagram_business_account_id,
        recipient_id,
        "✅ poset test message — your Instagram integration is connected correctly!"
      );

      const { error: updateError } = await supabase
        .from("integrations")
        .update({ last_tested_at: new Date().toISOString() })
        .eq("id", integration.id)
        .eq("workspace_id", req.workspaceId);

      if (updateError) {
        logger.warn(
          {
            requestId: getRequestId(req),
            integrationId: integration.id,
            workspaceId: req.workspaceId,
            error: updateError.message,
          },
          "[integrations] Failed to update Instagram last_tested_at"
        );
      }

      return res.status(200).json({
        success: true,
        message: "Test message sent successfully.",
        messageId: result.messageId,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/integrations/rotate-secrets — Re-encrypt stored credentials
// =============================================================================

router.post(
  "/rotate-secrets",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateBody(RotateIntegrationSecretsSchema),
  async (req, res, next) => {
    try {
      const { dry_run } = req.body;

      const { data: integrations, error } = await supabaseAdmin
        .from("integrations")
        .select("id, meta_access_token, config")
        .eq("workspace_id", req.workspaceId);

      if (error) {
        throw new AppError("Failed to scan integrations.", 500);
      }

      let updated = 0;
      const scanned = integrations?.length ?? 0;

      for (const integration of integrations || []) {
        const updates = {};

        if (
          integration.meta_access_token &&
          !isEncryptedCredential(integration.meta_access_token)
        ) {
          updates.meta_access_token = encryptCredential(integration.meta_access_token);
        }

        const { config: nextConfig, changed } = encryptConfigSecrets(integration.config);
        if (changed) {
          updates.config = nextConfig;
        }

        if (Object.keys(updates).length === 0) {
          continue;
        }

        updated += 1;

        if (!dry_run) {
          const { error: updateError } = await supabaseAdmin
            .from("integrations")
            .update({
              ...updates,
              updated_at: new Date().toISOString(),
            })
            .eq("id", integration.id)
            .eq("workspace_id", req.workspaceId);

          if (updateError) {
            throw new AppError("Failed to update integration secrets.", 500);
          }
        }
      }

      if (!dry_run && updated > 0) {
        await logAuditEvent({
          workspaceId: req.workspaceId,
          userId: req.user.id,
          action: "integration.secrets_rotated",
          resourceType: "integration",
          resourceId: null,
          metadata: { updated, scanned },
          ipAddress: req.ip,
        });
      }

      return res.status(200).json({
        data: {
          scanned,
          updated,
          dry_run: Boolean(dry_run),
        },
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
        .select(
          "id, channel, type, status, meta_phone_number_id, meta_access_token, bot_id, config, created_at, connected_at, last_tested_at"
        )
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        throw new Error(`Failed to fetch integrations: ${error.message}`);
      }

      const safeIntegrations = (integrations || []).map(sanitizeIntegrationForClient);

      return res.status(200).json({
        integrations: safeIntegrations,
        total: safeIntegrations.length,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// Helpers
// =============================================================================

const SECRET_CONFIG_KEYS = new Set([
  "webhook_url",
  "instagram_access_token",
  "stripe_api_key",
  "stripe_secret",
  "stripe_secret_key",
  "client_secret",
  "client_secret_key",
  "secret_key",
  "api_key",
  "access_token",
  "token",
  "authorization",
]);

function encryptConfigSecrets(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return { config: config ?? {}, changed: false };
  }

  let changed = false;
  const encrypted = {};

  for (const [key, value] of Object.entries(config)) {
    if (SECRET_CONFIG_KEYS.has(key) && typeof value === "string" && value) {
      if (!isEncryptedCredential(value)) {
        encrypted[key] = encryptCredential(value);
        changed = true;
      } else {
        encrypted[key] = value;
      }
      continue;
    }

    if (value && typeof value === "object" && !Array.isArray(value)) {
      const nested = encryptConfigSecrets(value);
      encrypted[key] = nested.config;
      if (nested.changed) {
        changed = true;
      }
      continue;
    }

    encrypted[key] = value;
  }

  return { config: encrypted, changed };
}

function redactSecretValue(value) {
  if (typeof value !== "string") {
    return "[REDACTED]";
  }

  if (value.length <= 8) {
    return "[REDACTED]";
  }

  return `${value.slice(0, 4)}...${value.slice(-2)}`;
}

function redactIntegrationConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return config ?? {};
  }

  const redacted = {};

  for (const [key, value] of Object.entries(config)) {
    if (SECRET_CONFIG_KEYS.has(key)) {
      redacted[key] = redactSecretValue(value);
      continue;
    }

    if (value && typeof value === "object" && !Array.isArray(value)) {
      redacted[key] = redactIntegrationConfig(value);
      continue;
    }

    redacted[key] = value;
  }

  return redacted;
}

function sanitizeIntegrationForClient(integration) {
  const rawConfig = integration?.config && typeof integration.config === "object"
    ? integration.config
    : {};

  return {
    id: integration.id,
    channel: integration.channel,
    type: integration.type,
    status: integration.status,
    meta_phone_number_id: integration.meta_phone_number_id,
    bot_id: integration.bot_id,
    config: redactIntegrationConfig(rawConfig),
    created_at: integration.created_at,
    connected_at: integration.connected_at,
    last_tested_at: integration.last_tested_at,
    credentials: {
      has_meta_access_token: Boolean(integration.meta_access_token),
      has_instagram_access_token: Boolean(rawConfig.instagram_access_token),
      has_webhook_url: Boolean(rawConfig.webhook_url),
    },
  };
}

function getWorkspacePlanAndLimits(workspacePlan) {
  const planName = normalizePlan(workspacePlan || "scale");
  return {
    planName,
    limits: PLAN_LIMITS[planName] ?? PLAN_LIMITS.scale,
  };
}

async function assertMessagingChannelCapacity({ workspaceId, planName, limits }) {
  const rawLimit = limits.messaging_channels ?? limits.whatsapp_numbers;
  const channelLimit = rawLimit == null ? Infinity : rawLimit;

  if (!Number.isFinite(channelLimit)) {
    return;
  }

  const { count, error } = await supabase
    .from("integrations")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("status", "connected")
    .or("channel.eq.whatsapp,channel.eq.instagram,type.eq.instagram");

  if (error) {
    throw new AppError("Failed to validate messaging channel limits.", 500);
  }

  if ((count ?? 0) >= channelLimit) {
    throw new AppError(
      `Your ${planName} plan allows up to ${channelLimit} connected WhatsApp/Instagram channels. Upgrade to connect more.`,
      403,
      "PLAN_LIMIT_REACHED"
    );
  }
}

async function resolveTemplateImportBotId({ workspaceId, requestedBotId, wabaId }) {
  if (requestedBotId) {
    const { data: bot } = await supabase
      .from("bots")
      .select("id")
      .eq("id", requestedBotId)
      .eq("workspace_id", workspaceId)
      .single();

    if (!bot) {
      throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
    }

    return requestedBotId;
  }

  const { data: wabaIntegration } = await supabase
    .from("integrations")
    .select("bot_id")
    .eq("workspace_id", workspaceId)
    .eq("channel", "whatsapp")
    .eq("status", "connected")
    .eq("meta_business_account_id", wabaId)
    .not("bot_id", "is", null)
    .limit(1);

  if (wabaIntegration?.[0]?.bot_id) {
    return wabaIntegration[0].bot_id;
  }

  const { data: anyWhatsappIntegration } = await supabase
    .from("integrations")
    .select("bot_id")
    .eq("workspace_id", workspaceId)
    .eq("channel", "whatsapp")
    .eq("status", "connected")
    .not("bot_id", "is", null)
    .limit(1);

  if (anyWhatsappIntegration?.[0]?.bot_id) {
    return anyWhatsappIntegration[0].bot_id;
  }

  const { data: firstBot } = await supabase
    .from("bots")
    .select("id")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true })
    .limit(1);

  if (firstBot?.[0]?.id) {
    return firstBot[0].id;
  }

  throw new AppError(
    "No bot found in this workspace. Create a bot before importing templates.",
    400,
    "BOT_REQUIRED"
  );
}

function extractTemplateText(template) {
  const parts = [];

  parts.push(`Template name: ${template?.name || "unknown"}`);
  parts.push(`Category: ${template?.category || "unknown"}`);
  parts.push(`Language: ${template?.language || "unknown"}`);

  for (const component of template?.components || []) {
    if (component.type === "HEADER" && component.text) {
      parts.push(`Header: ${component.text}`);
    }

    if (component.type === "BODY" && component.text) {
      parts.push(`Body: ${component.text}`);
    }

    if (component.type === "FOOTER" && component.text) {
      parts.push(`Footer: ${component.text}`);
    }

    if (component.type === "BUTTONS" && Array.isArray(component.buttons)) {
      component.buttons.forEach((button, index) => {
        const text = button?.text || button?.payload || "(empty)";
        parts.push(`Button ${index + 1}: ${text}`);
      });
    }
  }

  return parts.join("\n");
}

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
    const url = `https://graph.facebook.com/v18.0/${phoneNumberId}?fields=id,display_phone_number`;

    const response = await fetchWithTimeout(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const data = await readJsonSafely(response);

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

/**
 * testInstagramConnection — Verify Instagram API credentials work
 *
 * Makes a simple API call to validate the access token and instagram account ID.
 *
 * @private
 * @param {string} instagramBusinessAccountId
 * @param {string} accessToken
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function testInstagramConnection(instagramBusinessAccountId, accessToken) {
  try {
    const url = `https://graph.facebook.com/v18.0/${instagramBusinessAccountId}?fields=id,username`;

    const response = await fetchWithTimeout(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const data = await readJsonSafely(response);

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

async function fetchWithTimeout(url, options, timeoutMs = 10_000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function readJsonSafely(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export default router;
