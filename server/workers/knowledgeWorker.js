// =============================================================================
// BullMQ Worker for Knowledge Base Ingestion
// server/workers/knowledgeWorker.js
// =============================================================================

import { Queue, Worker } from "bullmq";
import { createClient } from "@supabase/supabase-js";
import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config();

// Admin client for workers - bypasses RLS ------
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Redis connection options with TLS support for managed services----
import fs from "fs";
import { supabase } from "../supabaseClient.js";
import { ingestDocument } from "../services/embedding/ingester.js";
import { parseFile, scrapeURL } from "../services/knowledge/parser.js";
import { hashContent, checkDuplicate } from "../services/knowledge/hasher.js";
import { logger } from "../lib/logger.js";

const redisOptions = {
  maxRetriesPerRequest: null,
};

if (process.env.REDIS_URL && process.env.REDIS_URL.startsWith("rediss://")) {
  redisOptions.tls = { rejectUnauthorized: false };
}

const connection = new Redis(process.env.REDIS_URL || "redis://localhost:6379", redisOptions);

connection.on("connect", () => {
    logger.info("[BullMQ] Redis connection established for Worker.");
});

connection.on("error", (err) => {
    logger.error({ error: err.message }, "[BullMQ] Redis connection error (Worker)");
});

const knowledgeWorker = new Worker(
  "knowledge-queue",
  async (job) => {
    const { documentId } = job.data;
    
    // UUID validation
    if (!documentId || !/^[0-9a-f-]{36}$/i.test(documentId)) {
        throw new Error("Invalid or missing documentId UUID.");
    }

    try {
      logger.info({
        jobId: job.id,
        documentId
      }, `[Worker] Started processing document`);
      
      // Update status to processing
      await supabaseAdmin
        .from("knowledge_base_documents")
        .update({ status: "processing", updated_at: new Date().toISOString() })
        .eq("id", documentId);

      // Fetch Bot and Workspace IDs associated with the doc
      const { data: doc, error: docError } = await supabaseAdmin
        .from("knowledge_base_documents")
        .select("id, bot_id, workspace_id, file_name, source_type, source_url")
        .eq("id", documentId)
        .single();
        
      if (docError || !doc) {
          throw new Error("Document not found in database.");
      }

      // Extract content based on source_type
      let content = "";
      if (['pdf', 'docx', 'txt', 'csv'].includes(doc.source_type)) {
        // source_url contains local temp file path
        if (!fs.existsSync(doc.source_url)) {
            throw new Error(`Temporary file not found at ${doc.source_url}`);
        }
        const buffer = fs.readFileSync(doc.source_url);
        content = await parseFile(buffer, doc.file_name, "application/octet-stream"); // mimetype is handled inside parser mostly or we just pass octet-stream
      } else if (doc.source_type === 'url') {
        content = await scrapeURL(doc.source_url);
      } else if (doc.source_type === 'manual_faq') {
        content = doc.source_url; // raw text stored in source_url
      }

      if (!content || content.trim().length < 10) {
        throw new Error("Could not extract meaningful text from source.");
      }

      // Update content_hash since we skipped it in the route
      const contentHash = hashContent(content);
      await supabaseAdmin
        .from("knowledge_base_documents")
        .update({ content_hash: contentHash })
        .eq("id", documentId);

      // Ingest the document
      await ingestDocument({
        documentId: doc.id,
        botId: doc.bot_id,
        workspaceId: doc.workspace_id,
        content,
        metadata: { file_name: doc.file_name, source_type: doc.source_type, source_url: doc.source_url }
      });

      // Status is updated to 'ready' inside ingestDocument()
      
      // Cleanup temp file
      if (['pdf', 'docx', 'txt', 'csv'].includes(doc.source_type) && fs.existsSync(doc.source_url)) {
          fs.unlinkSync(doc.source_url);
      }
    } catch (err) {
      logger.error({
        jobId: job.id,
        documentId,
        error: err.message,
        stack: err.stack
      }, `[Worker] Failed to process document`);
      
      await supabaseAdmin
        .from("knowledge_base_documents")
        .update({ 
          status: "failed", 
          error_message: err.message,
          updated_at: new Date().toISOString() 
        })
        .eq("id", documentId);
        
      throw err;
    }
  },
  { connection }
);

export default knowledgeWorker;
