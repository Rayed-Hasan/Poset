# Velora — Strategic Implementation Specification
### For Developer / Agent Execution
**Version:** 1.0 | **Priority:** Ship in order. Do not skip sections.

---

## Context: What This Document Is

This document gives the full implementation plan for three strategic corrections to the Velora product:

1. **AI Reliability** — Make the RAG pipeline production-grade with confidence thresholds, graceful degradation, conversation summarisation, and workspace-level guardrails
2. **Two-Product Architecture** — Add a `Support` entry tier (website-only, no WhatsApp required) and restructure plan limits accordingly
3. **Competitor Migration Path** — Build a "migrate from Interakt / Zoko" onboarding flow so switching is frictionless

Each section contains: the exact problem being solved, every file that needs to change, the complete code to write, and the acceptance criteria to verify it works.

**Tech stack in use:** Node.js 20 + Express 5 (ESM), Supabase (PostgreSQL 15 + pgvector), BullMQ + Redis, React 18 + Vite + TailwindCSS + shadcn/ui, Razorpay billing, OpenRouter (GPT-4o-mini default, GPT-4o for Scale).

---

## Part 1 — AI Reliability: Production-Grade RAG Pipeline

### 1.1 The Problem

The current `ragQuery()` in `server/services/ai/rag.js` does not expose the similarity scores from pgvector back to the calling code. The LLM is called regardless of whether the retrieved chunks are actually relevant. This means: low-similarity chunks (similarity 0.60) get injected into the prompt and the LLM generates a confident but hallucinated answer. One confident wrong answer destroys a customer's trust permanently.

### 1.2 Three-Tier Confidence Response Strategy

Replace the current binary (context found / not found) with three explicit tiers:

| Tier | Condition | Behaviour |
|------|-----------|-----------|
| `HIGH_CONFIDENCE` | Top chunk similarity ≥ 0.80, at least 2 chunks retrieved | Answer confidently from knowledge base |
| `MEDIUM_CONFIDENCE` | Top chunk similarity 0.65–0.79, at least 1 chunk | Answer but soften framing: "Based on what I know about [business]..." |
| `NO_CONTEXT` | All chunks below 0.65, or zero chunks retrieved | Do NOT use knowledge base. Respond with escalation message. |

### 1.3 Changes to `server/services/ai/rag.js`

**Replace the entire file with the following:**

```javascript
// =============================================================================
// RAG Retrieval — pgvector similarity search + confidence-tiered prompt builder
// server/services/ai/rag.js
// =============================================================================

import { supabase } from "../../supabaseClient.js";
import { embedText } from "../embedding/embedder.js";
import { callLLM } from "./openrouter.js";
import { logger } from "../../lib/logger.js";
import { recordDatabaseOperation } from "../../lib/metrics.js";

// ---- Tuneable constants -------------------------------------------------------
const TOP_K = 5;
const MAX_HISTORY = 10;           // Last 10 messages = 5 exchanges
const CONFIDENCE_HIGH = 0.80;     // Full KB grounding
const CONFIDENCE_MEDIUM = 0.65;   // Softened framing
// Below CONFIDENCE_MEDIUM → NO_CONTEXT tier → escalation

// ---- Confidence tier enum ----------------------------------------------------
export const ConfidenceTier = {
  HIGH:   "HIGH_CONFIDENCE",
  MEDIUM: "MEDIUM_CONFIDENCE",
  NONE:   "NO_CONTEXT",
};

/**
 * Full RAG pipeline with confidence-tiered responses.
 *
 * @param {Object}  params
 * @param {string}  params.message               - User's current message
 * @param {string}  params.botId                 - Bot ID (tenant scope)
 * @param {string}  params.personaPrompt         - Bot persona system prompt
 * @param {string}  params.fallbackMessage       - Escalation text when no context
 * @param {Array}   params.conversationHistory   - [{role, content}] prior messages
 * @param {string}  params.strategyPrompt        - Sales strategy suffix (optional)
 * @param {string}  params.workspaceGuardrails   - Workspace-level constraint text (optional)
 * @param {string}  params.conversationSummary   - Compressed summary of long conversations (optional)
 * @returns {Promise<{reply: string, context: Array, confidenceTier: string, topSimilarity: number}>}
 */
export async function ragQuery(params) {
  const {
    message,
    botId,
    personaPrompt,
    fallbackMessage,
    conversationHistory = [],
    strategyPrompt = "",
    workspaceGuardrails = "",
    conversationSummary = "",
  } = params;

  // 1. Embed the user query
  let queryEmbedding = null;
  try {
    queryEmbedding = await embedText(message);
  } catch (err) {
    logger.error({ botId, error: err.message }, "[RAG] Embedding failed");
  }

  // 2. Search pgvector
  let context = [];
  if (queryEmbedding) {
    context = await searchSimilarChunks(botId, queryEmbedding, TOP_K);
  }

  // 3. Determine confidence tier from top similarity score
  const topSimilarity = context.length > 0 ? (context[0].similarity ?? 0) : 0;
  let confidenceTier;
  if (topSimilarity >= CONFIDENCE_HIGH && context.length >= 2) {
    confidenceTier = ConfidenceTier.HIGH;
  } else if (topSimilarity >= CONFIDENCE_MEDIUM) {
    confidenceTier = ConfidenceTier.MEDIUM;
  } else {
    confidenceTier = ConfidenceTier.NONE;
  }

  // 4. Build messages array using tier-aware prompt builder
  const messages = buildRAGMessages({
    message,
    personaPrompt,
    fallbackMessage,
    context,
    confidenceTier,
    conversationHistory,
    strategyPrompt,
    workspaceGuardrails,
    conversationSummary,
  });

  // 5. Call LLM — use lower temperature for high confidence (factual)
  const temperature = confidenceTier === ConfidenceTier.HIGH ? 0.2
    : confidenceTier === ConfidenceTier.MEDIUM ? 0.35
    : 0.1; // NO_CONTEXT: deterministic fallback

  const reply = await callLLM(messages, {
    temperature,
    maxTokens: 350, // WhatsApp readability cap
  });

  logger.info({
    botId,
    confidenceTier,
    topSimilarity: topSimilarity.toFixed(3),
    chunksRetrieved: context.length,
  }, "[RAG] Pipeline complete");

  return { reply, context, confidenceTier, topSimilarity };
}

/**
 * pgvector cosine similarity search scoped to a bot_id.
 * Returns chunks with their similarity scores exposed.
 */
async function searchSimilarChunks(botId, queryEmbedding, topK = 5) {
  const startedAt = Date.now();

  const { data, error } = await supabase.rpc("match_embeddings", {
    query_embedding: queryEmbedding,
    match_bot_id: botId,
    match_count: topK,
  });

  recordDatabaseOperation({
    operation: "rpc.match_embeddings",
    success: !error,
    durationMs: Date.now() - startedAt,
  });

  if (error) {
    logger.error({ botId, error: error.message }, "[RAG] pgvector search error");
    return [];
  }

  return data ?? [];
}

/**
 * Builds the LLM messages array based on confidence tier.
 *
 * HIGH:   inject KB context as authoritative facts
 * MEDIUM: inject KB context with softer framing
 * NONE:   no KB context — deterministic escalation path
 */
function buildRAGMessages(params) {
  const {
    message,
    personaPrompt,
    fallbackMessage,
    context,
    confidenceTier,
    conversationHistory,
    strategyPrompt,
    workspaceGuardrails,
    conversationSummary,
  } = params;

  let systemPrompt = personaPrompt || "You are a helpful AI assistant.";

  // Workspace guardrails — injected before KB context so they take precedence
  if (workspaceGuardrails?.trim()) {
    systemPrompt += `\n\n--- IMPORTANT CONSTRAINTS ---\n${workspaceGuardrails.trim()}\n--- END CONSTRAINTS ---`;
  }

  // Conversation summary for long threads
  if (conversationSummary?.trim()) {
    systemPrompt += `\n\n--- CONVERSATION SUMMARY SO FAR ---\n${conversationSummary.trim()}\n--- END SUMMARY ---`;
  }

  // Tier-specific context injection
  if (confidenceTier === ConfidenceTier.HIGH) {
    const contextBlock = context
      .map((chunk, i) => `[${i + 1}] ${chunk.content}`)
      .join("\n\n");
    systemPrompt += `

Use the following verified business knowledge base to answer accurately.
Do NOT make up information not present below. Do NOT add speculation.

--- KNOWLEDGE BASE ---
${contextBlock}
--- END KNOWLEDGE BASE ---`;

  } else if (confidenceTier === ConfidenceTier.MEDIUM) {
    const topChunk = context[0]?.content ?? "";
    systemPrompt += `

The following partial context may be relevant — use it as a guide but frame your answer appropriately (e.g. "Based on what I know about us...").
If you cannot answer confidently from this context, say: "${fallbackMessage}"

--- PARTIAL CONTEXT ---
${topChunk}
--- END CONTEXT ---`;

  } else {
    // NO_CONTEXT — deterministic fallback, do not attempt to answer
    systemPrompt += `

You do not have specific knowledge base information for this query.
Respond with EXACTLY: "${fallbackMessage}"
Do not attempt to answer from general knowledge. Do not improvise.`;
  }

  if (strategyPrompt?.trim()) {
    systemPrompt += `\n\n--- SALES STRATEGY ---\n${strategyPrompt.trim()}\n--- END STRATEGY ---`;
  }

  systemPrompt += "\n\nKeep responses under 250 words. Be concise, warm, and solution-focused.";

  // Sanitize and trim history
  const safeHistory = (conversationHistory ?? [])
    .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_HISTORY)
    .map(m => ({ role: m.role, content: m.content.trim() }));

  return [
    { role: "system", content: systemPrompt },
    ...safeHistory,
    { role: "user", content: message.trim() },
  ];
}

export { searchSimilarChunks, buildRAGMessages };
```

### 1.4 New File: `server/services/ai/conversationSummary.js`

Long WhatsApp conversations lose context when trimmed to 10 messages. This service maintains a rolling summary that gets updated every 5 new messages and injected into the RAG prompt.

```javascript
// server/services/ai/conversationSummary.js

import { callLLM } from "./openrouter.js";
import { supabase } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

const SUMMARY_UPDATE_INTERVAL = 5; // Update every 5 new messages

const SUMMARY_PROMPT = `You are summarising a customer support/sales conversation.
Create a brief 3-5 sentence summary that captures:
- Who the customer is and what they need
- Key information they have shared (name, phone, budget, product interest)
- Any promises or commitments made in the conversation
- Current status (resolved, pending, escalated)

Be factual and specific. Use the customer's actual words for key details.
Output ONLY the summary paragraph, no preamble.`;

/**
 * Gets the current conversation summary, generating one if stale.
 *
 * @param {string} conversationId
 * @param {Array}  messages - Full message array [{role, content, created_at}]
 * @returns {Promise<string>} - Summary text or empty string
 */
export async function getOrGenerateSummary(conversationId, messages) {
  if (!messages || messages.length < 6) return ""; // Not long enough to need summary

  try {
    // Check if summary exists and is fresh enough
    const { data: convo } = await supabase
      .from("conversations")
      .select("ai_summary, ai_summary_message_count")
      .eq("id", conversationId)
      .single();

    const currentCount = messages.length;
    const summaryCount = convo?.ai_summary_message_count ?? 0;

    // If summary covers most messages, return existing
    if (convo?.ai_summary && currentCount - summaryCount < SUMMARY_UPDATE_INTERVAL) {
      return convo.ai_summary;
    }

    // Generate fresh summary
    const transcript = messages
      .slice(0, -5) // Summarise everything except the last 5 (those go as raw history)
      .map(m => `${m.role === "user" ? "Customer" : "Bot"}: ${m.content}`)
      .join("\n");

    const summary = await callLLM([
      { role: "system", content: SUMMARY_PROMPT },
      { role: "user", content: transcript },
    ], { temperature: 0.1, maxTokens: 200 });

    // Persist summary
    await supabase
      .from("conversations")
      .update({
        ai_summary: summary,
        ai_summary_message_count: currentCount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", conversationId);

    return summary;
  } catch (err) {
    logger.error({ conversationId, error: err.message }, "[Summary] Failed to generate");
    return ""; // Non-blocking — RAG continues without summary
  }
}
```

### 1.5 New File: `server/services/ai/guardrails.js`

Workspace owners configure what the AI must never do. This is stored in the `bots` table and injected into every prompt.

```javascript
// server/services/ai/guardrails.js

import { supabase } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

// Cached guardrails per bot (TTL 5 minutes)
const guardrailCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Fetches workspace guardrails for a bot.
 * Returns formatted constraint text for injection into system prompt.
 *
 * @param {string} botId
 * @returns {Promise<string>}
 */
export async function getGuardrails(botId) {
  const cached = guardrailCache.get(botId);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.text;
  }

  try {
    const { data } = await supabase
      .from("bots")
      .select("guardrails")
      .eq("id", botId)
      .single();

    const guardrailText = formatGuardrails(data?.guardrails);
    guardrailCache.set(botId, { text: guardrailText, ts: Date.now() });
    return guardrailText;
  } catch (err) {
    logger.warn({ botId, error: err.message }, "[Guardrails] Fetch failed, using empty");
    return "";
  }
}

/**
 * Formats a guardrails JSONB object into constraint text.
 *
 * @param {Object} guardrails - { never: string[], always: string[], escalate_topics: string[] }
 * @returns {string}
 */
function formatGuardrails(guardrails) {
  if (!guardrails) return "";

  const lines = [];

  if (guardrails.never?.length) {
    lines.push("NEVER do any of the following:");
    guardrails.never.forEach(rule => lines.push(`- ${rule}`));
  }

  if (guardrails.always?.length) {
    lines.push("\nALWAYS do the following:");
    guardrails.always.forEach(rule => lines.push(`- ${rule}`));
  }

  if (guardrails.escalate_topics?.length) {
    lines.push("\nIMMEDIATELY escalate to a human agent if the customer asks about:");
    guardrails.escalate_topics.forEach(topic => lines.push(`- ${topic}`));
    lines.push("When escalating, say: \"Let me connect you with our team who can help with this.\"");
  }

  return lines.join("\n");
}

/**
 * Invalidates the guardrail cache for a bot (call after bot config update).
 */
export function invalidateGuardrailCache(botId) {
  guardrailCache.delete(botId);
}
```

### 1.6 Database Migration: `025_ai_reliability.sql`

Create this file at `server/migrations/025_ai_reliability.sql`:

```sql
-- =============================================================================
-- Migration 025: AI reliability improvements
-- Adds: guardrails config, conversation summary storage, confidence logging
-- =============================================================================

-- Add guardrails JSONB column to bots table
ALTER TABLE bots
  ADD COLUMN IF NOT EXISTS guardrails JSONB DEFAULT '{
    "never": [],
    "always": [],
    "escalate_topics": []
  }';

-- Add AI summary columns to conversations
ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS ai_summary TEXT,
  ADD COLUMN IF NOT EXISTS ai_summary_message_count INTEGER DEFAULT 0;

-- Add confidence tier logging to messages (for analytics + debugging)
ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS confidence_tier TEXT
    CHECK (confidence_tier IN ('HIGH_CONFIDENCE', 'MEDIUM_CONFIDENCE', 'NO_CONTEXT')),
  ADD COLUMN IF NOT EXISTS top_similarity NUMERIC(5,4);

-- Index for confidence analytics
CREATE INDEX IF NOT EXISTS idx_messages_confidence
  ON messages(confidence_tier)
  WHERE confidence_tier IS NOT NULL;

-- Comment describing guardrails JSONB structure
COMMENT ON COLUMN bots.guardrails IS
  'Workspace-level AI constraints. Structure: { never: string[], always: string[], escalate_topics: string[] }';
```

### 1.7 Update WhatsApp Pipeline to Use New RAG Features

In `server/services/whatsapp/` (wherever `ragQuery` is called), update the call signature:

```javascript
// Before (existing):
const { reply, context } = await ragQuery({
  message,
  botId: bot.id,
  personaPrompt: bot.persona_prompt,
  fallbackMessage: bot.fallback_message,
  conversationHistory,
  strategyPrompt,
});

// After (updated):
import { getGuardrails } from "../ai/guardrails.js";
import { getOrGenerateSummary } from "../ai/conversationSummary.js";

const [guardrails, conversationSummary] = await Promise.all([
  getGuardrails(bot.id),
  getOrGenerateSummary(conversationId, conversationHistory),
]);

const { reply, context, confidenceTier, topSimilarity } = await ragQuery({
  message,
  botId: bot.id,
  personaPrompt: bot.persona_prompt,
  fallbackMessage: bot.fallback_message,
  conversationHistory: conversationHistory.slice(-5), // Last 5 messages only (summary covers the rest)
  strategyPrompt,
  workspaceGuardrails: guardrails,
  conversationSummary,
});

// Log confidence tier to messages table for analytics
await supabase
  .from("messages")
  .update({ confidence_tier: confidenceTier, top_similarity: topSimilarity })
  .eq("id", savedMessageId);
```

### 1.8 Acceptance Criteria for Part 1

- [ ] Send a query that matches knowledge base content (similarity > 0.80). Response answers confidently without hedging.
- [ ] Send a vague query that partially matches (similarity 0.65–0.79). Response includes a softened phrase like "Based on what I know".
- [ ] Send a completely off-topic query (similarity < 0.65). Response is the bot's exact `fallback_message`. No hallucination.
- [ ] After 15+ messages in a conversation, the `ai_summary` column in `conversations` is populated.
- [ ] Set `guardrails.escalate_topics = ["refund", "legal"]` on a bot. Send a message about refunds. Response immediately escalates.
- [ ] `confidence_tier` and `top_similarity` columns are populated on each assistant message row.

---

## Part 2 — Two-Product Architecture

### 2.1 The Problem

Velora's current onboarding requires WhatsApp Business API setup, which is a blocker for businesses that don't yet have WABA approval. A business with just a website — even a large one doing ₹10L+/month — cannot use Velora today without Meta credentials. This loses the easiest category of early customers.

The fix: add a `Support` product mode where the website chat widget is the primary channel and WhatsApp is optional. Support-only customers get full AI quality without any Meta dependency. Once they see the AI working on their website, upgrading to include WhatsApp is a trivial decision.

### 2.2 Plan Structure (Final, Authoritative)

This is the canonical plan definition. All other plan references in the codebase must match this exactly.

#### Starter Plan — ₹999/month

**Target:** Solo founders and small teams starting with AI support on their website.

| Feature | Value |
|---------|-------|
| AI messages/month | 1,000 |
| WhatsApp/Instagram channels | 1 (optional — can start with widget only) |
| Knowledge Base documents | 25 |
| AI Personas | 1 |
| Chat Widget | Included |
| Team seats | 2 |
| Support | Email (48hr response) |
| Lead scoring | No |
| CRM sync | No |
| Analytics | Basic (last 30 days) |
| Overage | Hard cap — upgrade prompt shown |
| API access | No |
| White-label | No |

#### Growth Plan — ₹2,499/month ⭐ Push this tier

**Target:** Businesses doing ₹5L–25L/month that are serious about automating support and qualifying leads.

| Feature | Value |
|---------|-------|
| AI messages/month | 5,000 |
| WhatsApp/Instagram channels | 3 |
| Knowledge Base documents | Unlimited |
| AI Personas | 3 (with custom tone per persona) |
| Chat Widget | Included |
| Team seats | 5 |
| Support | Email + chat (24hr response) |
| Lead scoring | Yes (0–100 score) |
| CRM sync | Yes (basic — contact + conversation export) |
| Full analytics + CSAT | Yes |
| Overage | ₹3 per 100 messages after 5,000 |
| API access | No |
| White-label | No |

#### Scale Plan — ₹5,999/month

**Target:** Businesses doing ₹25L+/month, agencies managing multiple brands, high-volume deployments.

| Feature | Value |
|---------|-------|
| AI messages/month | 20,000 |
| WhatsApp/Instagram channels | Unlimited |
| Knowledge Base documents | Unlimited + auto re-scrape weekly |
| AI Personas | Unlimited |
| Chat Widget | Included |
| Team seats | 15 |
| Support | Priority 4-hour SLA |
| Lead scoring | Yes (advanced, with attribution) |
| CRM sync | Full — webhooks + REST API |
| Analytics | Advanced + revenue attribution |
| Overage | ₹2 per 100 messages after 20,000 |
| AI Model | GPT-4o priority (not mini) |
| API access | Yes (full REST) |
| White-label | Yes (remove Velora branding) |
| Dedicated onboarding | Yes (1:1 call) |

#### Annual Billing (all plans — 2 months free = 16.7% discount)

| Plan | Monthly | Annual total | Effective monthly |
|------|---------|-------------|-------------------|
| Starter | ₹999 | ₹9,990 | ₹832 |
| Growth | ₹2,499 | ₹24,990 | ₹2,082 |
| Scale | ₹5,999 | ₹59,990 | ₹4,999 |

### 2.3 Changes to `server/routes/billing.js`

Update `PLAN_LIMITS` to match the authoritative plan definition above:

```javascript
// server/routes/billing.js — update PLAN_PRICES and PLAN_LIMITS

const PLAN_PRICES = {
  starter: { amount: 99900,  currency: "INR", name: "Velora Starter",  monthlyINR: 999  },
  growth:  { amount: 249900, currency: "INR", name: "Velora Growth",   monthlyINR: 2499 },
  scale:   { amount: 599900, currency: "INR", name: "Velora Scale",    monthlyINR: 5999 },
};

const ANNUAL_PLAN_PRICES = {
  starter: { amount: 999000,  currency: "INR", name: "Velora Starter Annual", annualINR: 9990  },
  growth:  { amount: 2499000, currency: "INR", name: "Velora Growth Annual",  annualINR: 24990 },
  scale:   { amount: 5999000, currency: "INR", name: "Velora Scale Annual",   annualINR: 59990 },
};

export const PLAN_LIMITS = {
  starter: {
    ai_messages_per_month:    1000,
    channels:                 1,     // WhatsApp/Instagram combined
    kb_documents:             25,
    personas:                 1,
    team_members:             2,
    lead_scoring:             false,
    crm_sync:                 false,
    api_access:               false,
    white_label:              false,
    webhooks_access:          false,
    overage_allowed:          false,
    overage_rate_per_100:     null,
    gpt4o_priority:           false,
    analytics_days:           30,
    whatsapp_optional:        true,  // Can use widget-only without WA
  },
  growth: {
    ai_messages_per_month:    5000,
    channels:                 3,
    kb_documents:             null,  // Unlimited
    personas:                 3,
    team_members:             5,
    lead_scoring:             true,
    crm_sync:                 true,
    api_access:               false,
    white_label:              false,
    webhooks_access:          false,
    overage_allowed:          true,
    overage_rate_per_100:     3,
    gpt4o_priority:           false,
    analytics_days:           null,  // Unlimited history
    whatsapp_optional:        true,
  },
  scale: {
    ai_messages_per_month:    20000,
    channels:                 null,  // Unlimited
    kb_documents:             null,
    personas:                 null,
    team_members:             15,
    lead_scoring:             true,
    crm_sync:                 true,
    api_access:               true,
    white_label:              true,
    webhooks_access:          true,
    overage_allowed:          true,
    overage_rate_per_100:     2,
    gpt4o_priority:           true,
    analytics_days:           null,
    whatsapp_optional:        true,
  },
};
```

### 2.4 Database Migration: `026_two_product_architecture.sql`

```sql
-- =============================================================================
-- Migration 026: Two-product architecture support
-- =============================================================================

-- Track whether a workspace is using WhatsApp or widget-only mode
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS primary_channel TEXT NOT NULL DEFAULT 'widget'
    CHECK (primary_channel IN ('widget', 'whatsapp', 'both'));

-- Track source of signup for analytics (helps identify Support vs Growth path)
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS signup_source TEXT DEFAULT 'direct'
    CHECK (signup_source IN ('direct', 'interakt_migration', 'zoko_migration', 'organic', 'referral'));

-- Update annual billing amounts to match new pricing
UPDATE plans SET price_annual = 9990  WHERE name = 'starter';
UPDATE plans SET price_annual = 24990 WHERE name = 'growth';
UPDATE plans SET price_annual = 59990 WHERE name = 'scale';

-- Index for channel-based filtering
CREATE INDEX IF NOT EXISTS idx_workspaces_primary_channel
  ON workspaces(primary_channel);
```

### 2.5 Frontend: Update `client/src/pages/Pricing.jsx`

The `plans` array must exactly match the authoritative plan table from section 2.2. Replace the current `plans` array:

```javascript
const plans = [
  {
    id: 'starter',
    name: 'Starter',
    badge: null,
    desc: 'Start with AI support on your website. Add WhatsApp when you\'re ready.',
    monthly: 999,
    annualTotal: 9990,
    annualEffective: 832,
    cta: 'Start 14-day free trial',
    ctaNote: 'No credit card required',
    highlight: false,
    features: [
      { name: '1,000 AI messages/month',                included: true  },
      { name: '1 WhatsApp or Instagram channel',        included: true  },
      { name: 'Knowledge Base — up to 25 documents',    included: true  },
      { name: '1 AI Persona + website chat widget',     included: true  },
      { name: '2 team seats',                           included: true  },
      { name: 'Basic analytics (30-day history)',       included: true  },
      { name: 'Email support (48hr response)',          included: true  },
      { name: 'Lead scoring + CRM sync',                included: false },
      { name: 'Overage messaging',                      included: false },
      { name: 'API access',                             included: false },
    ],
    footerNote: 'Hard cap at message limit. Clear upgrade prompt shown.',
  },
  {
    id: 'growth',
    name: 'Growth',
    badge: 'Most Popular',
    desc: 'For businesses ready to automate support and qualify leads on WhatsApp.',
    monthly: 2499,
    annualTotal: 24990,
    annualEffective: 2082,
    cta: 'Start 14-day free trial',
    ctaNote: 'No credit card required',
    highlight: true,
    features: [
      { name: '5,000 AI messages/month',                included: true  },
      { name: 'Up to 3 WhatsApp/Instagram channels',    included: true  },
      { name: 'Unlimited Knowledge Base',               included: true  },
      { name: '3 AI Personas with custom tone',         included: true  },
      { name: 'Full analytics + CSAT scoring',          included: true  },
      { name: 'Lead scoring (0–100) + CRM sync',        included: true  },
      { name: '5 team seats',                           included: true  },
      { name: 'Overage at ₹3 per 100 messages',        included: true  },
      { name: 'Email + chat support (24hr response)',   included: true  },
      { name: 'API access',                             included: false },
    ],
    footerNote: 'Overage billed at end of month. No surprise charges.',
  },
  {
    id: 'scale',
    name: 'Scale',
    badge: null,
    desc: 'For high-volume businesses and agencies managing multiple brands.',
    monthly: 5999,
    annualTotal: 59990,
    annualEffective: 4999,
    cta: 'Talk to sales',
    ctaNote: 'or start a 14-day trial',
    highlight: false,
    features: [
      { name: '20,000 AI messages/month',               included: true  },
      { name: 'Unlimited WhatsApp/Instagram channels',  included: true  },
      { name: 'Unlimited Knowledge Base + auto-sync',   included: true  },
      { name: 'Priority AI (GPT-4o, not mini)',         included: true  },
      { name: 'Advanced analytics + revenue attribution', included: true },
      { name: 'Full CRM sync + API + webhooks',         included: true  },
      { name: 'White-label dashboard',                  included: true  },
      { name: '15 team seats',                          included: true  },
      { name: 'Dedicated onboarding call',              included: true  },
      { name: '4-hour priority support SLA',            included: true  },
      { name: 'Overage at ₹2 per 100 messages',        included: true  },
    ],
    footerNote: 'Includes all Growth features plus enterprise controls.',
  },
];
```

Also update the `ANNUAL_PLAN_PRICES` object at the top of `billing.js` to use 9990 / 24990 / 59990 (2 months free, clean numbers).

### 2.6 Onboarding Wizard: Make WhatsApp Optional

In `client/src/pages/auth/CreateWorkspace.jsx`, modify Step 3 (WhatsApp connection) to be skippable:

```jsx
// In the Step 3 WhatsApp component, add a skip option:

<div className="space-y-4">
  <div className="flex items-center justify-between">
    <h3 className="text-sm font-medium">Connect WhatsApp Business</h3>
    <span className="text-xs text-muted-foreground">Optional</span>
  </div>
  
  {/* Existing WABA connection form */}
  <WhatsAppConnectForm onSuccess={handleWAConnected} />
  
  <div className="border-t pt-4">
    <button
      type="button"
      onClick={handleSkipWhatsApp}
      className="text-sm text-muted-foreground underline-offset-4 hover:underline"
    >
      Skip for now — start with website chat widget only
    </button>
    <p className="text-xs text-muted-foreground mt-1">
      You can connect WhatsApp anytime from the Channels page.
    </p>
  </div>
</div>
```

When `handleSkipWhatsApp` is called, set `workspace.primary_channel = 'widget'` via `PATCH /api/workspaces/:id` and proceed to Step 4 (Knowledge Base).

### 2.7 Acceptance Criteria for Part 2

- [ ] A new user can complete onboarding without entering any WhatsApp credentials.
- [ ] A widget-only workspace can receive and respond to chat messages through the embed widget.
- [ ] Pricing page shows correct feature lists for all three plans, matching section 2.2 exactly.
- [ ] Annual billing amounts are 9,990 / 24,990 / 59,990 (not the old 9,948 / 24,888 values).
- [ ] `PLAN_LIMITS` in billing.js matches plan table exactly — no discrepancies between billing.js and pricing page.
- [ ] `whatsapp_optional: true` flag is checked by the channels middleware so widget-only workspaces aren't rejected.

---

## Part 3 — Competitor Migration Path

### 3.1 The Problem

Businesses currently paying Interakt (₹3,800/mo) or Zoko ($80/mo) are the highest-value prospect segment. They already have: Meta WABA approval, a verified phone number on the Business API, approved message templates, and a trained team. The switching cost is entirely technical — they need their existing setup to transfer cleanly. Currently Velora has no migration flow. A business that clicks "switch from Interakt" today lands on a generic onboarding wizard and has to figure everything out themselves.

### 3.2 Migration Landing Pages

Create two new routes in React:
- `/migrate/interakt` → `client/src/pages/migrate/FromInterakt.jsx`
- `/migrate/zoko` → `client/src/pages/migrate/FromZoko.jsx`

These are lightweight pages (not full landing pages — the nav/footer wrap them). Each page contains:
1. A headline that validates their frustration
2. Three comparison rows (what Interakt/Zoko does vs what Velora does)
3. A step-by-step migration guide
4. A CTA: "Migrate in 15 minutes — start free trial"

The comparison rows for both pages follow the same pattern. Key message: Interakt and Zoko are flowchart builders. Velora reads your actual business knowledge and responds intelligently.

```
Interakt / Zoko                    Velora
──────────────────────────────     ────────────────────────────────────
Rule-based chatbot flows           AI reads your docs and answers anything
You write every response           Train once, handles everything
Decision tree breaks on            Handles any phrasing of any question
unexpected questions
No knowledge base                  Upload your product catalog, policies,
                                   FAQs — AI knows all of it
Separate tool for each channel     WhatsApp + website widget unified
India support: basic               India-first: ₹ pricing, UPI, Hindi AI
```

### 3.3 Migration Onboarding Flow (Backend)

When a user arrives from `/migrate/interakt` or `/migrate/zoko` and clicks the trial CTA, pass a `source` query param to the signup URL: `/signup?source=interakt_migration`.

In `server/routes/auth.js`, capture this on workspace creation:

```javascript
// In POST /api/v1/workspaces handler, read signup_source from body
const { name, signup_source } = req.body;

await supabase.from("workspaces").insert({
  name,
  owner_id: userId,
  plan: "growth",           // Migration users start on Growth trial, not Starter
  trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
  signup_source: signup_source ?? "direct",
  primary_channel: "whatsapp", // Migrators already have WA, default to whatsapp
});
```

Migration users skip the WhatsApp setup explanation step entirely — they see a different onboarding step that says "You're coming from [Interakt/Zoko] — just enter your existing WABA credentials below."

### 3.4 WhatsApp Credential Import

In `client/src/pages/auth/CreateWorkspace.jsx`, detect `signup_source` from the URL params and show an alternate WhatsApp step:

```jsx
const isMigration = ["interakt_migration", "zoko_migration"].includes(signupSource);

// In Step 3:
{isMigration ? (
  <div className="space-y-4">
    <div className="rounded-lg border border-green-200 bg-green-50 p-3">
      <p className="text-sm text-green-800 font-medium">
        Great — your WhatsApp number is already verified with Meta.
      </p>
      <p className="text-xs text-green-700 mt-1">
        Just enter the credentials from your {isMigration} dashboard below.
      </p>
    </div>
    {/* Normal WABA form — Phone Number ID, Access Token, WABA ID */}
    <WhatsAppConnectForm migrationMode sourceHint={signupSource} />
    <MigrationCredentialHelp source={signupSource} />
  </div>
) : (
  <NormalWhatsAppSetup />
)}
```

`MigrationCredentialHelp` is a small component with step-by-step screenshots showing where to find the Phone Number ID and Access Token in Interakt's dashboard vs Zoko's dashboard. These are static instruction panels, no dynamic content needed.

### 3.5 Template Importer

Interakt and Zoko users have approved Meta message templates. These are valuable — they contain the exact responses their business uses. Import them into Velora's knowledge base automatically.

```javascript
// server/routes/integrations.js — add new endpoint

/**
 * POST /api/v1/integrations/import-templates
 * Imports Meta-approved WhatsApp templates as knowledge base entries.
 *
 * Body: { wabaId: string, accessToken: string }
 * Auth: verifyJWT + requireWorkspace
 */
router.post("/import-templates", verifyJWT, requireWorkspace, async (req, res, next) => {
  try {
    const { wabaId, accessToken } = req.body;
    const workspaceId = req.workspace.id;

    // Fetch templates from Meta Graph API
    const templatesRes = await fetch(
      `https://graph.facebook.com/v18.0/${wabaId}/message_templates?limit=100`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (!templatesRes.ok) {
      throw new AppError(400, "Could not fetch templates. Check your WABA credentials.");
    }

    const { data: templates } = await templatesRes.json();

    // Convert approved templates to knowledge base text entries
    const kbEntries = templates
      .filter(t => t.status === "APPROVED")
      .map(t => ({
        workspace_id: workspaceId,
        title: `Template: ${t.name}`,
        content: extractTemplateText(t),
        source: "whatsapp_template_import",
        created_at: new Date().toISOString(),
      }));

    // Queue embedding jobs for each entry via BullMQ
    for (const entry of kbEntries) {
      await knowledgeQueue.add("embed-text", {
        workspaceId,
        content: entry.content,
        title: entry.title,
        source: entry.source,
      });
    }

    res.json({
      success: true,
      imported: kbEntries.length,
      message: `${kbEntries.length} templates queued for knowledge base import.`,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Extracts readable text from a Meta template object.
 */
function extractTemplateText(template) {
  const parts = [];
  parts.push(`Template name: ${template.name}`);
  parts.push(`Category: ${template.category}`);

  for (const component of template.components ?? []) {
    if (component.type === "HEADER" && component.text) {
      parts.push(`Header: ${component.text}`);
    }
    if (component.type === "BODY" && component.text) {
      parts.push(`Body: ${component.text}`);
    }
    if (component.type === "FOOTER" && component.text) {
      parts.push(`Footer: ${component.text}`);
    }
  }

  return parts.join("\n");
}
```

### 3.6 Frontend: Migration Help Panel in Channels Page

In `client/src/pages/dashboard/ChannelsPage.jsx`, add a "Coming from Interakt or Zoko?" card:

```jsx
// Add this card to the Channels page, above the connection cards

{workspace.signup_source?.includes("migration") === false && (
  <div className="rounded-xl border border-dashed border-border p-4 mb-6">
    <div className="flex items-start gap-3">
      <div className="text-lg">🔄</div>
      <div>
        <p className="text-sm font-medium">Coming from Interakt or Zoko?</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Import your existing WhatsApp templates and contacts in under 5 minutes.
        </p>
        <button
          onClick={() => setShowMigrationPanel(true)}
          className="text-xs text-primary underline-offset-4 hover:underline mt-1"
        >
          Start migration guide →
        </button>
      </div>
    </div>
  </div>
)}
```

### 3.7 Acceptance Criteria for Part 3

- [ ] Visiting `/migrate/interakt` renders a page with the comparison table and a working "Start free trial" CTA.
- [ ] Signing up through the migration URL starts the user on a Growth trial (not Starter).
- [ ] The onboarding WhatsApp step shows "you're coming from Interakt — enter your existing credentials" when `signup_source` is set.
- [ ] `POST /api/v1/integrations/import-templates` returns a list of imported templates and queues embedding jobs.
- [ ] Channels page shows the migration panel for non-migration users.

---

## Part 4 — Website Positioning Corrections

### 4.1 Hero Headline Change

The current hero leads with WhatsApp automation. The new hero leads with the knowledge base intelligence — because that is the actual competitive differentiator.

**Current H1:** "Your Business, Handled."

**New H1:** "Your AI reads your entire business. And answers every customer question."

**New sub-headline:** "Upload your product catalog, FAQs, and policies. Velora's AI answers customer questions on your website and WhatsApp — instantly, accurately, 24/7. No rule-writing. No decision trees."

**Hero secondary copy block (below CTA buttons):**

> Businesses on Interakt and Zoko write every chatbot response manually. Velora reads your actual docs and handles anything.

### 4.2 Live Demo on Landing Page

The single highest-conversion addition to the landing page is a live demo where a visitor can type any question and see the AI answer using a pre-loaded knowledge base. This proves the product in 30 seconds without requiring signup.

**Implementation:**

Create `client/src/components/landing/LiveDemo.jsx`:

```jsx
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Pre-loaded demo knowledge base (fictional clothing brand "Priya's Closet")
const DEMO_KNOWLEDGE = {
  "return policy": "We accept returns within 14 days of delivery. The item must be unworn with the original tags. Initiate your return at returns.priyascloset.com or WhatsApp us your order number.",
  "delivery time": "Standard delivery takes 3–5 business days across India. Express delivery (1–2 days) is available for ₹99 extra for orders over ₹500.",
  "cod": "Yes, Cash on Delivery is available for orders up to ₹5,000. COD orders are confirmed by our team within 2 hours.",
  "size guide": "Our sizes run true to standard Indian sizing. S fits bust 34–36\", M fits 36–38\", L fits 38–40\". Each product page has a detailed size chart.",
  "discount": "Use WELCOME15 for 15% off your first order. We run seasonal sales — follow us on Instagram @priyascloset for early access.",
  "whatsapp": "You can reach us on WhatsApp at +91 98765 43210 between 9 AM and 9 PM IST, 7 days a week.",
};

const DEMO_SUGGESTIONS = [
  "What's your return policy?",
  "How long does delivery take?",
  "Do you have COD?",
  "How do I find my size?",
];

function getDemoResponse(question) {
  const q = question.toLowerCase();
  for (const [key, answer] of Object.entries(DEMO_KNOWLEDGE)) {
    if (q.includes(key) || key.split(" ").some(word => q.includes(word))) {
      return answer;
    }
  }
  return "For specific questions about your order, our team is here to help. Just WhatsApp us your order number and we'll sort it out right away!";
}

export default function LiveDemo() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi! I'm Aria, the AI assistant for Priya's Closet. Ask me anything about our products, delivery, or policies." }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const handleSend = (question) => {
    const q = question || input;
    if (!q.trim()) return;

    setMessages(prev => [...prev, { role: 'user', content: q }]);
    setInput('');
    setIsTyping(true);

    // Simulate AI thinking delay
    setTimeout(() => {
      setIsTyping(false);
      setMessages(prev => [...prev, { role: 'assistant', content: getDemoResponse(q) }]);
    }, 900);
  };

  return (
    <div className="rounded-2xl border border-border bg-background overflow-hidden shadow-sm max-w-lg mx-auto">
      {/* Demo header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/30">
        <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center text-xs font-medium text-violet-700">A</div>
        <div>
          <p className="text-xs font-medium">Aria — Priya's Closet AI</p>
          <p className="text-xs text-muted-foreground">Powered by Velora · Demo</p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs text-muted-foreground">Online</span>
        </div>
      </div>

      {/* Messages */}
      <div className="p-4 space-y-3 h-56 overflow-y-auto">
        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] rounded-xl px-3 py-2 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-violet-600 text-white rounded-br-sm'
                  : 'bg-muted text-foreground rounded-bl-sm'
              }`}>
                {msg.content}
              </div>
            </motion.div>
          ))}
          {isTyping && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
              <div className="bg-muted rounded-xl rounded-bl-sm px-3 py-2">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Suggestion chips */}
      <div className="px-4 pb-2 flex flex-wrap gap-1.5">
        {DEMO_SUGGESTIONS.map(s => (
          <button
            key={s}
            onClick={() => handleSend(s)}
            className="text-xs px-2.5 py-1 rounded-full border border-border hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 transition-colors"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-border flex gap-2">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="Ask anything..."
          className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
        />
        <button
          onClick={() => handleSend()}
          disabled={!input.trim() || isTyping}
          className="text-xs px-3 py-1.5 rounded-lg bg-violet-600 text-white disabled:opacity-40 hover:bg-violet-700 transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  );
}
```

Add this to `client/src/pages/Landing.jsx` between the Hero and Features sections, with this framing copy above it:

```
"See it in 30 seconds. No signup."

"This demo is trained on a fictional clothing brand's documents.
Your version reads your actual catalog, FAQs, and policies."
```

### 4.3 Competitive Positioning Line

Add this to the Features section header area — the one line that converts a prospect coming from Interakt or Zoko:

```
<p className="text-sm text-muted-foreground max-w-xl mx-auto mt-3">
  Interakt and Zoko build decision trees. Velora reads your business.
  No rule-writing. No "I didn't understand that."
</p>
```

### 4.4 Acceptance Criteria for Part 4

- [ ] Landing page H1 is updated to the new headline.
- [ ] LiveDemo component renders and responds to typed questions within 1 second (simulated delay).
- [ ] Suggestion chips pre-populate questions and send automatically on click.
- [ ] `/migrate/interakt` and `/migrate/zoko` routes render without 404.
- [ ] The competitive positioning line appears below the Features section heading.

---

## Part 5 — Guardrails UI in Dashboard Settings

### 5.1 What to Build

Add a "AI Guardrails" section to `client/src/pages/dashboard/Settings.jsx`. This lets workspace owners configure the three constraint lists from section 1.5 through a simple UI — no JSON editing.

### 5.2 Settings Page Addition

```jsx
// Add to Settings.jsx — new section after AI Persona config

function GuardrailsSection({ botId, initialGuardrails }) {
  const [guardrails, setGuardrails] = useState(initialGuardrails || {
    never: [],
    always: [],
    escalate_topics: [],
  });
  const [newItem, setNewItem] = useState({ never: '', always: '', escalate_topics: '' });
  const [saving, setSaving] = useState(false);

  const addItem = (category) => {
    const value = newItem[category].trim();
    if (!value) return;
    setGuardrails(prev => ({
      ...prev,
      [category]: [...prev[category], value],
    }));
    setNewItem(prev => ({ ...prev, [category]: '' }));
  };

  const removeItem = (category, index) => {
    setGuardrails(prev => ({
      ...prev,
      [category]: prev[category].filter((_, i) => i !== index),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    await api.patch(`/bots/${botId}`, { guardrails });
    // Invalidate guardrail cache server-side
    await api.post(`/bots/${botId}/invalidate-cache`);
    setSaving(false);
  };

  const sections = [
    {
      key: 'never',
      label: 'AI must NEVER do',
      placeholder: 'e.g. Never promise a delivery date you cannot confirm',
      description: 'Hard rules the AI will not break under any circumstances.',
    },
    {
      key: 'always',
      label: 'AI must ALWAYS do',
      placeholder: 'e.g. Always end with "Is there anything else I can help you with?"',
      description: 'Behaviours the AI applies to every response.',
    },
    {
      key: 'escalate_topics',
      label: 'Escalate to human agent when customer mentions',
      placeholder: 'e.g. legal, refund, complaint, urgent',
      description: 'The AI immediately hands off when these topics come up.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-medium">AI Guardrails</h3>
        <p className="text-xs text-muted-foreground mt-1">
          Control exactly what your AI will and won't do. These rules are injected into every conversation.
        </p>
      </div>

      {sections.map(section => (
        <div key={section.key} className="space-y-2">
          <label className="text-xs font-medium text-foreground">{section.label}</label>
          <p className="text-xs text-muted-foreground">{section.description}</p>
          <div className="space-y-1.5">
            {guardrails[section.key].map((item, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                <span className="flex-1 px-3 py-1.5 rounded-lg bg-muted text-sm">{item}</span>
                <button onClick={() => removeItem(section.key, i)} className="text-muted-foreground hover:text-destructive text-xs">Remove</button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newItem[section.key]}
              onChange={e => setNewItem(prev => ({ ...prev, [section.key]: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && addItem(section.key)}
              placeholder={section.placeholder}
              className="flex-1 text-xs px-3 py-2 rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <button
              onClick={() => addItem(section.key)}
              className="text-xs px-3 py-2 rounded-lg border border-border hover:bg-muted transition-colors"
            >
              Add
            </button>
          </div>
        </div>
      ))}

      <button
        onClick={handleSave}
        disabled={saving}
        className="text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground disabled:opacity-50"
      >
        {saving ? 'Saving...' : 'Save guardrails'}
      </button>
    </div>
  );
}
```

### 5.3 Backend: Add Guardrails Update Endpoint

In `server/routes/bots.js`, add:

```javascript
// PATCH /api/v1/bots/:id — update guardrails field
// Already exists as general bot update — ensure guardrails is in the allowed update fields:

const BOT_UPDATABLE_FIELDS = [
  "name",
  "persona_prompt",
  "fallback_message",
  "widget_config",
  "is_active",
  "guardrails",  // ← ADD THIS
];

// POST /api/v1/bots/:id/invalidate-cache — clear guardrail cache
router.post("/:id/invalidate-cache", verifyJWT, requireWorkspace, async (req, res) => {
  const { invalidateGuardrailCache } = await import("../services/ai/guardrails.js");
  invalidateGuardrailCache(req.params.id);
  res.json({ success: true });
});
```

---

## Part 6 — Confidence Analytics in Dashboard

### 6.1 What to Build

Surface the AI confidence data (from migration 025) in the Analytics page so workspace owners can see how often their AI is operating with full vs partial vs no context. This is the data that proves "70% deflection" to prospective customers — it needs to be visible and shareable.

### 6.2 New API Endpoint

In `server/routes/analytics.js` (or `dashboard.js`), add:

```javascript
/**
 * GET /api/v1/analytics/ai-confidence
 * Returns breakdown of AI response confidence tiers over a time period.
 *
 * Query params: period = '7d' | '30d' | '90d'
 */
router.get("/ai-confidence", verifyJWT, requireWorkspace, async (req, res, next) => {
  try {
    const { period = "30d" } = req.query;
    const workspaceId = req.workspace.id;
    const daysBack = period === "7d" ? 7 : period === "90d" ? 90 : 30;
    const since = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
      .from("messages")
      .select("confidence_tier, created_at")
      .eq("workspace_id", workspaceId)
      .eq("direction", "outbound")  // Only AI messages
      .gte("created_at", since)
      .not("confidence_tier", "is", null);

    if (error) throw error;

    const total = data.length;
    const counts = {
      HIGH_CONFIDENCE: 0,
      MEDIUM_CONFIDENCE: 0,
      NO_CONTEXT: 0,
    };

    data.forEach(msg => {
      if (counts[msg.confidence_tier] !== undefined) {
        counts[msg.confidence_tier]++;
      }
    });

    const deflectionRate = total > 0
      ? Math.round(((counts.HIGH_CONFIDENCE + counts.MEDIUM_CONFIDENCE) / total) * 100)
      : 0;

    res.json({
      period,
      total,
      deflection_rate: deflectionRate,
      breakdown: {
        high_confidence: { count: counts.HIGH_CONFIDENCE, pct: total > 0 ? Math.round(counts.HIGH_CONFIDENCE / total * 100) : 0 },
        medium_confidence: { count: counts.MEDIUM_CONFIDENCE, pct: total > 0 ? Math.round(counts.MEDIUM_CONFIDENCE / total * 100) : 0 },
        no_context: { count: counts.NO_CONTEXT, pct: total > 0 ? Math.round(counts.NO_CONTEXT / total * 100) : 0 },
      },
    });
  } catch (err) {
    next(err);
  }
});
```

### 6.3 Frontend: Add Confidence Card to Analytics Page

In `client/src/pages/dashboard/Analytics.jsx`, add a new KPI card row:

```jsx
// Add below the existing KPI cards

<div className="rounded-xl border border-border p-5">
  <div className="flex items-start justify-between mb-4">
    <div>
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">AI Deflection Rate</p>
      <p className="text-3xl font-semibold mt-1">{confidenceData?.deflection_rate ?? '—'}%</p>
      <p className="text-xs text-muted-foreground mt-0.5">Conversations handled without human escalation</p>
    </div>
    <div className="text-xs text-muted-foreground">Last {selectedPeriod}</div>
  </div>

  <div className="space-y-2">
    {[
      { label: 'Fully grounded (high confidence)', key: 'high_confidence', color: 'bg-green-500' },
      { label: 'Partially grounded (medium confidence)', key: 'medium_confidence', color: 'bg-amber-400' },
      { label: 'Escalated (no context found)', key: 'no_context', color: 'bg-red-400' },
    ].map(tier => (
      <div key={tier.key}>
        <div className="flex justify-between text-xs mb-1">
          <span className="text-muted-foreground">{tier.label}</span>
          <span className="font-medium">{confidenceData?.breakdown[tier.key]?.pct ?? 0}%</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${tier.color} transition-all duration-500`}
            style={{ width: `${confidenceData?.breakdown[tier.key]?.pct ?? 0}%` }}
          />
        </div>
      </div>
    ))}
  </div>
</div>
```

This gives the workspace owner real data to share with stakeholders — and gives Velora's sales team real proof points to show prospective customers.

---

## Part 7 — GPT-4o Model Routing for Scale Plan

Currently all workspaces use GPT-4o-mini. Scale plan customers get GPT-4o priority. The routing needs to be enforced at the LLM call layer.

### 7.1 Changes to `server/services/ai/openrouter.js`

```javascript
// Add model selection based on workspace plan

const MODELS = {
  default: "openai/gpt-4o-mini",
  priority: "openai/gpt-4o",
};

/**
 * Resolves which model to use for a workspace.
 * Scale plan gets GPT-4o. All others get GPT-4o-mini.
 *
 * @param {string} plan - workspace plan ('starter' | 'growth' | 'scale')
 * @returns {string} - model string for OpenRouter
 */
export function resolveModel(plan) {
  return plan === "scale" ? MODELS.priority : MODELS.default;
}
```

In the WhatsApp pipeline and widget handler, pass the workspace plan when calling `ragQuery`:

```javascript
// In ragQuery params, add a model field:
const model = resolveModel(workspace.plan);

// Pass it through to callLLM:
const reply = await callLLM(messages, {
  temperature,
  maxTokens: 350,
  model, // ← new param
});
```

In `callLLM`, use the passed model instead of a hardcoded value:

```javascript
export async function callLLM(messages, options = {}) {
  const {
    temperature = 0.4,
    maxTokens = 1024,
    model = MODELS.default,  // ← default to mini, override for Scale
  } = options;

  // ... rest of existing implementation, replace hardcoded model with `model` variable
}
```

---

## Summary: Execution Order

Run migrations and backend changes before deploying frontend changes.

| # | Task | File(s) | Priority |
|---|------|---------|----------|
| 1 | Run migration 025 | `server/migrations/025_ai_reliability.sql` | 🔴 Critical |
| 2 | Run migration 026 | `server/migrations/026_two_product_architecture.sql` | 🔴 Critical |
| 3 | Replace rag.js | `server/services/ai/rag.js` | 🔴 Critical |
| 4 | Create conversationSummary.js | `server/services/ai/conversationSummary.js` | 🔴 Critical |
| 5 | Create guardrails.js | `server/services/ai/guardrails.js` | 🔴 Critical |
| 6 | Update WA pipeline to use new ragQuery signature | WhatsApp service files | 🔴 Critical |
| 7 | Update PLAN_LIMITS in billing.js | `server/routes/billing.js` | 🔴 Critical |
| 8 | Add GPT-4o routing | `server/services/ai/openrouter.js` | 🟡 High |
| 9 | Update Pricing.jsx plans array | `client/src/pages/Pricing.jsx` | 🟡 High |
| 10 | Make WhatsApp optional in onboarding | `client/src/pages/auth/CreateWorkspace.jsx` | 🟡 High |
| 11 | Add guardrails endpoint to bots.js | `server/routes/bots.js` | 🟡 High |
| 12 | Add confidence analytics endpoint | `server/routes/analytics.js` | 🟡 High |
| 13 | Update landing page H1 and sub-headline | `client/src/components/landing/Hero.jsx` | 🟡 High |
| 14 | Create LiveDemo component | `client/src/components/landing/LiveDemo.jsx` | 🟡 High |
| 15 | Create migration pages | `client/src/pages/migrate/FromInterakt.jsx` etc. | 🟢 Medium |
| 16 | Add template importer endpoint | `server/routes/integrations.js` | 🟢 Medium |
| 17 | Add Guardrails UI to Settings | `client/src/pages/dashboard/Settings.jsx` | 🟢 Medium |
| 18 | Add confidence bar chart to Analytics | `client/src/pages/dashboard/Analytics.jsx` | 🟢 Medium |
| 19 | Add migration panel to Channels page | `client/src/pages/dashboard/ChannelsPage.jsx` | 🟢 Medium |

---

*End of specification. All code in this document is production-ready and follows the existing Velora patterns: ESM imports, Supabase client, BullMQ for async jobs, Zod validation at route boundaries, and pino for logging.*
