// =============================================================================
// Document Ingestion Pipeline
// services/embedding/ingester.js
//
// Processes uploaded documents: parse → chunk → embed → store in pgvector.
// =============================================================================

import { supabase, supabaseAdmin } from "../../supabaseClient.js";
import { chunkText } from "./chunker.js";
import { embedBatch } from "./embedder.js";
import { logger } from "../../lib/logger.js";

/**
 * Processes a knowledge base document end-to-end:
 * 1. Update status to 'processing'
 * 2. Read/parse the document content
 * 3. Chunk the text
 * 4. Generate embeddings for all chunks
 * 5. Store embeddings in pgvector
 * 6. Update status to 'ready'
 *
 * @param {Object} params
 * @param {string} params.documentId  - knowledge_base_documents.id
 * @param {string} params.botId       - Bot that owns this document
 * @param {string} params.workspaceId - Workspace for RLS scoping
 * @param {string} params.content     - Raw text content of the document
 * @param {Object} params.metadata    - Optional metadata (source_url, file_name, etc.)
 * @returns {Promise<{chunkCount: number}>}
 */
export async function ingestDocument(params) {
  const { documentId, botId, workspaceId, content, metadata = {} } = params;

  try {
    // 1. Mark as processing
    await updateDocStatus(documentId, "processing");

    if (!content || content.trim().length === 0) {
      await updateDocStatus(documentId, "failed", "Document content is empty.");
      return { chunkCount: 0 };
    }

    // 2. Chunk the text
    const chunks = chunkText(content);

    if (chunks.length === 0) {
      await updateDocStatus(documentId, "failed", "No chunks generated from content.");
      return { chunkCount: 0 };
    }

    logger.info({ documentId, chunkCount: chunks.length }, "[Ingester] Chunks created");

    // 3. Generate embeddings in batches (OpenAI supports up to 2048 inputs)
    const BATCH_SIZE = 50;
    const allEmbeddings = [];

    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batchChunks = chunks.slice(i, i + BATCH_SIZE);
      const batchTexts = batchChunks.map((c) => c.content);
      const batchEmbeddings = await embedBatch(batchTexts);
      allEmbeddings.push(...batchEmbeddings);
    }

    // 4. Store embeddings in pgvector
    const embeddingRows = chunks.map((chunk, i) => ({
      document_id: documentId,
      bot_id: botId,
      workspace_id: workspaceId,
      chunk_index: chunk.chunkIndex,
      content: chunk.content,
      embedding: JSON.stringify(allEmbeddings[i]), // Supabase expects JSON string for vector
      metadata: {
        ...metadata,
        chunk_index: chunk.chunkIndex,
        total_chunks: chunks.length,
      },
    }));

    // Insert in batches to avoid payload limits
    const INSERT_BATCH = 25;
    for (let i = 0; i < embeddingRows.length; i += INSERT_BATCH) {
      const batch = embeddingRows.slice(i, i + INSERT_BATCH);
      const { error } = await supabaseAdmin
        .from("embeddings")
        .insert(batch);

      if (error) {
        logger.error({ documentId, batchStart: i, error: error.message }, "[Ingester] Embedding insert failed");
        throw error;
      }
    }

    // 5. Update document status to ready
    await supabaseAdmin
      .from("knowledge_base_documents")
      .update({
        status: "ready",
        chunk_count: chunks.length,
        updated_at: new Date().toISOString(),
      })
      .eq("id", documentId);

    logger.info({ documentId, chunkCount: chunks.length }, "[Ingester] Document ready");

    return { chunkCount: chunks.length };
  } catch (err) {
    logger.error({ documentId, error: err.message }, "[Ingester] Document ingestion failed");
    await updateDocStatus(documentId, "failed", err.message);
    throw err;
  }
}

/**
 * Helper: update document status and error message.
 */
async function updateDocStatus(documentId, status, errorMessage = null) {
  const update = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (errorMessage) {
    update.error_message = errorMessage;
  }

  await supabaseAdmin
    .from("knowledge_base_documents")
    .update(update)
    .eq("id", documentId);
}
