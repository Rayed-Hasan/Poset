// =============================================================================
// Unit Tests — Embedding Service (embedder.js)
// server/tests/unit/services/embedding.embedder.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { embedText, embedBatch } from '../../../services/embedding/embedder.js';
import { mockEmbeddingResponse } from '../../helpers.js';

const { mockFetch } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
}));

vi.mock('node-fetch', () => ({
  default: mockFetch,
}));

vi.mock('../../../lib/cache.js', () => ({
  getCachedEmbedding: vi.fn().mockResolvedValue(null),
  cacheEmbedding: vi.fn().mockResolvedValue(undefined),
}));

// Import after mocking

describe('embedText', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    process.env.OPENAI_API_KEY = 'test-openai-key';
    delete process.env.OPENROUTER_API_KEY;
  });

  it('should return a 1536-dimension embedding vector', async () => {
    mockFetch.mockResolvedValueOnce(mockEmbeddingResponse(1536, 1));

    const result = await embedText('Hello world');

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(1536);
    expect(typeof result[0]).toBe('number');
  });

  it('should call the OpenAI endpoint when OPENAI_API_KEY is set', async () => {
    mockFetch.mockResolvedValueOnce(mockEmbeddingResponse(1536, 1));

    await embedText('Test text');

    const [url] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/embeddings');
  });

  it('should call OpenRouter endpoint when only OPENROUTER_API_KEY is set', async () => {
    delete process.env.OPENAI_API_KEY;
    process.env.OPENROUTER_API_KEY = 'test-openrouter-key';

    mockFetch.mockResolvedValueOnce(mockEmbeddingResponse(1536, 1));

    await embedText('Test text');

    const [url] = mockFetch.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/embeddings');
  });
});

describe('embedBatch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    process.env.OPENAI_API_KEY = 'test-openai-key';
    delete process.env.OPENROUTER_API_KEY;
  });

  it('should return empty array for empty input', async () => {
    const result = await embedBatch([]);
    expect(result).toEqual([]);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('should return empty array for null input', async () => {
    const result = await embedBatch(null);
    expect(result).toEqual([]);
  });

  it('should handle batch of texts and return arrays', async () => {
    mockFetch.mockResolvedValueOnce(mockEmbeddingResponse(1536, 3));

    const result = await embedBatch(['Text one', 'Text two', 'Text three']);
    expect(result).toHaveLength(3);
    result.forEach((emb) => {
      expect(Array.isArray(emb)).toBe(true);
      expect(emb).toHaveLength(1536);
    });
  });

  it('should filter out empty strings from batch', async () => {
    mockFetch.mockResolvedValueOnce(mockEmbeddingResponse(1536, 2));

    await embedBatch(['Valid text', '', '  ', 'Another valid']);

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.input).toHaveLength(2);
    expect(body.input).toContain('Valid text');
    expect(body.input).toContain('Another valid');
  });

  it('should return empty array when all inputs are whitespace', async () => {
    const result = await embedBatch(['   ', '\n\n', '\t']);
    expect(result).toEqual([]);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('should throw AppError on network error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    await expect(embedBatch(['Test'])).rejects.toMatchObject({
      statusCode: 502,
      message: 'Could not reach embedding service.',
    });
  });

  it('should throw AppError on API error (non-2xx)', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: vi.fn().mockResolvedValue('Unauthorized'),
    });

    await expect(embedBatch(['Test'])).rejects.toMatchObject({
      statusCode: 502,
    });
  });

  it('should throw AppError when API key is missing', async () => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    await expect(embedBatch(['Test'])).rejects.toMatchObject({
      statusCode: 500,
      message: 'No API key configured for embeddings.',
    });
  });

  it('should throw AppError on malformed JSON response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockRejectedValue(new SyntaxError('Invalid JSON')),
    });

    await expect(embedBatch(['Test'])).rejects.toMatchObject({
      statusCode: 502,
    });
  });

  it('should throw AppError when response data array is missing', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ model: 'ada-002' }), // missing data field
    });

    await expect(embedBatch(['Test'])).rejects.toMatchObject({
      statusCode: 502,
      message: 'Embedding service returned unexpected format.',
    });
  });

  it('should sort results by index to maintain input order', async () => {
    const reversedResponse = {
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        data: [
          { embedding: Array(1536).fill(0.2), index: 1 },
          { embedding: Array(1536).fill(0.1), index: 0 },
        ],
      }),
    };
    mockFetch.mockResolvedValueOnce(reversedResponse);

    const result = await embedBatch(['first', 'second']);
    expect(result[0][0]).toBeCloseTo(0.1); // index 0 should come first
    expect(result[1][0]).toBeCloseTo(0.2); // index 1 should come second
  });

  it('should send correct model in request body', async () => {
    mockFetch.mockResolvedValueOnce(mockEmbeddingResponse(1536, 1));
    await embedBatch(['test']);

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.model).toBe('text-embedding-3-small');
  });

  it('should include Authorization header with API key', async () => {
    mockFetch.mockResolvedValueOnce(mockEmbeddingResponse(1536, 1));
    await embedBatch(['test']);

    const [, options] = mockFetch.mock.calls[0];
    expect(options.headers['Authorization']).toBe('Bearer test-openai-key');
  });
});
