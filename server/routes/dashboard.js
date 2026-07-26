// =============================================================================
// Dashboard Routes — Aggregated KPIs & Stats
// routes/dashboard.js
// =============================================================================

import { Router } from "express";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace } from "../middleware/auth.js";
import { cacheFetch } from "../lib/cache.js";
import { getInboundRetryDashboardSnapshot } from "../services/webhooks/retryTelemetry.js";
import { getWorkspaceLlmUsageSummary } from "../services/ai/usageAggregation.js";

const router = Router();

// =============================================================================
// GET /api/dashboard/stats — Aggregated workspace KPIs
// =============================================================================
router.get(
  "/stats",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const wsId = req.workspaceId;
      const { startIso, rangeDays, windowLabel } = resolveMetricsWindow(req.query?.range_days);
      const cacheKey = `ws:${wsId}:stats:${rangeDays || 'month'}`;

      const dashboardData = await cacheFetch(cacheKey, 60, async () => {
          // Use RPC for efficiency
          const { data: stats, error } = await supabaseAdmin.rpc('dashboard_stats', {
              p_workspace_id: wsId,
              p_start_iso: startIso
          });

          if (error) throw error;

          // Calculate conversion assists - leads converted with AI assistance
          const { data: conversionAssists } = await supabaseAdmin
            .from("leads")
            .select("id, conversations!inner(messages!inner(role))")
            .eq("workspace_id", wsId)
            .eq("status", "converted")
            .gte("created_at", startIso);

          let aiAssistedConversions = 0;
          if (conversionAssists) {
            aiAssistedConversions = conversionAssists.filter(lead => {
              const hasAiMessages = lead.conversations?.some(conv => 
                conv.messages?.some(msg => msg.role === "assistant")
              );
              return hasAiMessages;
            }).length;
          }

          // Parallelize the non-RPC queries
          const [recentConvosResult, recentLeadsResult, recentMessagesResult, intentDataResult] = await Promise.all([
              supabaseAdmin
                .from("conversations")
                .select(`
                  id, channel, status, sales_stage, last_message_at, visitor_id,
                  leads ( id, name, email, phone, score )
                `)
                .eq("workspace_id", wsId)
                .eq("status", "active")
                .order("last_message_at", { ascending: false })
                .limit(5),

              supabaseAdmin
                .from("leads")
                .select("id, name, email, channel, status, score, query_summary, created_at")
                .eq("workspace_id", wsId)
                .order("created_at", { ascending: false })
                .limit(5),

              supabaseAdmin
                .from("messages")
                .select("created_at, role")
                .eq("workspace_id", wsId)
                .order("created_at", { ascending: false })
                .limit(100),

              supabaseAdmin
                .from("messages")
                .select("intent")
                .eq("workspace_id", wsId)
                .eq("role", "user")
                .not("intent", "is", null)
          ]);

          // Calculate Avg Response Time
          let totalResponseTime = 0;
          let responseCount = 0;
          const recentMessages = recentMessagesResult.data || [];
          if (recentMessages.length > 1) {
            for (let i = 0; i < recentMessages.length - 1; i++) {
              const current = recentMessages[i];
              const prev = recentMessages[i + 1];
              if (current.role === "assistant" && prev.role === "user") {
                const diff = new Date(current.created_at) - new Date(prev.created_at);
                totalResponseTime += diff;
                responseCount++;
              }
            }
          }

          const avgResponseText = responseCount > 0 
            ? `${(totalResponseTime / responseCount / 1000).toFixed(1)}s`
            : "—";

          // Intent Breakdown
          const intentCounts = (intentDataResult.data || []).reduce((acc, m) => {
            acc[m.intent] = (acc[m.intent] || 0) + 1;
            return acc;
          }, {});

          const totalIntents = Object.values(intentCounts).reduce((a, b) => a + b, 0);
          const intentBreakdown = Object.entries(intentCounts).map(([lbl, count]) => ({
            lbl: lbl.replace(/_/g, ' '),
            pct: `${Math.round((count / totalIntents) * 100)}%`
          })).sort((a, b) => parseInt(b.pct) - parseInt(a.pct)).slice(0, 4);

          return {
            window: { label: windowLabel, range_days: rangeDays, start: startIso },
            kpis: {
              conversations: stats.total_convos,
              open_conversations: stats.open_convos,
              resolved_conversations: stats.resolved_convos,
              today_conversations: stats.today_convos,
              today_open: stats.today_open,
              today_resolved: stats.today_resolved,
              leads: stats.total_leads,
              resolution_rate: stats.total_convos > 0 ? Math.round((stats.resolved_convos / stats.total_convos) * 100) : 0,
              deflection_rate: stats.total_convos > 0 ? Math.round((stats.resolved_convos / stats.total_convos) * 100) : 0,
              csat_score: null,
              hot_leads: stats.hot_leads,
              converted_leads: stats.converted_leads,
              lead_conversion_rate: stats.total_leads > 0 ? Math.round((stats.converted_leads / stats.total_leads) * 100) : 0,
              ai_assisted_conversions: aiAssistedConversions,
              ai_assist_rate: stats.converted_leads > 0 ? Math.round((aiAssistedConversions / stats.converted_leads) * 100) : 0,
              avg_response_time: avgResponseText,
              automation_runs: stats.total_automation_runs,
              automation_success_rate: stats.total_automation_runs > 0 ? Math.round((stats.automation_success_runs / stats.total_automation_runs) * 100) : 0,
            },
            channels: {
              web_widget: stats.web_convos,
              whatsapp: stats.wa_convos,
              instagram: stats.ig_convos,
            },
            intent_breakdown: intentBreakdown,
            recent_conversations: recentConvosResult.data ?? [],
            recent_leads: recentLeadsResult.data ?? [],
          };
      });

      return res.status(200).json({ data: dashboardData });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/dashboard/funnel — Sales funnel conversion breakdown
// =============================================================================
router.get(
  "/funnel",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const wsId = req.workspaceId;
      const { startIso, rangeDays, windowLabel } = resolveMetricsWindow(req.query?.range_days);
      const cacheKey = `ws:${wsId}:funnel:${rangeDays || 'month'}`;

      const funnelData = await cacheFetch(cacheKey, 120, async () => {
          // Use RPC
          const { data: stats, error } = await supabaseAdmin.rpc('dashboard_funnel', {
              p_workspace_id: wsId,
              p_start_iso: startIso
          });

          if (error) throw error;

          const stages = ["new", "contacted", "qualified", "proposal", "converted", "lost"];
          const countsMap = (stats.stages || []).reduce((acc, s) => {
              acc[s.stage] = s.count;
              return acc;
          }, {});

          const total = stats.total_leads || 0;
          const funnel = stages.map(stage => ({
              stage,
              count: countsMap[stage] || 0,
              percentage: total > 0 ? Math.round(((countsMap[stage] || 0) / total) * 100) : 0
          }));

          // Calculate stage-to-stage conversion rates
          const conversions = [];
          const funnelStages = ["new", "contacted", "qualified", "proposal", "converted"];
          for (let i = 0; i < funnelStages.length - 1; i++) {
            const fromCount = countsMap[funnelStages[i]] || 0;
            const toCount = countsMap[funnelStages[i + 1]] || 0;

            conversions.push({
              from: funnelStages[i],
              to: funnelStages[i + 1],
              rate: fromCount > 0 ? Math.round((toCount / fromCount) * 100) : 0,
            });
          }

          return {
            window: { label: windowLabel, range_days: rangeDays, start: startIso },
            funnel,
            conversions,
            total_leads: total,
          };
      });

      return res.status(200).json({ data: funnelData });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/dashboard/bot-performance — Per-bot metrics
// =============================================================================
router.get(
  "/bot-performance",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const wsId = req.workspaceId;
      const { startIso } = resolveMetricsWindow(req.query?.range_days);
      const cacheKey = `ws:${wsId}:bot-perf`;

      const botMetrics = await cacheFetch(cacheKey, 300, async () => {
          const { data, error } = await supabaseAdmin.rpc('dashboard_bot_performance', {
              p_workspace_id: wsId,
              p_start_iso: startIso
          });

          if (error) throw error;
          return data;
      });

      return res.status(200).json({ data: botMetrics });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/dashboard/ai-confidence — AI confidence tier analytics
// =============================================================================
router.get(
  "/ai-confidence",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const { period = "30d" } = req.query;
      const workspaceId = req.workspaceId;
      const daysBack = period === "7d" ? 7 : period === "90d" ? 90 : 30;
      const since = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString();

      const { data, error } = await supabaseAdmin
        .from("messages")
        .select("confidence_tier, created_at")
        .eq("workspace_id", workspaceId)
        .eq("role", "assistant")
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
  }
);

// =============================================================================
// GET /api/dashboard/timeseries — Daily metric series for configurable graphs
// =============================================================================
router.get(
  "/timeseries",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const workspaceId = req.workspaceId;
      const rangeDays = parseRangeDays(req.query?.range_days);
      const requestedMetric = typeof req.query?.metric === "string" ? req.query.metric : "conversations";
      const metric = normalizeTimeseriesMetric(requestedMetric);

      const { startIso, bucketKeys } = createDateBuckets(rangeDays);
      const buckets = new Map(bucketKeys.map((key) => [key, 0]));

      if (metric === "conversations") {
        const { data, error } = await supabaseAdmin
          .from("conversations")
          .select("created_at")
          .eq("workspace_id", workspaceId)
          .gte("created_at", startIso)
          .order("created_at", { ascending: true });

        if (error) throw error;

        for (const row of data || []) {
          const key = row?.created_at?.slice(0, 10);
          if (buckets.has(key)) {
            buckets.set(key, (buckets.get(key) || 0) + 1);
          }
        }
      } else {
        const { data, error } = await supabaseAdmin
          .from("leads")
          .select("created_at, status, score")
          .eq("workspace_id", workspaceId)
          .gte("created_at", startIso)
          .order("created_at", { ascending: true });

        if (error) throw error;

        for (const row of data || []) {
          const key = row?.created_at?.slice(0, 10);
          if (!buckets.has(key)) continue;

          const status = row?.status || "";
          const score = Number(row?.score) || 0;

          const qualifiesForMetric =
            metric === "leads"
              ? true
              : metric === "qualified_leads"
                ? ["qualified", "proposal", "converted"].includes(status)
                : metric === "converted_leads"
                  ? status === "converted"
                  : metric === "hot_leads"
                    ? score >= 70
                    : false;

          if (qualifiesForMetric) {
            buckets.set(key, (buckets.get(key) || 0) + 1);
          }
        }
      }

      const series = bucketKeys.map((date) => ({
        date,
        label: formatBucketLabel(date),
        value: buckets.get(date) || 0,
      }));

      return res.status(200).json({
        data: {
          metric,
          requested_metric: requestedMetric,
          range_days: rangeDays,
          series,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/dashboard/retry-health — Queue retries + DLQ visibility
// =============================================================================
router.get(
  "/retry-health",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const limit = Math.min(Math.max(Number.parseInt(req.query?.limit, 10) || 50, 1), 200);
      const cacheKey = `ops:inbound-retry-health:${limit}`;

      const snapshot = await cacheFetch(cacheKey, 15, async () =>
        getInboundRetryDashboardSnapshot({ failedJobLimit: limit })
      );

      return res.status(200).json({ data: snapshot });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/dashboard/llm-usage — Workspace LLM token + cost aggregation
// =============================================================================
router.get(
  "/llm-usage",
  verifyJWT,
  requireWorkspace,
  async (req, res, next) => {
    try {
      const rangeDays = parseRangeDays(req.query?.range_days);
      const cacheKey = `ws:${req.workspaceId}:llm-usage:${rangeDays}`;

      const summary = await cacheFetch(cacheKey, 30, async () =>
        getWorkspaceLlmUsageSummary({
          workspaceId: req.workspaceId,
          rangeDays,
        })
      );

      return res.status(200).json({ data: summary });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// Helpers
// =============================================================================

function parseRangeDays(rawRangeDays) {
  const parsed = Number.parseInt(rawRangeDays, 10);
  if (!Number.isInteger(parsed)) return 30;
  if (parsed < 1) return 1;
  if (parsed > 365) return 365;
  return parsed;
}

function normalizeTimeseriesMetric(metric) {
  switch (metric) {
    case "crm":
      return "leads";
    case "sales":
      return "converted_leads";
    case "conversations":
    case "leads":
    case "qualified_leads":
    case "converted_leads":
    case "hot_leads":
      return metric;
    default:
      return "conversations";
  }
}

function createDateBuckets(rangeDays) {
  const end = new Date();
  end.setHours(0, 0, 0, 0);

  const start = new Date(end);
  start.setDate(start.getDate() - (rangeDays - 1));

  const bucketKeys = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    bucketKeys.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 1);
  }

  return {
    startIso: start.toISOString(),
    bucketKeys,
  };
}

function formatBucketLabel(dateKey) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function getMonthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
}

function _getDayStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

function resolveMetricsWindow(rawRangeDays) {
  const parsedDays = Number.parseInt(rawRangeDays, 10);

  if (Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 365) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parsedDays + 1);
    return {
      startIso: startDate.toISOString(),
      rangeDays: parsedDays,
      windowLabel: `${parsedDays}d`,
    };
  }

  return {
    startIso: getMonthStart(),
    rangeDays: null,
    windowLabel: "month",
  };
}

export default router;
