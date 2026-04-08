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

      // Run all queries in parallel for speed
      const [
        convoResult,
        resolvedResult,
        leadResult,
        hotLeadResult,
        recentConvosResult,
        recentLeadsResult,
      ] = await Promise.all([
        // Total conversations this month
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .gte("started_at", getMonthStart()),

        // Resolved conversations this month
        supabaseAdmin
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .eq("status", "resolved")
          .gte("started_at", getMonthStart()),

        // Total leads
        supabaseAdmin
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId),

        // Hot leads (score >= 70)
        supabaseAdmin
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", wsId)
          .gte("score", 70),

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
      ]);

      const totalConvos = convoResult.count ?? 0;
      const resolvedConvos = resolvedResult.count ?? 0;
      const resolutionRate =
        totalConvos > 0
          ? Math.round((resolvedConvos / totalConvos) * 100)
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

      return res.status(200).json({
        data: {
          kpis: {
            conversations: totalConvos,
            leads: leadResult.count ?? 0,
            resolution_rate: resolutionRate,
            hot_leads: hotLeadResult.count ?? 0,
            avg_response_time: avgResponseText,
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
// Helpers
// =============================================================================

function getMonthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
}

export default router;
