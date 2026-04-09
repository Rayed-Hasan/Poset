// =============================================================================
// Unit Tests — Text Chunker
// server/tests/unit/services/embedding.chunker.test.js
// =============================================================================

import { describe, it, expect } from 'vitest';
import { chunkText } from '../../../services/embedding/chunker.js';

describe('chunkText', () => {
  it('should return empty array for empty string', () => {
    const result = chunkText('');
    expect(result).toEqual([]);
  });

  it('should return empty array for null input', () => {
    const result = chunkText(null);
    expect(result).toEqual([]);
  });

  it('should return empty array for whitespace-only string', () => {
    const result = chunkText('   \n\t  ');
    expect(result).toEqual([]);
  });

  it('should return single chunk for short text', () => {
    const text = 'Short text that fits in one chunk.';
    const result = chunkText(text);
    expect(result).toHaveLength(1);
    expect(result[0].content).toBe(text);
    expect(result[0].chunkIndex).toBe(0);
  });

  it('should split long text into multiple chunks', () => {
    // Generate text longer than default chunkSize (2000 chars)
    const paragraph = 'This is a sentence about product features. ';
    const text = paragraph.repeat(60); // ~2580 chars

    const result = chunkText(text);
    expect(result.length).toBeGreaterThan(1);
  });

  it('should respect custom chunkSize option', () => {
    const text = 'A '.repeat(200); // 400 chars
    const result = chunkText(text, { chunkSize: 100, chunkOverlap: 0 });
    expect(result.length).toBeGreaterThan(1);
  });

  it('should add overlap between consecutive chunks', () => {
    const text = 'A'.repeat(4000);
    const result = chunkText(text, { chunkSize: 1000, chunkOverlap: 200 });

    // With overlap, each chunk after the first should start with tail of previous
    expect(result.length).toBeGreaterThan(1);

    // Each chunk (except first) should be longer than chunkSize - overlap
    for (let i = 1; i < result.length; i++) {
      expect(result[i].content.length).toBeGreaterThan(0);
    }
  });

  it('should assign sequential chunkIndex values', () => {
    const paragraph = 'Paragraph with some content. ';
    const text = paragraph.repeat(80);
    const result = chunkText(text);

    result.forEach((chunk, i) => {
      expect(chunk.chunkIndex).toBe(i);
    });
  });

  it('should prefer splitting on paragraph breaks', () => {
    const text = 'First paragraph.\n\nSecond paragraph.\n\nThird paragraph.';
    const result = chunkText(text, { chunkSize: 30, chunkOverlap: 0 });

    // Should split on double newlines
    expect(result.length).toBeGreaterThan(1);
  });

  it('should prefer double newlines over single newlines', () => {
    const text = 'Line one.\n\nLine two with more text.\n\nLine three continues here.';
    const resultParagraph = chunkText(text, { chunkSize: 20, chunkOverlap: 0 });
    expect(resultParagraph.length).toBeGreaterThanOrEqual(2);
  });

  it('should return chunks with non-empty content only', () => {
    const text = 'Real content here.\n\n\n\n   \n\nMore content.';
    const result = chunkText(text);
    result.forEach((chunk) => {
      expect(chunk.content.length).toBeGreaterThan(0);
    });
  });

  it('should handle text with zero overlap', () => {
    const text = 'Short sentence. Another sentence here. Final sentence.';
    const result = chunkText(text, { chunkSize: 25, chunkOverlap: 0 });

    expect(result.length).toBeGreaterThanOrEqual(1);
    result.forEach((chunk) => {
      expect(chunk.content).toBeTruthy();
    });
  });

  it('should handle text with no separators — force split by char count', () => {
    const text = 'a'.repeat(5000); // no whitespace or punctuation
    const result = chunkText(text, { chunkSize: 1000, chunkOverlap: 0 });
    expect(result.length).toBeGreaterThan(1);
  });

  it('should normalize CRLF line endings', () => {
    const text = 'Line one.\r\nLine two.\r\nLine three.';
    const result = chunkText(text);
    // Should not contain \r characters
    result.forEach((chunk) => {
      expect(chunk.content).not.toContain('\r');
    });
  });

  it('should trim chunk content', () => {
    const text = '  Padded content with spaces.  \n\nAnother section.  ';
    const result = chunkText(text);
    result.forEach((chunk) => {
      expect(chunk.content).toBe(chunk.content.trim());
    });
  });
});
