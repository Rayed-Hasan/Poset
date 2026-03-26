// =============================================================================
// Knowledge Base Routes — Document upload + embedding pipeline
// routes/knowledge.js
// =============================================================================

import { Router } from "express";
import { supabase } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace } from "../middleware/auth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import { UUIDParamSchema, BotIdParamSchema } from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { ingestDocument } from "../services/embedding/ingester.js";
import { z } from "zod";

const router = Router();

// =============================================================================
// Schemas specific to knowledge routes
// =============================================================================

const UploadTextSchema = z.object({
  bot_id: z.string().uuid(),
  title: z.string().min(1).max(500).trim(),
  content: z.string().min(10, "Content must be at least 10 characters.").max(100000).trim(),
  source_type: z.enum(["txt", "manual_faq", "url"]).default("txt"),
  source_url: z.string().url().optional(),
});

const UploadFAQSchema = z.object({
  bot_id: z.string().uuid(),
  question: z.string().min(1).max(500).trim(),
  answer: z.string().min(1).max(2000).trim(),
});

// =============================================================================
// POST /api/knowledge/upload — Upload text document → chunk → embed
// =============================================================================
router.post(
  "/upload",
  verifyJWT,
  requireWorkspace,
  validateBody(UploadTextSchema),
  async (req, res, next) => {
    try {
      const { bot_id, title, content, source_type, source_url } = req.body;

      // Verify bot belongs to this workspace
      const { data: bot } = await supabase
        .from("bots")
        .select("id")
        .eq("id", bot_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (!bot) {
        throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
      }

      // Check document limit per plan
      const { count } = await supabase
        .from("knowledge_base_documents")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", req.workspaceId);

      const { data: workspace } = await supabase
        .from("workspaces")
        .select("plan")
        .eq("id", req.workspaceId)
        .single();

      const limits = { starter: 50, growth: 200, pro: Infinity };
      const limit = limits[workspace?.plan] ?? 50;

      if (count >= limit) {
        throw new AppError(
          `Your ${workspace.plan} plan allows ${limit} documents. Please upgrade.`,
          403,
          "PLAN_LIMIT_REACHED"
        );
      }

      // Create document record
      const { data: doc, error: docError } = await supabase
        .from("knowledge_base_documents")
        .insert({
          bot_id,
          workspace_id: req.workspaceId,
          source_type,
          source_url: source_url || null,
          file_name: title,
          status: "pending",
        })
        .select()
        .single();

      if (docError) {
        throw new AppError("Failed to create document record.", 500);
      }

      // Process document (chunk + embed) — runs inline for now
      // In production Phase 2+, this would be queued via BullMQ
      try {
        const result = await ingestDocument({
          documentId: doc.id,
          botId: bot_id,
          workspaceId: req.workspaceId,
          content,
          metadata: { file_name: title, source_url, source_type },
        });

        return res.status(201).json({
          data: {
            id: doc.id,
            status: "ready",
            chunk_count: result.chunkCount,
          },
          message: `Document processed: ${result.chunkCount} chunks embedded.`,
        });
      } catch (ingestError) {
        // Document stays in 'failed' state (ingester updates it)
        return res.status(202).json({
          data: { id: doc.id, status: "failed" },
          error: "Document processing failed. Check document status for details.",
        });
      }
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/knowledge/faq — Quick FAQ entry → single chunk → embed
// =============================================================================
router.post(
  "/faq",
  verifyJWT,
  requireWorkspace,
  validateBody(UploadFAQSchema),
  async (req, res, next) => {
    try {
      const { bot_id, question, answer } = req.body;

      // Verify bot
      const { data: bot } = await supabase
        .from("bots")
        .select("id")
        .eq("id", bot_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (!bot) {
        throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
      }

      // Create document record as manual_faq
      const { data: doc, error: docError } = await supabase
        .from("knowledge_base_documents")
        .insert({
          bot_id,
          workspace_id: req.workspaceId,
          source_type: "manual_faq",
          file_name: question.slice(0, 100),
          status: "pending",
        })
        .select()
        .single();

      if (docError) {
        throw new AppError("Failed to create FAQ entry.", 500);
      }

      // FAQ content: combine Q&A into a single chunk for embedding
      const faqContent = `Question: ${question}\nAnswer: ${answer}`;

      const result = await ingestDocument({
        documentId: doc.id,
        botId: bot_id,
        workspaceId: req.workspaceId,
        content: faqContent,
        metadata: { type: "faq", question },
      });

      return res.status(201).json({
        data: { id: doc.id, status: "ready", chunk_count: result.chunkCount },
        message: "FAQ entry added and embedded.",
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/knowledge/:botId — List knowledge documents for a bot
// =============================================================================
router.get(
  "/:botId",
  verifyJWT,
  requireWorkspace,
  validateParams(BotIdParamSchema),
  async (req, res, next) => {
    try {
      const { data: bot } = await supabase
        .from("bots")
        .select("id")
        .eq("id", req.params.botId)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (!bot) {
        throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
      }

      const { data, error } = await supabase
        .from("knowledge_base_documents")
        .select("id, source_type, file_name, status, chunk_count, error_message, created_at")
        .eq("bot_id", req.params.botId)
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        throw new AppError("Failed to retrieve documents.", 500);
      }

      return res.status(200).json({ data: data ?? [] });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// DELETE /api/knowledge/:id — Delete document + its embeddings (cascade)
// =============================================================================
router.delete(
  "/:id",
  verifyJWT,
  requireWorkspace,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { data: doc } = await supabase
        .from("knowledge_base_documents")
        .select("id")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (!doc) {
        throw new AppError("Document not found.", 404, "NOT_FOUND");
      }

      // Delete document — embeddings cascade via FK
      const { error } = await supabase
        .from("knowledge_base_documents")
        .delete()
        .eq("id", req.params.id);

      if (error) {
        throw new AppError("Failed to delete document.", 500);
      }

      return res.status(200).json({ message: "Document and embeddings deleted." });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
