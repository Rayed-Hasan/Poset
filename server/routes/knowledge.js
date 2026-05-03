// =============================================================================
// Knowledge Base Routes — Document upload + embedding pipeline
// routes/knowledge.js
//
// Phase 8 Enhanced:
//  - POST /upload    → multipart file upload (PDF, DOCX, TXT)
//  - POST /text      → raw text content upload
//  - POST /url       → URL scraping & ingestion
//  - POST /faq       → Q&A pair ingestion
//  - GET  /:botId    → list documents for a bot
//  - GET  /:id/status → document status tracking
//  - DELETE /:id     → delete document + embeddings + storage
// =============================================================================

import { Router } from "express";
import multer from "multer";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace } from "../middleware/auth.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import { requireWorkspaceFeatureFlag } from "../middleware/workspaceFeatures.js";
import { UUIDParamSchema, BotIdParamSchema } from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { scrapeURL } from "../services/knowledge/parser.js";
import { hashContent, checkDuplicate } from "../services/knowledge/hasher.js";
import { z } from "zod";
import { PLAN_LIMITS } from "./billing.js";
import { normalizePlan } from "../middleware/planGuard.js";
import { sanitizeKnowledgeText, sanitizePlainText } from "../lib/sanitizer.js";
import { logAuditEvent } from "../services/automation/auditService.js";

const router = Router();
const requireSelfServeKnowledge = requireWorkspaceFeatureFlag("self_serve_enabled", {
  message:
    "Self-serve onboarding is disabled for this workspace. Contact Velora Concierge to manage knowledge assets.",
  code: "SELF_SERVE_DISABLED",
});

// =============================================================================
// Multer config — in-memory storage, 10MB limit
// =============================================================================
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "text/csv",
      "text/markdown",
    ];
    const ext = (file.originalname || "").split(".").pop().toLowerCase();
    const validExt = ["pdf", "docx", "txt", "csv", "md"];

    if (allowed.includes(file.mimetype) || validExt.includes(ext)) {
      cb(null, true);
    } else {
      cb(new AppError("Unsupported file type. Allowed: PDF, DOCX, TXT, CSV, MD.", 400, "INVALID_FILE_TYPE"));
    }
  },
});

// =============================================================================
// Schemas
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

const UploadURLSchema = z.object({
  bot_id: z.string().uuid(),
  url: z.string().url("Must be a valid URL."),
  title: z.string().max(500).trim().optional(),
});

// =============================================================================
// Shared helpers
// =============================================================================

async function verifyBotOwnership(botId, workspaceId) {
  const { data: bot } = await supabaseAdmin
    .from("bots")
    .select("id")
    .eq("id", botId)
    .eq("workspace_id", workspaceId)
    .single();

  if (!bot) {
    throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
  }
  return bot;
}

async function checkDocumentLimit(workspaceId) {
  const { count, error: countError } = await supabaseAdmin
    .from("knowledge_base_documents")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId);

  if (countError) {
    throw new AppError("Failed to check knowledge document usage.", 500);
  }

  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from("workspaces")
    .select("plan")
    .eq("id", workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new AppError("Workspace not found.", 404, "WORKSPACE_NOT_FOUND");
  }

  const normalizedPlan = normalizePlan(workspace.plan);
  const rawLimit = PLAN_LIMITS[normalizedPlan]?.kb_documents;
  const limit = rawLimit == null ? Infinity : rawLimit;

  if (Number.isFinite(limit) && (count ?? 0) >= limit) {
    throw new AppError(
      `Your ${normalizedPlan} plan allows up to ${limit} knowledge documents. Please upgrade to add more.`,
      403,
      "PLAN_LIMIT_REACHED"
    );
  }
}

// =============================================================================
// POST /api/knowledge/upload — File upload (multipart/form-data)
// =============================================================================
import fs from "fs";
import os from "os";
import path from "path";
import { knowledgeQueue } from "../workers/queue.js";

router.post(
  "/upload",
  verifyJWT,
  requireWorkspace,
  requireSelfServeKnowledge,
  upload.single("file"),
  async (req, res, next) => {
    try {
      const botId = req.body.bot_id;
      if (!botId || !/^[0-9a-f-]{36}$/i.test(botId)) {
        throw new AppError("bot_id is required and must be a valid UUID.", 400);
      }

      if (!req.file) {
        throw new AppError("No file uploaded.", 400, "NO_FILE");
      }

      await verifyBotOwnership(botId, req.workspaceId);
        await checkDocumentLimit(req.workspaceId);

      // Save file to local tmp buffer
      const tmpPath = path.join(os.tmpdir(), `${Date.now()}_${req.file.originalname}`);
      fs.writeFileSync(tmpPath, req.file.buffer);

      // Determine source type from extension
      const ext = (req.file.originalname || "").split(".").pop().toLowerCase();
      const sourceTypeMap = { pdf: "pdf", docx: "docx", txt: "txt", csv: "csv", md: "txt" };
      const sourceType = sourceTypeMap[ext] || "txt";

      // Create pending document record
      const { data: doc, error: docError } = await supabaseAdmin
        .from("knowledge_base_documents")
        .insert({
          bot_id: botId,
          workspace_id: req.workspaceId,
          source_type: sourceType,
          source_url: tmpPath, // Using source_url / source_value interchangeably as per DB schema
          file_name: sanitizePlainText(req.file.originalname, { maxLength: 255 }),
          status: "pending",
        })
        .select()
        .single();

      if (docError) {
        throw new AppError("Failed to create document record.", 500);
      }

      // Add to BullMQ
      await knowledgeQueue.add("ingest_document", { documentId: doc.id });

      return res.status(202).json({
        status: "queued",
        documentId: doc.id
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/knowledge/text — Upload raw text content
// =============================================================================
router.post(
  "/text",
  verifyJWT,
  requireWorkspace,
  requireSelfServeKnowledge,
  validateBody(UploadTextSchema),
  async (req, res, next) => {
    try {
      const { bot_id, title, content, source_type, source_url } = req.body;
      const safeTitle = sanitizePlainText(title, { maxLength: 500 });
      const safeContent = sanitizeKnowledgeText(content);

      await verifyBotOwnership(bot_id, req.workspaceId);
        await checkDocumentLimit(req.workspaceId);

      if (!safeTitle || !safeContent) {
        throw new AppError("Knowledge title/content cannot be empty after sanitization.", 400, "INVALID_KNOWLEDGE_CONTENT");
      }

      // Check for duplicate
      const contentHash = hashContent(safeContent);
      const { exists, documentId } = await checkDuplicate(
        supabaseAdmin,
        req.workspaceId,
        contentHash
      );
      if (exists) {
        throw new AppError(
          `This content has already been indexed (document: ${documentId}).`,
          409,
          "DUPLICATE_CONTENT"
        );
      }

      // Create document record
      const { data: doc, error: docError } = await supabaseAdmin
        .from("knowledge_base_documents")
        .insert({
          bot_id,
          workspace_id: req.workspaceId,
          source_type,
          source_url: source_url || safeContent, // Use source_url to store the text content for the worker
          file_name: safeTitle,
          status: "pending",
        })
        .select()
        .single();

      if (docError) {
        throw new AppError("Failed to create document record.", 500);
      }

      await knowledgeQueue.add("ingest_document", { documentId: doc.id });

      return res.status(202).json({
        status: "queued",
        documentId: doc.id
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// POST /api/knowledge/url — Scrape and ingest URL content
// =============================================================================
router.post(
  "/url",
  verifyJWT,
  requireWorkspace,
  requireSelfServeKnowledge,
  validateBody(UploadURLSchema),
  async (req, res, next) => {
    try {
      const { bot_id, url, title } = req.body;
      const safeTitle = title ? sanitizePlainText(title, { maxLength: 500 }) : null;

      await verifyBotOwnership(bot_id, req.workspaceId);
        await checkDocumentLimit(req.workspaceId);

      // Scrape the URL
      let content;
      try {
        content = await scrapeURL(url);
      } catch (scrapeErr) {
        throw new AppError(
          `Failed to scrape URL: ${scrapeErr.message}`,
          400,
          "SCRAPE_FAILED"
        );
      }

      const safeContent = sanitizeKnowledgeText(content);
      if (!safeContent) {
        throw new AppError("URL content is empty after sanitization.", 400, "INVALID_SCRAPED_CONTENT");
      }

      // Check for duplicate
      const contentHash = hashContent(safeContent);
      const { exists, documentId } = await checkDuplicate(
        supabaseAdmin,
        req.workspaceId,
        contentHash
      );
      if (exists) {
        throw new AppError(
          `This URL's content has already been indexed (document: ${documentId}).`,
          409,
          "DUPLICATE_CONTENT"
        );
      }

      const docTitle = safeTitle || new URL(url).hostname;

      const { data: doc, error: docError } = await supabaseAdmin
        .from("knowledge_base_documents")
        .insert({
          bot_id,
          workspace_id: req.workspaceId,
          source_type: "url",
          source_url: url,
          file_name: docTitle,
          status: "pending",
        })
        .select()
        .single();

      if (docError) {
        throw new AppError("Failed to create document record.", 500);
      }

      await knowledgeQueue.add("ingest_document", { documentId: doc.id });

      return res.status(202).json({
        status: "queued",
        documentId: doc.id
      });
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
  requireSelfServeKnowledge,
  validateBody(UploadFAQSchema),
  async (req, res, next) => {
    try {
      const { bot_id, question, answer } = req.body;
      const safeQuestion = sanitizePlainText(question, { maxLength: 500 });
      const safeAnswer = sanitizePlainText(answer, { maxLength: 2000 });

      await verifyBotOwnership(bot_id, req.workspaceId);

      if (!safeQuestion || !safeAnswer) {
        throw new AppError("FAQ question/answer cannot be empty after sanitization.", 400, "INVALID_FAQ_CONTENT");
      }

      const faqContent = `Question: ${safeQuestion}\nAnswer: ${safeAnswer}`;

      const contentHash = hashContent(faqContent);
      const { exists } = await checkDuplicate(supabaseAdmin, req.workspaceId, contentHash);
      if (exists) {
        throw new AppError("This FAQ entry already exists.", 409, "DUPLICATE_CONTENT");
      }

      const { data: doc, error: docError } = await supabaseAdmin
        .from("knowledge_base_documents")
        .insert({
          bot_id,
          workspace_id: req.workspaceId,
          source_type: "manual_faq",
          source_url: faqContent, // Storing raw text here
          file_name: safeQuestion.slice(0, 100),
          status: "pending",
        })
        .select()
        .single();

      if (docError) {
        throw new AppError("Failed to create FAQ entry.", 500);
      }

      await knowledgeQueue.add("ingest_document", { documentId: doc.id });

      return res.status(202).json({
        status: "queued",
        documentId: doc.id
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/knowledge/:botId — List knowledge documents for a bot (with pagination)
// =============================================================================
const KnowledgeListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.get(
  "/:botId",
  verifyJWT,
  requireWorkspace,
  validateParams(BotIdParamSchema),
  validateQuery(KnowledgeListQuery),
  async (req, res, next) => {
    try {
      const { page, limit } = req.query;
      const offset = (page - 1) * limit;

      const { data: bot } = await supabaseAdmin
        .from("bots")
        .select("id")
        .eq("id", req.params.botId)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (!bot) {
        throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
      }

      const { data, error, count } = await supabaseAdmin
        .from("knowledge_base_documents")
        .select("id, source_type, source_url, file_name, status, chunk_count, error_message, created_at", { count: "exact" })
        .eq("bot_id", req.params.botId)
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        throw new AppError("Failed to retrieve documents.", 500);
      }

      return res.status(200).json({
        data: data ?? [],
        total: count ?? 0,
        page,
        limit,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/knowledge/status/:id — Document status tracking
// =============================================================================
router.get(
  "/status/:id",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const docId = req.params.id;
      if (!/^[0-9a-f-]{36}$/i.test(docId)) {
        throw new AppError("Invalid document ID.", 400);
      }

      const { data: doc, error } = await supabaseAdmin
        .from("knowledge_base_documents")
        .select("id, status, chunk_count, error_message, file_name, source_type, created_at, updated_at")
        .eq("id", docId)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (error || !doc) {
        throw new AppError("Document not found.", 404, "NOT_FOUND");
      }

      return res.status(200).json({ data: doc });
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
  requireSelfServeKnowledge,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { data: doc } = await supabaseAdmin
        .from("knowledge_base_documents")
        .select("id, bot_id, file_name, source_type")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (!doc) {
        throw new AppError("Document not found.", 404, "NOT_FOUND");
      }

      // Delete document — embeddings cascade via FK
      const { error } = await supabaseAdmin
        .from("knowledge_base_documents")
        .delete()
        .eq("id", req.params.id);

      if (error) {
        throw new AppError("Failed to delete document.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "knowledge.deleted",
        resourceType: "knowledge",
        resourceId: doc.id,
        metadata: {
          bot_id: doc.bot_id,
          file_name: doc.file_name,
          source_type: doc.source_type,
        },
        ipAddress: req.ip,
      });

      return res.status(200).json({ message: "Document and embeddings deleted." });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
