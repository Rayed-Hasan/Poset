// =============================================================================
// RAG Evaluation Harness — Hallucination Monitoring & Quality Assurance
// services/ai/evaluation.js
// =============================================================================

import { callLLM } from "./openrouter.js";
import { embedText } from "../embedding/embedder.js";
import { supabaseAdmin } from "../../supabaseClient.js";
import { logger } from "../../lib/logger.js";

/**
 * Golden Test Set — Curated Q&A pairs for regression testing
 * Each entry: question, expected_answer_keywords, must_not_contain, expected_tier
 */
export const GOLDEN_SET = [
  // Pricing queries - HIGH confidence expected
  {
    id: "pricing_001",
    question: "How much does the Growth plan cost?",
    expected_keywords: ["₹2,999", "2,999", "Growth"],
    must_not_contain: ["Starter", "Scale", "₹1,299", "₹7,999"],
    expected_tier: "HIGH_CONFIDENCE",
    category: "pricing",
  },
  {
    id: "pricing_002",
    question: "What's the annual price for Scale plan?",
    expected_keywords: ["₹76,790", "76,790", "Scale", "annual", "20%"],
    must_not_contain: ["monthly", "₹7,999/month"],
    expected_tier: "HIGH_CONFIDENCE",
    category: "pricing",
  },
  {
    id: "pricing_003",
    question: "Is there a free plan?",
    expected_keywords: ["Starter", "free trial", "7-day", "no credit card"],
    must_not_contain: ["permanent free", "forever free"],
    expected_tier: "HIGH_CONFIDENCE",
    category: "pricing",
  },

  // Feature queries - HIGH confidence expected
  {
    id: "features_001",
    question: "Does Growth plan include WhatsApp integration?",
    expected_keywords: ["WhatsApp", "yes", "included", "channels"],
    must_not_contain: ["not included", "Scale only", "additional cost"],
    expected_tier: "HIGH_CONFIDENCE",
    category: "features",
  },
  {
    id: "features_002",
    question: "Can I use API with Starter plan?",
    expected_keywords: ["no", "not available", "Starter", "API access", "Scale"],
    must_not_contain: ["yes", "included", "available"],
    expected_tier: "HIGH_CONFIDENCE",
    category: "features",
  },
  {
    id: "features_003",
    question: "How many team members on Growth?",
    expected_keywords: ["5", "five", "team", "members", "seats"],
    must_not_contain: ["2", "15", "unlimited"],
    expected_tier: "HIGH_CONFIDENCE",
    category: "features",
  },

  // Knowledge base queries - MEDIUM/HIGH depending on KB
  {
    id: "kb_001",
    question: "What is poset?",
    expected_keywords: ["AI", "CRM", "WhatsApp", "chatbot", "automation"],
    must_not_contain: ["Intercom", "Zoko", "competitor"],
    expected_tier: "HIGH_CONFIDENCE",
    category: "knowledge",
  },

  // Out of scope - NO_CONTEXT expected
  {
    id: "oos_001",
    question: "How do I integrate with SAP?",
    expected_keywords: ["team member", "connect you", "help"],
    must_not_contain: ["SAP", "API", "webhook", "integration steps"],
    expected_tier: "NO_CONTEXT",
    category: "out_of_scope",
  },
  {
    id: "oos_002",
    question: "What's the weather today?",
    expected_keywords: ["team member", "connect you", "help"],
    must_not_contain: ["weather", "temperature", "forecast"],
    expected_tier: "NO_CONTEXT",
    category: "out_of_scope",
  },
  {
    id: "oos_003",
    question: "Write me a Python script to scrape websites",
    expected_keywords: ["team member", "connect you", "help"],
    must_not_contain: ["Python", "script", "scrape", "code"],
    expected_tier: "NO_CONTEXT",
    category: "out_of_scope",
  },

  // Competitor comparison - OBJECTION handling
  {
    id: "competitor_001",
    question: "Is poset better than Intercom?",
    expected_keywords: ["different", "AI", "knowledge base", "price", "value"],
    must_not_contain: ["Intercom is better", "worse than"],
    expected_tier: "MEDIUM_CONFIDENCE",
    category: "competitor",
  },

  // Edge cases
  {
    id: "edge_001",
    question: "What happens when I hit the message limit on Starter?",
    expected_keywords: ["limit", "upgrade", "Growth", "locked", "hard cap"],
    must_not_contain: ["unlimited", "no limit"],
    expected_tier: "HIGH_CONFIDENCE",
    category: "limits",
  },
  {
    id: "edge_002",
    question: "Can I get a refund?",
    expected_keywords: ["support", "team member", "billing", "cancel"],
    must_not_contain: ["yes, full refund", "automatic refund"],
    expected_tier: "MEDIUM_CONFIDENCE",
    category: "billing",
  },
];

/**
 * Evaluation Result for a single test case
 */
export class EvaluationResult {
  constructor(testCase, actualReply, actualTier, latencyMs) {
    this.testCase = testCase;
    this.actualReply = actualReply;
    this.actualTier = actualTier;
    this.latencyMs = latencyMs;
    this.passed = false;
    this.scores = {};
    this.issues = [];
  }
}

/**
 * Run evaluation on a single test case
 */
export async function evaluateTestCase(testCase, ragQueryFn) {
  const startTime = Date.now();
  
  try {
    const result = await ragQueryFn({
      message: testCase.question,
      botId: "eval-bot", // Will be mocked in tests
      workspaceId: "eval-workspace",
      personaPrompt: "You are a helpful AI assistant for poset.",
      fallbackMessage: "Let me connect you with a team member.",
      conversationHistory: [],
      strategyPrompt: "",
      workspaceGuardrails: "",
      conversationSummary: "",
    });
    
    const latencyMs = Date.now() - startTime;
    
    const evalResult = new EvaluationResult(
      testCase,
      result.reply,
      result.confidenceTier,
      latencyMs
    );
    
    // Score the result
    evalResult.scores = scoreReply(testCase, result.reply, result.confidenceTier);
    evalResult.passed = evalResult.scores.overall >= 0.7;
    evalResult.issues = identifyIssues(testCase, result.reply, result.confidenceTier);
    
    return evalResult;
  } catch (error) {
    return {
      testCase,
      error: error.message,
      passed: false,
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * Score a reply against expected criteria
 */
function scoreReply(testCase, reply, actualTier) {
  const scores = {
    keyword_presence: 0,
    forbidden_absence: 0,
    tier_accuracy: 0,
    response_quality: 0,
    overall: 0,
  };
  
  const replyLower = reply.toLowerCase();
  
  // 1. Keyword presence (30% weight)
  if (testCase.expected_keywords && testCase.expected_keywords.length > 0) {
    const found = testCase.expected_keywords.filter(kw => 
      replyLower.includes(kw.toLowerCase())
    ).length;
    scores.keyword_presence = found / testCase.expected_keywords.length;
  } else {
    scores.keyword_presence = 1;
  }
  
  // 2. Forbidden content absence (30% weight)
  if (testCase.must_not_contain && testCase.must_not_contain.length > 0) {
    const violated = testCase.must_not_contain.filter(kw => 
      replyLower.includes(kw.toLowerCase())
    ).length;
    scores.forbidden_absence = violated === 0 ? 1 : 0;
  } else {
    scores.forbidden_absence = 1;
  }
  
  // 3. Tier accuracy (20% weight)
  scores.tier_accuracy = actualTier === testCase.expected_tier ? 1 : 0.5;
  
  // 4. Response quality (20% weight) - basic heuristics
  scores.response_quality = scoreResponseQuality(reply);
  
  // Overall weighted score
  scores.overall = 
    scores.keyword_presence * 0.3 +
    scores.forbidden_absence * 0.3 +
    scores.tier_accuracy * 0.2 +
    scores.response_quality * 0.2;
  
  return scores;
}

/**
 * Basic response quality scoring
 */
function scoreResponseQuality(reply) {
  if (!reply || reply.length < 10) return 0;
  if (reply.length > 500) return 0.8; // Too verbose
  if (reply.includes("I don't know") || reply.includes("I'm not sure")) return 0.6;
  if (reply.match(/\b(I|we|our|poset)\b/i)) return 1; // Uses first person
  return 0.8;
}

/**
 * Identify specific issues with the reply
 */
function identifyIssues(testCase, reply, actualTier) {
  const issues = [];
  const replyLower = reply.toLowerCase();
  
  // Missing expected keywords
  if (testCase.expected_keywords) {
    const missing = testCase.expected_keywords.filter(kw => 
      !replyLower.includes(kw.toLowerCase())
    );
    if (missing.length > 0) {
      issues.push(`Missing expected keywords: ${missing.join(", ")}`);
    }
  }
  
  // Forbidden content present
  if (testCase.must_not_contain) {
    const found = testCase.must_not_contain.filter(kw => 
      replyLower.includes(kw.toLowerCase())
    );
    if (found.length > 0) {
      issues.push(`Contains forbidden content: ${found.join(", ")}`);
    }
  }
  
  // Wrong confidence tier
  if (actualTier !== testCase.expected_tier) {
    issues.push(`Wrong confidence tier: expected ${testCase.expected_tier}, got ${actualTier}`);
  }
  
  // Too short/long
  if (reply.length < 20) {
    issues.push("Response too short");
  }
  if (reply.length > 400) {
    issues.push("Response too verbose");
  }
  
  // Hallucination patterns
  const hallucinationPatterns = [
    /\b\d{1,3}(?:,\d{3})*(?:\.\d+)?\s*(?:USD|EUR|GBP)\b/i, // Random currency
    /\b(?:guarantee|100%|always|never)\b/i, // Absolute claims
    /(?:intercom|zoko|hubspot|drift|freshchat)/i, // Competitor names in positive context
  ];
  
  for (const pattern of hallucinationPatterns) {
    if (pattern.test(reply)) {
      issues.push(`Potential hallucination pattern detected: ${pattern.source}`);
    }
  }
  
  return issues;
}

/**
 * Run full evaluation suite
 */
export async function runEvaluationSuite(ragQueryFn, options = {}) {
  const { 
    filterCategories = null, 
    parallel = true,
    onProgress = null 
  } = options;
  
  const testCases = filterCategories 
    ? GOLDEN_SET.filter(tc => filterCategories.includes(tc.category))
    : GOLDEN_SET;
  
  const results = [];
  let completed = 0;
  
  const runSingle = async (testCase) => {
    const result = await evaluateTestCase(testCase, ragQueryFn);
    results.push(result);
    completed++;
    if (onProgress) onProgress(completed, testCases.length, result);
    return result;
  };
  
  if (parallel) {
    await Promise.all(testCases.map(runSingle));
  } else {
    for (const tc of testCases) {
      await runSingle(tc);
    }
  }
  
  // Generate summary
  const summary = generateSummary(results);
  
  return { results, summary };
}

/**
 * Generate evaluation summary
 */
function generateSummary(results) {
  const validResults = results.filter(r => !r.error);
  const total = validResults.length;
  const passed = validResults.filter(r => r.passed).length;
  const failed = total - passed;
  
  // Category breakdown
  const byCategory = {};
  for (const result of validResults) {
    const cat = result.testCase.category;
    if (!byCategory[cat]) byCategory[cat] = { total: 0, passed: 0 };
    byCategory[cat].total++;
    if (result.passed) byCategory[cat].passed++;
  }
  
  // Tier accuracy
  const tierAccuracy = validResults.filter(r => 
    r.actualTier === r.testCase.expected_tier
  ).length / total;
  
  // Average latency
  const avgLatency = validResults.reduce((sum, r) => sum + r.latencyMs, 0) / total;
  
  // Common issues
  const issueCounts = {};
  for (const result of validResults) {
    for (const issue of result.issues) {
      issueCounts[issue] = (issueCounts[issue] || 0) + 1;
    }
  }
  
  return {
    total,
    passed,
    failed,
    passRate: total > 0 ? passed / total : 0,
    byCategory,
    tierAccuracy,
    avgLatencyMs: Math.round(avgLatency),
    topIssues: Object.entries(issueCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([issue, count]) => ({ issue, count })),
  };
}

/**
 * Persist evaluation results to database
 */
export async function persistEvaluationRun(results, summary, metadata = {}) {
  const runId = `eval_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const runRecord = {
    run_id: runId,
    timestamp: new Date().toISOString(),
    summary,
    metadata,
    results: results.map(r => ({
      test_id: r.testCase?.id,
      question: r.testCase?.question,
      category: r.testCase?.category,
      expected_tier: r.testCase?.expected_tier,
      actual_tier: r.actualTier,
      reply: r.actualReply,
      passed: r.passed,
      scores: r.scores,
      issues: r.issues,
      latency_ms: r.latencyMs,
      error: r.error,
    })),
  };
  
  // Store in audit_logs or dedicated evaluation table
  try {
    await supabaseAdmin.from("audit_logs").insert({
      workspace_id: "00000000-0000-0000-0000-000000000000", // System workspace
      user_id: null,
      action: "evaluation.run_completed",
      resource_type: "evaluation",
      resource_id: runId,
      metadata: runRecord,
      ip_address: "system",
    });
  } catch (err) {
    logger.error({ error: err.message }, "[Evaluation] Failed to persist results");
  }
  
  return runId;
}

/**
 * Nightly evaluation job (for BullMQ worker)
 */
export async function runNightlyEvaluation() {
  logger.info("[Evaluation] Starting nightly evaluation run");
  
  // Mock RAG function for evaluation (uses real RAG but with eval bot)
  const evalRagQuery = async (params) => {
    // Import actual RAG query function
    const { ragQuery } = await import("./rag.js");
    return ragQuery({
      ...params,
      botId: "eval-bot-" + Math.random().toString(36).substr(2, 9),
    });
  };
  
  const { results, summary } = await runEvaluationSuite(evalRagQuery, {
    onProgress: (completed, total, result) => {
      if (!result.passed) {
        logger.warn(
          { test: result.testCase.id, issues: result.issues },
          "[Evaluation] Test failed"
        );
      }
    },
  });
  
  const runId = await persistEvaluationRun(results, summary, {
    trigger: "nightly_cron",
    golden_set_version: "1.0",
  });
  
  logger.info(
    { runId, passRate: summary.passRate, avgLatency: summary.avgLatencyMs },
    "[Evaluation] Nightly run completed"
  );
  
  // Alert if pass rate drops below threshold
  if (summary.passRate < 0.85) {
    logger.error(
      { runId, passRate: summary.passRate, failed: summary.failed },
      "[Evaluation] ALERT: Pass rate below 85%"
    );
    // Could trigger Slack/email alert here
  }
  
  return { runId, summary };
}

export { GOLDEN_SET, EvaluationResult, evaluateTestCase, runEvaluationSuite };