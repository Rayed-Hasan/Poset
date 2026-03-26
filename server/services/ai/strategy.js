// =============================================================================
// Sales Strategy Router + Sales Stage Machine
// services/ai/strategy.js
//
// Maps (intent, sales_stage) → strategy prompt suffix.
// Manages stage transitions for the sales funnel.
// =============================================================================

/**
 * Sales funnel stages in order.
 */
const STAGES = ["awareness", "interest", "consideration", "intent", "purchase"];

/**
 * Stage transition rules based on intent.
 * Each entry: intent → target stage (only advances, never goes backwards).
 */
const STAGE_TRANSITIONS = {
  greeting: "awareness",
  product_inquiry: "interest",
  price_check: "consideration",
  objection: null,          // Hold current stage, change strategy
  ready_to_buy: "intent",
  support: null,            // No stage change
  off_topic: null,          // No stage change
};

/**
 * Strategy prompt map — (intent, stage) → additional system prompt.
 * From SDD §4.3.
 */
const STRATEGY_MAP = {
  // Greeting — regardless of stage
  "greeting:*":
    "Welcome warmly. Ask one open question to understand their need. Keep it conversational and friendly.",

  // Product inquiry by stage
  "product_inquiry:awareness":
    "Explain the product clearly. Focus on the top 2–3 benefits relevant to their question. End with a question to keep them engaged.",
  "product_inquiry:interest":
    "Go deeper into features they asked about. Share a specific use case or example. Position the product as the solution to their problem.",
  "product_inquiry:*":
    "Provide detailed, specific information. Reference knowledge base content when available. Be thorough but concise.",

  // Price check by stage
  "price_check:interest":
    "Share pricing confidently. Anchor with value first, then price. Mention the free trial or starter plan. Make it feel affordable.",
  "price_check:consideration":
    "Acknowledge price sensitivity. Offer a comparison with competitors. Highlight ROI and value per dollar. Mention any current offers.",
  "price_check:*":
    "Share pricing information clearly while emphasizing the value they'll receive. Mention the most popular plan.",

  // Objection — always same approach
  "objection:*":
    "Acknowledge their concern without dismissing it. Reframe with evidence from the knowledge base. Stay warm and helpful. Don't be pushy.",

  // Ready to buy
  "ready_to_buy:*":
    "Express enthusiasm! Thank them for their interest. Ask for their email or phone number to send next steps. Create gentle urgency if appropriate. Make the next step crystal clear.",

  // Support
  "support:*":
    "Switch to support mode. Retrieve answers from the knowledge base. Be empathetic and solution-focused. Offer to connect with a human agent if you can't resolve it.",

  // Off topic
  "off_topic:*":
    "Politely acknowledge their message. Gently redirect the conversation back to how you can help them with the business's products or services.",
};

/**
 * Determines the new sales stage based on intent and current stage.
 * Stages only advance forward, never backward.
 *
 * @param {string} currentStage - Current sales_stage from conversation
 * @param {string} intent       - Classified intent
 * @returns {string} New sales stage
 */
export function getNextStage(currentStage, intent) {
  const targetStage = STAGE_TRANSITIONS[intent];

  // null = no transition for this intent
  if (!targetStage) {
    return currentStage;
  }

  const currentIndex = STAGES.indexOf(currentStage);
  const targetIndex = STAGES.indexOf(targetStage);

  // Only advance, never go back
  if (targetIndex > currentIndex) {
    return targetStage;
  }

  return currentStage;
}

/**
 * Gets the strategy prompt suffix for the given intent and stage.
 *
 * @param {string} intent - Classified intent
 * @param {string} stage  - Current (or new) sales stage
 * @returns {string} Strategy prompt to inject into system message
 */
export function getStrategyPrompt(intent, stage) {
  // Try specific (intent:stage) first, then wildcard (intent:*)
  const specificKey = `${intent}:${stage}`;
  const wildcardKey = `${intent}:*`;

  return STRATEGY_MAP[specificKey] || STRATEGY_MAP[wildcardKey] || "";
}

/**
 * Full strategy routing — determines new stage + gets strategy prompt.
 *
 * @param {string} intent       - From classifyIntent()
 * @param {string} currentStage - From conversation.sales_stage
 * @returns {{newStage: string, strategyPrompt: string}}
 */
export function routeStrategy(intent, currentStage) {
  const newStage = getNextStage(currentStage, intent);
  const strategyPrompt = getStrategyPrompt(intent, newStage);

  return { newStage, strategyPrompt };
}

export { STAGES, STAGE_TRANSITIONS };
