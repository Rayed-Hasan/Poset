// =============================================================================
// Unit Tests — Intent Classifier
// server/tests/unit/services/ai.intent.test.js
// =============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { classifyIntent, VALID_INTENTS } from '../../../services/ai/intent.js';

vi.mock('../../../services/ai/openrouter.js', () => ({
  callLLM: vi.fn(),
}));

import { callLLM } from '../../../services/ai/openrouter.js';

describe('classifyIntent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should classify a greeting message correctly', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({ intent: 'greeting', confidence: 0.95, signals: [] })
    );

    const result = await classifyIntent('Hello there!');
    expect(result.intent).toBe('greeting');
    expect(result.confidence).toBe(0.95);
    expect(result.signals).toEqual([]);
  });

  it('should classify a price check message correctly', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({ intent: 'price_check', confidence: 0.88, signals: ['asked about pricing'] })
    );

    const result = await classifyIntent('How much does the Pro plan cost?');
    expect(result.intent).toBe('price_check');
    expect(result.signals).toContain('asked about pricing');
  });

  it('should classify a ready_to_buy intent', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({ intent: 'ready_to_buy', confidence: 0.97, signals: ['purchase intent', 'urgency'] })
    );

    const result = await classifyIntent('I want to buy now, how do I sign up?');
    expect(result.intent).toBe('ready_to_buy');
    expect(result.confidence).toBeGreaterThan(0.9);
  });

  it('should clamp confidence to [0, 1] range', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({ intent: 'greeting', confidence: 1.5, signals: [] })
    );

    const result = await classifyIntent('Hi');
    expect(result.confidence).toBe(1);
  });

  it('should clamp negative confidence to 0', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({ intent: 'greeting', confidence: -0.5, signals: [] })
    );

    const result = await classifyIntent('Hi');
    expect(result.confidence).toBe(0);
  });

  it('should default to off_topic for unknown intent', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({ intent: 'unknown_banana_intent', confidence: 0.7, signals: [] })
    );

    const result = await classifyIntent('Some weird message');
    expect(result.intent).toBe('off_topic');
  });

  it('should fallback gracefully when LLM throws', async () => {
    callLLM.mockRejectedValueOnce(new Error('LLM down'));

    const result = await classifyIntent('Test message');
    expect(result.intent).toBe('support');
    expect(result.confidence).toBe(0.3);
    expect(result.signals).toEqual([]);
  });

  it('should fallback when LLM returns invalid JSON', async () => {
    callLLM.mockResolvedValueOnce('This is not valid JSON {{{}}}');

    const result = await classifyIntent('Test message');
    expect(result.intent).toBe('support');
  });

  it('should limit signals array to 5 items', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({
        intent: 'product_inquiry',
        confidence: 0.8,
        signals: ['s1', 's2', 's3', 's4', 's5', 's6', 's7'],
      })
    );

    const result = await classifyIntent('Tell me about features');
    expect(result.signals.length).toBeLessThanOrEqual(5);
  });

  it('should filter non-string signals', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({
        intent: 'support',
        confidence: 0.75,
        signals: ['valid signal', 123, null, 'another valid', true],
      })
    );

    const result = await classifyIntent('I need help');
    expect(result.signals.every((s) => typeof s === 'string')).toBe(true);
  });

  it('should handle non-array signals gracefully', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({ intent: 'greeting', confidence: 0.9, signals: 'not an array' })
    );

    const result = await classifyIntent('Hello');
    expect(Array.isArray(result.signals)).toBe(true);
    expect(result.signals).toEqual([]);
  });

  it('should use jsonMode when calling LLM', async () => {
    callLLM.mockResolvedValueOnce(
      JSON.stringify({ intent: 'off_topic', confidence: 0.5, signals: [] })
    );

    await classifyIntent('Test');

    const [, options] = callLLM.mock.calls[0];
    expect(options.jsonMode).toBe(true);
    expect(options.temperature).toBe(0.1);
  });

  it('should have correct set of valid intents', () => {
    expect(VALID_INTENTS).toContain('greeting');
    expect(VALID_INTENTS).toContain('product_inquiry');
    expect(VALID_INTENTS).toContain('price_check');
    expect(VALID_INTENTS).toContain('objection');
    expect(VALID_INTENTS).toContain('ready_to_buy');
    expect(VALID_INTENTS).toContain('support');
    expect(VALID_INTENTS).toContain('off_topic');
  });
});
