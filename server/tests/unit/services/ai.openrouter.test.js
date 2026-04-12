// =============================================================================
// Unit Tests — OpenRouter LLM Client
// server/tests/unit/services/ai.openrouter.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import fetch from 'node-fetch';
import { callLLM } from '../../../services/ai/openrouter.js';
import { mockLLMResponse, mockLLMError } from '../../helpers.js';

vi.mock('node-fetch');

describe('callLLM (OpenRouter)', () => {
  const messages = [{ role: 'user', content: 'Hello, world!' }];

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.OPENAI_API_KEY;
    process.env.OPENROUTER_API_KEY = 'test-key';
  });

  it('should return a text reply on successful API call', async () => {
    fetch.mockResolvedValueOnce(mockLLMResponse('Hello! How can I help?'));

    const result = await callLLM(messages);

    expect(result).toBe('Hello! How can I help?');
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('should call the correct endpoint with Authorization header', async () => {
    fetch.mockResolvedValueOnce(mockLLMResponse('Test'));

    await callLLM(messages);

    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(options.headers['Authorization']).toBe('Bearer test-key');
    expect(options.method).toBe('POST');
  });

  it('should call OpenAI endpoint when OPENAI_API_KEY is set', async () => {
    process.env.OPENAI_API_KEY = 'test-openai-key';
    delete process.env.OPENROUTER_API_KEY;
    fetch.mockResolvedValueOnce(mockLLMResponse('Test'));

    await callLLM(messages);

    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(options.headers['Authorization']).toBe('Bearer test-openai-key');
  });

  it('should use provided model and temperature options', async () => {
    fetch.mockResolvedValueOnce(mockLLMResponse('Result'));

    await callLLM(messages, { model: 'anthropic/claude-3-haiku', temperature: 0.9, maxTokens: 512 });

    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.model).toBe('anthropic/claude-3-haiku');
    expect(body.temperature).toBe(0.9);
    expect(body.max_tokens).toBe(512);
  });

  it('should set response_format for jsonMode', async () => {
    fetch.mockResolvedValueOnce(mockLLMResponse('{"key":"value"}'));

    await callLLM(messages, { jsonMode: true });

    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.response_format).toEqual({ type: 'json_object' });
  });

  it('should throw AppError on 429 rate limit response', async () => {
    fetch.mockResolvedValueOnce(mockLLMError(429, 'Rate limited'));

    await expect(callLLM(messages)).rejects.toMatchObject({
      statusCode: 429,
      isOperational: true,
    });
  });

  it('should throw AppError on 500 server error response', async () => {
    fetch.mockResolvedValueOnce(mockLLMError(500, 'Internal server error'));

    await expect(callLLM(messages)).rejects.toMatchObject({
      statusCode: 502,
      isOperational: true,
    });
  });

  it('should throw AppError on network error', async () => {
    fetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    await expect(callLLM(messages)).rejects.toMatchObject({
      statusCode: 502,
      message: 'Could not reach the AI service.',
    });
  });

  it('should throw AppError when API key is not configured', async () => {
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.OPENAI_API_KEY;

    await expect(callLLM(messages)).rejects.toMatchObject({
      statusCode: 500,
      message: 'AI API key not configured. Set OPENAI_API_KEY or OPENROUTER_API_KEY.',
    });
  });

  it('should throw AppError on empty response content', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        choices: [{ message: { content: '' } }],
      }),
    });

    await expect(callLLM(messages)).rejects.toMatchObject({
      statusCode: 502,
      message: 'AI service returned an empty response.',
    });
  });

  it('should throw AppError when response JSON is invalid', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockRejectedValue(new SyntaxError('Invalid JSON')),
    });

    await expect(callLLM(messages)).rejects.toMatchObject({
      statusCode: 502,
    });
  });

  it('should throw AppError when choices array is missing', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ choices: [] }),
    });

    await expect(callLLM(messages)).rejects.toMatchObject({
      statusCode: 502,
    });
  });

  it('should trim whitespace from reply content', async () => {
    fetch.mockResolvedValueOnce(mockLLMResponse('  Trimmed response  '));

    const result = await callLLM(messages);
    expect(result).toBe('Trimmed response');
  });
});
