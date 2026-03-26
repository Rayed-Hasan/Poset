// =============================================================================
// Text Chunker — Recursive text splitter
// services/embedding/chunker.js
//
// Splits documents into overlapping chunks for embedding.
// Config: 512 tokens (~2048 chars), 64 token overlap (~256 chars)
// =============================================================================

const DEFAULT_CHUNK_SIZE = 2000;    // ~500 tokens (4 chars per token approx)
const DEFAULT_CHUNK_OVERLAP = 250;  // ~64 tokens overlap

/**
 * Splits text into overlapping chunks using recursive paragraph/sentence splitting.
 *
 * @param {string} text          - Full document text
 * @param {Object} options
 * @param {number} options.chunkSize    - Max chars per chunk (default: 2000)
 * @param {number} options.chunkOverlap - Overlap chars between chunks (default: 250)
 * @returns {Array<{content: string, chunkIndex: number}>}
 */
export function chunkText(text, options = {}) {
  const {
    chunkSize = DEFAULT_CHUNK_SIZE,
    chunkOverlap = DEFAULT_CHUNK_OVERLAP,
  } = options;

  if (!text || typeof text !== "string" || text.trim().length === 0) {
    return [];
  }

  const cleanedText = text.replace(/\r\n/g, "\n").trim();

  // If text fits in one chunk, return as-is
  if (cleanedText.length <= chunkSize) {
    return [{ content: cleanedText, chunkIndex: 0 }];
  }

  // Split by separators in order of preference
  const separators = ["\n\n", "\n", ". ", "! ", "? ", "; ", ", ", " "];
  const rawChunks = recursiveSplit(cleanedText, separators, chunkSize);

  // Merge small chunks and apply overlap
  const mergedChunks = mergeChunks(rawChunks, chunkSize, chunkOverlap);

  return mergedChunks.map((content, index) => ({
    content: content.trim(),
    chunkIndex: index,
  })).filter((c) => c.content.length > 0);
}

/**
 * Recursively splits text by trying each separator in order.
 */
function recursiveSplit(text, separators, chunkSize) {
  if (text.length <= chunkSize) {
    return [text];
  }

  // Find the first separator that exists in the text
  let usedSeparator = null;
  for (const sep of separators) {
    if (text.includes(sep)) {
      usedSeparator = sep;
      break;
    }
  }

  // If no separator found, force split by character count
  if (!usedSeparator) {
    const chunks = [];
    for (let i = 0; i < text.length; i += chunkSize) {
      chunks.push(text.slice(i, i + chunkSize));
    }
    return chunks;
  }

  // Split by the chosen separator
  const parts = text.split(usedSeparator);
  const result = [];
  let currentChunk = "";

  for (const part of parts) {
    const candidate = currentChunk
      ? currentChunk + usedSeparator + part
      : part;

    if (candidate.length <= chunkSize) {
      currentChunk = candidate;
    } else {
      if (currentChunk) {
        result.push(currentChunk);
      }
      // If this single part is still too large, recurse with next separator
      if (part.length > chunkSize) {
        const remainingSeps = separators.slice(separators.indexOf(usedSeparator) + 1);
        const subChunks = recursiveSplit(part, remainingSeps, chunkSize);
        result.push(...subChunks);
        currentChunk = "";
      } else {
        currentChunk = part;
      }
    }
  }

  if (currentChunk) {
    result.push(currentChunk);
  }

  return result;
}

/**
 * Merges small chunks together and creates overlap between consecutive chunks.
 */
function mergeChunks(chunks, chunkSize, chunkOverlap) {
  if (chunks.length <= 1) return chunks;

  const result = [];

  for (let i = 0; i < chunks.length; i++) {
    let chunk = chunks[i];

    // Add overlap from previous chunk (tail of previous)
    if (i > 0 && chunkOverlap > 0) {
      const prevChunk = chunks[i - 1];
      const overlapText = prevChunk.slice(-chunkOverlap);
      chunk = overlapText + chunk;
    }

    // Trim to max size if overlap made it too long
    if (chunk.length > chunkSize + chunkOverlap) {
      chunk = chunk.slice(0, chunkSize + chunkOverlap);
    }

    result.push(chunk);
  }

  return result;
}
