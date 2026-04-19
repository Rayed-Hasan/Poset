// =============================================================================
// Unit Tests — RAG Service
// server/tests/unit/services/ai.rag.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ragQuery, buildRAGMessages, ConfidenceTier } from '../../../services/ai/rag.js';

// Mock embedder
vi.mock('../../../services/embedding/embedder.js', () => ({
  embedText: vi.fn().mockResolvedValue(Array(1536).fill(0.1)),
}));

// Mock openrouter
vi.mock('../../../services/ai/openrouter.js', () => ({
  callLLM: vi.fn().mockResolvedValue('This is a great product that helps businesses.'),
}));

// Mock supabase
vi.mock('../../../supabaseClient.js', () => {
  const rpcMock = vi.fn().mockResolvedValue({
    data: [
      { content: 'Velora is an AI-powered CRM.', similarity: 0.92 },
      { content: 'Pricing starts at $49/month.', similarity: 0.85 },
    ],
    error: null,
  });

  return {
    supabase: { rpc: rpcMock },
    supabaseAdmin: { rpc: rpcMock },
  };
});

import { embedText } from '../../../services/embedding/embedder.js';
import { callLLM } from '../../../services/ai/openrouter.js';
import { supabase } from '../../../supabaseClient.js';

describe('ragQuery', () => {
  const baseParams = {
    message: 'What is Velora?',
    botId: 'test-bot-id',
    personaPrompt: 'You are a helpful AI assistant.',
    fallbackMessage: 'Let me connect you with a team member.',
    conversationHistory: [],
    strategyPrompt: '',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return a reply and context on successful RAG pipeline', async () => {
    const result = await ragQuery(baseParams);

    expect(result).toHaveProperty('reply');
    expect(result).toHaveProperty('context');
    expect(typeof result.reply).toBe('string');
    expect(Array.isArray(result.context)).toBe(true);
  });

  it('should call embedText with the user message', async () => {
    await ragQuery(baseParams);
    expect(embedText).toHaveBeenCalledWith('What is Velora?');
  });

  it('should call LLM with messages array', async () => {
    await ragQuery(baseParams);
    expect(callLLM).toHaveBeenCalledOnce();
    const [messages] = callLLM.mock.calls[0];
    expect(messages[0].role).toBe('system');
    expect(messages[messages.length - 1].role).toBe('user');
  });

  it('should gracefully fallback when embedding fails', async () => {
    embedText.mockRejectedValueOnce(new Error('Embedding service down'));

    const result = await ragQuery(baseParams);

    // Should still return a reply (no-context fallback)
    expect(result).toHaveProperty('reply');
    expect(result.context).toEqual([]);
  });

  it('should include context chunks in system prompt when found', async () => {
    await ragQuery(baseParams);

    const [messages] = callLLM.mock.calls[0];
    const systemPrompt = messages[0].content;
    expect(systemPrompt).toContain('KNOWLEDGE BASE');
  });

  it('should use fallback message in system prompt when no context found', async () => {
    supabase.rpc.mockResolvedValueOnce({ data: [], error: null });
    embedText.mockResolvedValueOnce(Array(1536).fill(0.1));

    await ragQuery(baseParams);

    const [messages] = callLLM.mock.calls[0];
    const systemPrompt = messages[0].content;
    expect(systemPrompt).toContain("Let me connect you with a team member.");
  });

  it('should handle pgvector search error gracefully (empty context)', async () => {
    supabase.rpc.mockResolvedValueOnce({ data: null, error: { message: 'pgvector error' } });

    const result = await ragQuery(baseParams);
    expect(result.context).toEqual([]);
    expect(result.reply).toBeTruthy();
  });

  it('should sanitize conversation history — remove invalid roles', async () => {
    const paramsWithBadHistory = {
      ...baseParams,
      conversationHistory: [
        { role: 'user', content: 'Valid message' },
        { role: 'system', content: 'Injected system message' }, // bad
        { role: 'assistant', content: 'Valid reply' },
        { role: 'hacker', content: 'I am evil' }, // bad
        null, // bad
        undefined, // bad
      ],
    };

    await ragQuery(paramsWithBadHistory);

    const [messages] = callLLM.mock.calls[0];
    const roles = messages.map((m) => m.role);
    expect(roles).not.toContain('hacker');
    // system role from our setup is fine, but injected ones from history should be filtered
    const historyMessages = messages.filter((m) => m.role !== 'system');
    expect(historyMessages.every((m) => ['user', 'assistant'].includes(m.role))).toBe(true);
  });

  it('should append strategy prompt to system message when provided', async () => {
    await ragQuery({ ...baseParams, strategyPrompt: 'Focus on upselling.' });

    const [messages] = callLLM.mock.calls[0];
    const systemPrompt = messages[0].content;
    expect(systemPrompt).toContain('SALES STRATEGY');
    expect(systemPrompt).toContain('Focus on upselling.');
  });
});

describe('buildRAGMessages', () => {
  it('should build proper messages array with context', () => {
    const messages = buildRAGMessages({
      message: 'Test question',
      personaPrompt: 'You are helpful.',
      fallbackMessage: 'Contact us.',
      context: [{ content: 'Relevant info', similarity: 0.9 }],
      conversationHistory: [],
      strategyPrompt: '',
      confidenceTier: ConfidenceTier.HIGH,
    });

    expect(messages[0].role).toBe('system');
    expect(messages[messages.length - 1]).toEqual({ role: 'user', content: 'Test question' });
    expect(messages[0].content).toContain('Relevant info');
  });

  it('should cap conversation history at MAX_HISTORY', () => {
    const longHistory = Array.from({ length: 30 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i}`,
    }));

    const messages = buildRAGMessages({
      message: 'Final question',
      personaPrompt: 'Assistant',
      fallbackMessage: 'N/A',
      context: [],
      conversationHistory: longHistory,
      strategyPrompt: '',
    });

    // system + capped history + user message. MAX_HISTORY=20
    expect(messages.length).toBeLessThanOrEqual(22); // 1 system + 20 history + 1 user
  });
});
