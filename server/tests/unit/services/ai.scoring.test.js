// =============================================================================
// Unit Tests — Lead Scoring Engine
// server/tests/unit/services/ai.scoring.test.js
// =============================================================================

import { describe, it, expect } from 'vitest';
import {
  calculateScore,
  shouldHandoff,
  detectContactInfo,
  SCORING_RUBRIC,
  HANDOFF_THRESHOLD,
  MAX_SCORE,
} from '../../../services/ai/scoring.js';

describe('calculateScore', () => {
  it('should start with currentScore when no signals present', () => {
    const result = calculateScore({
      currentScore: 30,
      intent: 'greeting',
      signals: [],
      messageCount: 1,
    });
    expect(result.score).toBe(30);
    expect(result.pointsAdded).toBe(0);
  });

  it('should add points for 3+ messages sent', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'greeting',
      signals: [],
      messageCount: 3,
    });
    expect(result.pointsAdded).toBeGreaterThanOrEqual(SCORING_RUBRIC.sent_3_messages);
    expect(result.reasons).toContain('3+ messages sent');
  });

  it('should not add message points for fewer than 3 messages', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'greeting',
      signals: [],
      messageCount: 2,
    });
    expect(result.reasons).not.toContain('3+ messages sent');
  });

  it('should add points for price_check intent', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'price_check',
      signals: [],
    });
    expect(result.pointsAdded).toBe(SCORING_RUBRIC.asked_about_pricing);
    expect(result.reasons).toContain('asked about pricing');
  });

  it('should add points for ready_to_buy intent', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'ready_to_buy',
      signals: [],
    });
    expect(result.pointsAdded).toBe(SCORING_RUBRIC.ready_to_buy);
    expect(result.reasons).toContain('ready to buy');
  });

  it('should add points for objection intent', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'objection',
      signals: [],
    });
    expect(result.pointsAdded).toBe(SCORING_RUBRIC.objection_but_engaged);
  });

  it('should add points for demo/trial signals', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'product_inquiry',
      signals: ['asked for a demo'],
    });
    expect(result.pointsAdded).toBe(SCORING_RUBRIC.asked_for_demo);
  });

  it('should add points for providing email', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'greeting',
      signals: [],
      hasEmail: true,
    });
    expect(result.pointsAdded).toBe(SCORING_RUBRIC.provided_email);
    expect(result.reasons).toContain('provided email');
  });

  it('should add points for providing phone', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'greeting',
      signals: [],
      hasPhone: true,
    });
    expect(result.pointsAdded).toBe(SCORING_RUBRIC.provided_phone);
  });

  it('should add points for providing name', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'greeting',
      signals: [],
      hasName: true,
    });
    expect(result.pointsAdded).toBe(SCORING_RUBRIC.provided_name);
  });

  it('should cap score at MAX_SCORE (100)', () => {
    const result = calculateScore({
      currentScore: 95,
      intent: 'ready_to_buy',
      signals: ['wants demo'],
      hasEmail: true,
      hasPhone: true,
      hasName: true,
      messageCount: 5,
    });
    expect(result.score).toBeLessThanOrEqual(MAX_SCORE);
    expect(result.score).toBe(100);
  });

  it('should accumulate score correctly for all signals', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'price_check',
      signals: [],
      hasName: true,
      hasEmail: true,
      messageCount: 3,
    });
    const expected =
      SCORING_RUBRIC.asked_about_pricing +
      SCORING_RUBRIC.provided_name +
      SCORING_RUBRIC.provided_email +
      SCORING_RUBRIC.sent_3_messages;
    expect(result.score).toBe(expected);
  });

  it('should return reasons array listing all triggered factors', () => {
    const result = calculateScore({
      currentScore: 0,
      intent: 'ready_to_buy',
      signals: [],
      hasEmail: true,
    });
    expect(result.reasons).toContain('ready to buy');
    expect(result.reasons).toContain('provided email');
  });
});

describe('shouldHandoff', () => {
  it('should return true when score meets threshold', () => {
    expect(shouldHandoff(HANDOFF_THRESHOLD)).toBe(true);
  });

  it('should return true when score exceeds threshold', () => {
    expect(shouldHandoff(95)).toBe(true);
  });

  it('should return false when score is below threshold', () => {
    expect(shouldHandoff(79)).toBe(false);
  });

  it('should return false for zero score', () => {
    expect(shouldHandoff(0)).toBe(false);
  });
});

describe('detectContactInfo', () => {
  it('should detect a valid email address', () => {
    const result = detectContactInfo('You can reach me at john@example.com');
    expect(result.hasEmail).toBe(true);
    expect(result.email).toBe('john@example.com');
  });

  it('should detect a phone number', () => {
    const result = detectContactInfo('My number is +91-9876543210');
    expect(result.hasPhone).toBe(true);
    expect(result.phone).toBeTruthy();
  });

  it('should detect name via "my name is" pattern', () => {
    const result = detectContactInfo('My name is John Smith');
    expect(result.hasName).toBe(true);
  });

  it('should detect name via "I am" pattern', () => {
    const result = detectContactInfo("I'm Sarah Connor from Acme Corp");
    expect(result.hasName).toBe(true);
  });

  it('should return all false for a plain message', () => {
    const result = detectContactInfo('I have a question about pricing');
    expect(result.hasEmail).toBe(false);
    expect(result.hasPhone).toBe(false);
    expect(result.hasName).toBe(false);
  });

  it('should handle empty string gracefully', () => {
    const result = detectContactInfo('');
    expect(result.hasEmail).toBe(false);
    expect(result.hasPhone).toBe(false);
    expect(result.hasName).toBe(false);
  });

  it('should handle null input gracefully', () => {
    const result = detectContactInfo(null);
    expect(result.hasEmail).toBe(false);
    expect(result.hasPhone).toBe(false);
    expect(result.hasName).toBe(false);
  });

  it('should detect all contact info in a single message', () => {
    const result = detectContactInfo(
      "My name is Alice Johnson, email me at alice@acme.com or call +1-555-123-4567"
    );
    expect(result.hasEmail).toBe(true);
    expect(result.hasPhone).toBe(true);
    expect(result.hasName).toBe(true);
  });
});
