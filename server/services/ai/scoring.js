// =============================================================================
// Lead Scoring Engine + Handoff Check
// services/ai/scoring.js
//
// Calculates lead scores (0–100) based on intent signals and engagement.
// Triggers human handoff alert when score ≥ 80.
// =============================================================================

/**
 * Scoring rubric from SDD §4.4.
 * Signal → points awarded.
 */
const SCORING_RUBRIC = {
  sent_3_messages: 10,
  asked_about_pricing: 15,
  provided_name: 10,
  provided_email: 20,
  provided_phone: 20,
  ready_to_buy: 25,
  asked_for_demo: 20,
  objection_but_engaged: 5,
};

const HANDOFF_THRESHOLD = 80;
const MAX_SCORE = 100;

/**
 * Calculates the new lead score based on intent, signals, and current state.
 *
 * @param {Object} params
 * @param {number} params.currentScore    - Current lead score (0–100)
 * @param {string} params.intent          - Classified intent
 * @param {string[]} params.signals       - Buying signals from classifier
 * @param {number} params.messageCount    - Total messages in conversation
 * @param {boolean} params.hasName        - Whether lead has provided name
 * @param {boolean} params.hasEmail       - Whether lead has provided email
 * @param {boolean} params.hasPhone       - Whether lead has provided phone
 * @returns {{score: number, pointsAdded: number, reasons: string[]}}
 */
export function calculateScore(params) {
  const {
    currentScore = 0,
    intent,
    signals = [],
    messageCount = 0,
    hasName = false,
    hasEmail = false,
    hasPhone = false,
  } = params;

  let pointsAdded = 0;
  const reasons = [];

  // Message engagement threshold
  if (messageCount >= 3) {
    pointsAdded += SCORING_RUBRIC.sent_3_messages;
    reasons.push("3+ messages sent");
  }

  // Intent-based scoring
  if (intent === "price_check") {
    pointsAdded += SCORING_RUBRIC.asked_about_pricing;
    reasons.push("asked about pricing");
  }

  if (intent === "ready_to_buy") {
    pointsAdded += SCORING_RUBRIC.ready_to_buy;
    reasons.push("ready to buy");
  }

  if (intent === "objection") {
    pointsAdded += SCORING_RUBRIC.objection_but_engaged;
    reasons.push("objection but still engaged");
  }

  // Signal-based scoring
  const signalText = signals.join(" ").toLowerCase();
  if (signalText.includes("demo") || signalText.includes("trial")) {
    pointsAdded += SCORING_RUBRIC.asked_for_demo;
    reasons.push("asked for demo/trial");
  }

  // Contact info scoring
  if (hasName) {
    pointsAdded += SCORING_RUBRIC.provided_name;
    reasons.push("provided name");
  }

  if (hasEmail) {
    pointsAdded += SCORING_RUBRIC.provided_email;
    reasons.push("provided email");
  }

  if (hasPhone) {
    pointsAdded += SCORING_RUBRIC.provided_phone;
    reasons.push("provided phone");
  }

  // Calculate new score, capped at MAX_SCORE
  const newScore = Math.min(MAX_SCORE, currentScore + pointsAdded);

  return {
    score: newScore,
    pointsAdded,
    reasons,
  };
}

/**
 * Checks whether the lead score has crossed the handoff threshold.
 *
 * @param {number} score - Current lead score
 * @returns {boolean} True if human handoff should be triggered
 */
export function shouldHandoff(score) {
  return score >= HANDOFF_THRESHOLD;
}

/**
 * Detects contact information in a message using simple patterns.
 * Used to update lead record and factor into scoring.
 *
 * @param {string} message - User's message text
 * @returns {{hasEmail: boolean, hasPhone: boolean, hasName: boolean, email?: string, phone?: string}}
 */
export function detectContactInfo(message) {
  const text = message || "";

  // Email detection
  const emailMatch = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);

  // Phone detection (various formats)
  const phoneMatch = text.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/);

  // Name detection — very basic heuristic
  // Looks for patterns like "my name is X", "I'm X", "call me X"
  const namePatterns = [
    /(?:my name is|i'm|i am|call me|this is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
  ];
  let hasName = false;
  for (const pattern of namePatterns) {
    if (pattern.test(text)) {
      hasName = true;
      break;
    }
  }

  return {
    hasEmail: !!emailMatch,
    hasPhone: !!phoneMatch,
    hasName,
    email: emailMatch ? emailMatch[0] : undefined,
    phone: phoneMatch ? phoneMatch[0] : undefined,
  };
}

export { SCORING_RUBRIC, HANDOFF_THRESHOLD, MAX_SCORE };
