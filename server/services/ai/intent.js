// =============================================================================
// Intent Classifier — LLM-based structured JSON output
// services/ai/intent.js
//
// Classifies user messages into intent categories for the sales agent.
// Returns: { intent, confidence, signals }
// =============================================================================

import { callLLM } from "./openrouter.js";
import { logger } from "../../lib/logger.js";

/**
 * Valid intent categories from the SDD.
 */
const VALID_INTENTS = [
  "greeting",
  "product_inquiry",
  "price_check",
  "objection",
  "ready_to_buy",
  "support",
  "off_topic",
];

const CLASSIFICATION_PROMPT = `You are an intent classifier for a business chatbot.

Classify the following customer message into EXACTLY ONE of these intents:
- greeting: simple hello, how are you, etc.
- product_inquiry: asking about features, availability, specifications
- price_check: asking about cost, pricing plans, discounts
- objection: expressing concern, hesitation, comparison with competitors
- ready_to_buy: expressing purchase intent, asking how to buy, requesting demo
- support: asking for help with existing product or issue
- off_topic: unrelated to the business

Also extract buying signals — short phrases that indicate purchase interest.

Return ONLY valid JSON with this exact structure:
{"intent": "<intent>", "confidence": <0.0-1.0>, "signals": ["<signal1>", "<signal2>"]}

Examples:
- "Hello!" → {"intent": "greeting", "confidence": 0.95, "signals": []}
- "How much does the Growth plan cost?" → {"intent": "price_check", "confidence": 0.92, "signals": ["asked about pricing"]}
- "I want to buy now" → {"intent": "ready_to_buy", "confidence": 0.98, "signals": ["purchase intent", "urgency"]}
- "Is this better than Intercom?" → {"intent": "objection", "confidence": 0.85, "signals": ["competitor comparison"]}`;

/**
 * Classifies a user message into an intent category.
 *
 * @param {string} message - The user's message text
 * @param {Object} usageContext - Optional usage attribution context
 * @returns {Promise<{intent: string, confidence: number, signals: string[]}>}
 */
export async function classifyIntent(message, usageContext = {}) {
  try {
    const reply = await callLLM(
      [
        { role: "system", content: CLASSIFICATION_PROMPT },
        { role: "user", content: `Message: "${message}"` },
      ],
      {
        temperature: 0.1, // Low temp for consistent classification
        maxTokens: 200,
        jsonMode: true,
        usageContext: {
          ...usageContext,
          operation: usageContext.operation || "intent_classification",
        },
      }
    );

    // Parse the JSON response
    const parsed = JSON.parse(reply);

    // Validate and sanitize
    const result = {
      intent: VALID_INTENTS.includes(parsed.intent) ? parsed.intent : "off_topic",
      confidence: typeof parsed.confidence === "number"
        ? Math.min(1, Math.max(0, parsed.confidence))
        : 0.5,
      signals: Array.isArray(parsed.signals)
        ? parsed.signals.filter((s) => typeof s === "string").slice(0, 5)
        : [],
    };

    return result;
  } catch (err) {
    logger.error({
      message_preview: message.substring(0, 50),
      error: err.message,
      stack: err.stack
    }, "[IntentClassifier] Classification failed, using fallback");
    // Fallback: return a safe default rather than crashing
    return {
      intent: "support",
      confidence: 0.3,
      signals: [],
    };
  }
}

export { VALID_INTENTS };
