// =============================================================================
// Dashboard Routes — Aggregated KPIs & Stats
// routes/dashboard.js
// =============================================================================

import { Router } from "express";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace } from "../middleware/auth.js";
import { AppError } from "../middleware/errorHandler.js";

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
      const todayStartIso = getDayStart();

      // Run all queries in parallel for speed
      const [
        convoResult,
        openConvoResult,
        resolvedResult,
        leadResult,
        hotLeadResult,
        convertedLeadResult,
        todayConvoResult,
        todayOpenConvoResult,
        todayResolvedConvoResult,
        webConvoResult,
        whatsappConvoResult,
        instagramConvoResult,
        recentConvosResult,
        recentLeadsResult,
        automationRunsResult,
        automationSuccessResult,
      ] = await Promise.all([
        // Total conversations in selected window
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .gte("started_at", startIso),

        // Open conversations in selected window
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("status", "active")
          .gte("started_at", startIso),

        // Resolved conversations in selected window
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("status", "resolved")
          .gte("started_at", startIso),

        // Total leads in selected window
        supabaseAdmin
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .gte("created_at", startIso),

        // Hot leads (score >= 70) in selected window
        supabaseAdmin
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .gte("score", 70)
          .gte("created_at", startIso),

        // Converted leads in selected window
        supabaseAdmin
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("status", "converted")
          .gte("created_at", startIso),

        // Today's total conversations
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .gte("started_at", todayStartIso),

        // Today's open conversations
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("status", "active")
          .gte("started_at", todayStartIso),

        // Today's resolved conversations
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("status", "resolved")
          .gte("started_at", todayStartIso),

        // Channel split (window)
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("channel", "web_widget")
          .gte("started_at", startIso),

        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("channel", "whatsapp")
          .gte("started_at", startIso),

        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("channel", "instagram")
          .gte("started_at", startIso),

        // Recent active conversations (for Live Inbox widget)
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

        // Recent leads (for sidebar widget)
        supabaseAdmin
          .from("leads")
          .select("id, name, email, channel, status, score, query_summary, created_at")
          .eq("workspace_id", wsId)
          .order("created_at", { ascending: false })
          .limit(5),

        // Automation runs in selected window
        supabaseAdmin
          .from("automation_logs")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .gte("created_at", startIso),

        // Automation success in selected window
        supabaseAdmin
          .from("automation_logs")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("status", "success")
          .gte("created_at", startIso),
      ]);

      const totalConvos = convoResult.count ?? 0;
      const openConvos = openConvoResult.count ?? 0;
      const resolvedConvos = resolvedResult.count ?? 0;
      const resolutionRate =
        totalConvos > 0
          ? Math.round((resolvedConvos / totalConvos) * 100)
          : 0;

      const convertedLeads = convertedLeadResult.count ?? 0;
      const totalLeads = leadResult.count ?? 0;
      const leadConversionRate =
        totalLeads > 0
          ? Math.round((convertedLeads / totalLeads) * 100)
          : 0;

      // Calculate Avg Response Time (last 50 messages)
      const { data: recentMessages } = await supabaseAdmin
        .from("messages")
        .select("created_at, role")
        .eq("workspace_id", wsId)
        .order("created_at", { ascending: false })
        .limit(100);

      let totalResponseTime = 0;
      let responseCount = 0;

      if (recentMessages && recentMessages.length > 1) {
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
      const { data: intentData } = await supabaseAdmin
        .from("messages")
        .select("intent")
        .eq("workspace_id", wsId)
        .eq("role", "user")
        .not("intent", "is", null);

      const intentCounts = (intentData || []).reduce((acc, m) => {
        acc[m.intent] = (acc[m.intent] || 0) + 1;
        return acc;
      }, {});

      const totalIntents = Object.values(intentCounts).reduce((a, b) => a + b, 0);
      const intentBreakdown = Object.entries(intentCounts).map(([lbl, count]) => ({
        lbl: lbl.replace(/_/g, ' '),
        pct: `${Math.round((count / totalIntents) * 100)}%`
      })).sort((a, b) => parseInt(b.pct) - parseInt(a.pct)).slice(0, 4);

      const totalAutomationRuns = automationRunsResult.count ?? 0;
      const automationSuccessRuns = automationSuccessResult.count ?? 0;

      return res.status(200).json({
        data: {
          window: {
            label: windowLabel,
            range_days: rangeDays,
            start: startIso,
          },
          kpis: {
            conversations: totalConvos,
            open_conversations: openConvos,
            resolved_conversations: resolvedConvos,
            today_conversations: todayConvoResult.count ?? 0,
            today_open: todayOpenConvoResult.count ?? 0,
            today_resolved: todayResolvedConvoResult.count ?? 0,
            leads: totalLeads,
            resolution_rate: resolutionRate,
            deflection_rate: resolutionRate,
            csat_score: null,
            hot_leads: hotLeadResult.count ?? 0,
            converted_leads: convertedLeads,
            lead_conversion_rate: leadConversionRate,
            avg_response_time: avgResponseText,
            automation_runs: totalAutomationRuns,
            automation_success_rate: totalAutomationRuns > 0
              ? Math.round((automationSuccessRuns / totalAutomationRuns) * 100)
              : 0,
          },
          channels: {
            web_widget: webConvoResult.count ?? 0,
            whatsapp: whatsappConvoResult.count ?? 0,
            instagram: instagramConvoResult.count ?? 0,
          },
          intent_breakdown: intentBreakdown,
          recent_conversations: recentConvosResult.data ?? [],
          recent_leads: recentLeadsResult.data ?? [],
        },
      });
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

      // Count leads per status stage
      const stages = ["new", "contacted", "qualified", "proposal", "converted", "lost"];

      const stageCounts = await Promise.all(
        stages.map(async (stage) => {
          const { count } = await supabaseAdmin
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", wsId)
            .eq("status", stage)
            .gte("created_at", startIso);

          return { stage, count: count ?? 0 };
        })
      );

      // Total for conversion rate calculation
      const total = stageCounts.reduce((sum, s) => sum + s.count, 0);
      const funnel = stageCounts.map((s) => ({
        ...s,
        percentage: total > 0 ? Math.round((s.count / total) * 100) : 0,
      }));

      // Calculate stage-to-stage conversion rates
      const conversions = [];
      const funnelStages = ["new", "contacted", "qualified", "proposal", "converted"];
      for (let i = 0; i < funnelStages.length - 1; i++) {
        const fromStage = stageCounts.find((s) => s.stage === funnelStages[i]);
        const toStage = stageCounts.find((s) => s.stage === funnelStages[i + 1]);

        conversions.push({
          from: funnelStages[i],
          to: funnelStages[i + 1],
          rate: fromStage?.count > 0
            ? Math.round(((toStage?.count ?? 0) / fromStage.count) * 100)
            : 0,
        });
      }

      return res.status(200).json({
        data: {
          window: {
            label: windowLabel,
            range_days: rangeDays,
            start: startIso,
          },
          funnel,
          conversions,
          total_leads: total,
        },
      });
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

      // Get all bots for this workspace
      const { data: bots, error: botsErr } = await supabaseAdmin
        .from("bots")
        .select("id, name, is_active")
        .eq("workspace_id", wsId)
        .order("created_at", { ascending: true });

      if (botsErr) {
        throw new AppError("Failed to fetch bots.", 500);
      }

      const botMetrics = await Promise.all(
        (bots ?? []).map(async (bot) => {
          const [totalConvos, resolvedConvos, webConvos, waConvos, igConvos, totalLeads, msgCount] =
            await Promise.all([
              // Total conversations
              supabaseAdmin
                .from("conversations")
                .select("id", { count: "exact", head: true })
                .eq("workspace_id", wsId)
                .eq("bot_id", bot.id),

              // Resolved conversations
              supabaseAdmin
                .from("conversations")
                .select("id", { count: "exact", head: true })
                .eq("workspace_id", wsId)
                .eq("bot_id", bot.id)
                .eq("status", "resolved"),

              // Web widget conversations
              supabaseAdmin
                .from("conversations")
                .select("id", { count: "exact", head: true })
                .eq("workspace_id", wsId)
                .eq("bot_id", bot.id)
                .eq("channel", "web_widget"),

              // WhatsApp conversations
              supabaseAdmin
                .from("conversations")
                .select("id", { count: "exact", head: true })
                .eq("workspace_id", wsId)
                .eq("bot_id", bot.id)
                .eq("channel", "whatsapp"),

              // Instagram conversations
              supabaseAdmin
                .from("conversations")
                .select("id", { count: "exact", head: true })
                .eq("workspace_id", wsId)
                .eq("bot_id", bot.id)
                .eq("channel", "instagram"),

              // Leads generated
              supabaseAdmin
                .from("leads")
                .select("id", { count: "exact", head: true })
                .eq("workspace_id", wsId)
                .eq("bot_id", bot.id),

              // Total messages
              supabaseAdmin
                .from("messages")
                .select("id", { count: "exact", head: true })
                .eq("workspace_id", wsId),
            ]);

          const totalConvoCount = totalConvos.count ?? 0;
          const resolvedCount = resolvedConvos.count ?? 0;

          return {
            bot_id: bot.id,
            bot_name: bot.name,
            is_active: bot.is_active,
            total_conversations: totalConvoCount,
            resolution_rate: totalConvoCount > 0
              ? Math.round((resolvedCount / totalConvoCount) * 100)
              : 0,
            channels: {
              web_widget: webConvos.count ?? 0,
              whatsapp: waConvos.count ?? 0,
              instagram: igConvos.count ?? 0,
            },
            leads_generated: totalLeads.count ?? 0,
            avg_messages_per_convo: totalConvoCount > 0
              ? Math.round((msgCount.count ?? 0) / totalConvoCount)
              : 0,
          };
        })
      );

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
// Helpers
// =============================================================================

function getMonthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
}

function getDayStart() {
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
