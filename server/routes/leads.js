// =============================================================================
// Leads Routes — CRM Lead Management
// routes/leads.js
// =============================================================================

import { Router } from "express";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace } from "../middleware/auth.js";
import { attachWorkspacePlan, requirePlanAtLeast } from "../middleware/planGuard.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import { UUIDParamSchema } from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { z } from "zod";
import { logger, getRequestId } from "../lib/logger.js";
import { sanitizePostgrestOrSearch } from "../lib/postgrestFilters.js";
import { cacheFetch } from "../lib/cache.js";

const router = Router();
const requireCrmPlan = requirePlanAtLeast("growth", { featureName: "CRM" });

// =============================================================================
// Query/Body Schemas
// =============================================================================

const LeadListQuery = z.object({
  status: z
    .enum(["new", "contacted", "qualified", "proposal", "converted", "lost"])
    .optional(),
  sort: z.enum(["score", "created_at", "updated_at", "name"]).default("created_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
  channel: z.enum(["web_widget", "whatsapp", "instagram"]).optional(),
  search: z.string().max(255).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const LeadUpdateSchema = z.object({
  name: z.string().min(1).max(255).trim().optional(),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  status: z
    .enum(["new", "contacted", "qualified", "proposal", "converted", "lost"])
    .optional(),
  score: z.number().int().min(0).max(100).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  query_summary: z.string().max(2000).optional(),
});

// =============================================================================
// GET /api/leads — List leads with pagination, search, filter
// =============================================================================
router.get(
  "/",
  verifyJWT,
  requireWorkspace,
  attachWorkspacePlan,
  requireCrmPlan,
  validateQuery(LeadListQuery),
  async (req, res, next) => {
    try {
      const { status, sort, order, channel, search, page, limit } = req.query;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("leads")
        .select(
          "id, workspace_id, bot_id, conversation_id, name, email, phone, channel, query_summary, status, score, tags, opted_out, opted_out_at, created_at, updated_at",
          { count: "exact" }
        )
        .eq("workspace_id", req.workspaceId)
        .order(sort, { ascending: order === "asc" })
        .range(offset, offset + limit - 1);

      if (status) query = query.eq("status", status);
      if (channel) query = query.eq("channel", channel);
      if (search) {
        const safe = sanitizePostgrestOrSearch(search);
        if (safe.length > 0) {
          query = query.or(
            `name.ilike.%${safe}%,email.ilike.%${safe}%,phone.ilike.%${safe}%`
          );
        }
      }

      const { data, error, count } = await query;

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          error: error.message,
        }, "[leads/list] Query failed");
        throw new AppError("Failed to retrieve leads.", 500);
      }

      return res.status(200).json({
        data: data ?? [],
        total: count ?? 0,
        page,
        limit,
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/leads/export — Export leads as CSV
// =============================================================================
router.get(
  "/export",
  verifyJWT,
  requireWorkspace,
  attachWorkspacePlan,
  requireCrmPlan,
  validateQuery(LeadListQuery),
  async (req, res, next) => {
    try {
      const { status, sort, order, channel, search } = req.query;

      let query = supabaseAdmin
        .from("leads")
        .select(
          "id, name, email, phone, channel, query_summary, status, score, tags, created_at, updated_at"
        )
        .eq("workspace_id", req.workspaceId)
        .order(sort, { ascending: order === "asc" });

      if (status) query = query.eq("status", status);
      if (channel) query = query.eq("channel", channel);
      if (search) {
        const safe = sanitizePostgrestOrSearch(search);
        if (safe.length > 0) {
          query = query.or(
            `name.ilike.%${safe}%,email.ilike.%${safe}%,phone.ilike.%${safe}%`
          );
        }
      }

      const { data: leads, error } = await query;

      if (error) {
        throw new AppError("Failed to export leads.", 500);
      }

      // Build CSV
      const headers = [
        "ID", "Name", "Email", "Phone", "Channel", "Status",
        "Score", "Query Summary", "Tags", "Created At", "Updated At",
      ];

      const escapeCSV = (val) => {
        if (val === null || val === undefined) return "";
        const str = String(val);
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const rows = (leads ?? []).map((lead) => [
        lead.id,
        escapeCSV(lead.name),
        escapeCSV(lead.email),
        escapeCSV(lead.phone),
        lead.channel,
        lead.status,
        lead.score,
        escapeCSV(lead.query_summary),
        escapeCSV((lead.tags || []).join("; ")),
        lead.created_at,
        lead.updated_at,
      ]);

      const csv = [
        headers.join(","),
        ...rows.map((row) => row.join(",")),
      ].join("\n");

      const timestamp = new Date().toISOString().split("T")[0];

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="poset_leads_${timestamp}.csv"`);
      return res.status(200).send(csv);
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/leads/pipeline — Kanban-style lead count by status
// =============================================================================
router.get(
  "/pipeline",
  verifyJWT,
  requireWorkspace,
  attachWorkspacePlan,
  requireCrmPlan,
  async (req, res, next) => {
    try {
      const wsId = req.workspaceId;
      const cacheKey = `ws:${wsId}:pipeline`;

      const pipelineData = await cacheFetch(cacheKey, 120, async () => {
          const { data, error } = await supabaseAdmin.rpc('lead_pipeline_stats', {
              p_workspace_id: wsId
          });

          if (error) throw error;
          return data;
      });

      return res.status(200).json({ data: pipelineData });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/leads/:id — Get single lead with conversation history
// =============================================================================
router.get(
  "/:id",
  verifyJWT,
  requireWorkspace,
  attachWorkspacePlan,
  requireCrmPlan,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { data: lead, error } = await supabaseAdmin
        .from("leads")
        .select(
          "id, workspace_id, bot_id, conversation_id, name, email, phone, channel, query_summary, status, score, tags, opted_out, opted_out_at, created_at, updated_at"
        )
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (error || !lead) {
        throw new AppError("Lead not found.", 404, "NOT_FOUND");
      }

      // Get associated conversations
      const { data: conversations } = await supabaseAdmin
        .from("conversations")
        .select("id, channel, status, sales_stage, started_at, last_message_at")
        .eq("lead_id", lead.id)
        .eq("workspace_id", req.workspaceId)
        .order("last_message_at", { ascending: false });

      // Get notes
      const { data: notes } = await supabaseAdmin
        .from("lead_notes")
        .select("id, content, created_at, author_id, users(full_name)")
        .eq("lead_id", lead.id)
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false });

      return res.status(200).json({
        data: {
          ...lead,
          conversations: conversations ?? [],
          notes: notes ?? [],
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/leads/insights — Advanced lead analytics and insights
// =============================================================================
router.get(
  "/insights",
  verifyJWT,
  requireWorkspace,
  attachWorkspacePlan,
  requireCrmPlan,
  async (req, res, next) => {
    try {
      const wsId = req.workspaceId;
      const cacheKey = `ws:${wsId}:lead_insights`;

      const insights = await cacheFetch(cacheKey, 300, async () => {
        // Get lead distribution by status
        const { data: statusDistribution } = await supabaseAdmin
          .from("leads")
          .select("status")
          .eq("workspace_id", wsId);

        const statusCounts = {};
        (statusDistribution || []).forEach(lead => {
          statusCounts[lead.status] = (statusCounts[lead.status] || 0) + 1;
        });

        // Get lead distribution by channel
        const { data: channelDistribution } = await supabaseAdmin
          .from("leads")
          .select("channel")
          .eq("workspace_id", wsId);

        const channelCounts = {};
        (channelDistribution || []).forEach(lead => {
          channelCounts[lead.channel] = (channelCounts[lead.channel] || 0) + 1;
        });

        // Get lead score distribution
        const { data: scoreDistribution } = await supabaseAdmin
          .from("leads")
          .select("score")
          .eq("workspace_id", wsId)
          .gte("score", 0);

        const scoreRanges = {
          high: 0, // 80-100
          medium: 0, // 50-79
          low: 0, // 0-49
        };
        (scoreDistribution || []).forEach(lead => {
          if (lead.score >= 80) scoreRanges.high++;
          else if (lead.score >= 50) scoreRanges.medium++;
          else scoreRanges.low++;
        });

        // Get average lead score
        const { data: avgScore } = await supabaseAdmin
          .from("leads")
          .select("score")
          .eq("workspace_id", wsId);

        const totalScore = (avgScore || []).reduce((sum, lead) => sum + (lead.score || 0), 0);
        const averageScore = avgScore?.length > 0 ? Math.round(totalScore / avgScore.length) : 0;

        // Get conversion rate (leads converted / total leads)
        const totalLeads = (statusDistribution || []).length;
        const convertedLeads = statusCounts.converted || 0;
        const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

        // Get leads created in last 30 days
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const { data: recentLeads } = await supabaseAdmin
          .from("leads")
          .select("created_at, status")
          .eq("workspace_id", wsId)
          .gte("created_at", thirtyDaysAgo.toISOString());

        const leadsByDay = {};
        (recentLeads || []).forEach(lead => {
          const day = lead.created_at.split("T")[0];
          if (!leadsByDay[day]) leadsByDay[day] = { total: 0, converted: 0 };
          leadsByDay[day].total++;
          if (lead.status === "converted") leadsByDay[day].converted++;
        });

        // Get average response time (time from lead creation to first contact)
        const { data: conversations } = await supabaseAdmin
          .from("conversations")
          .select("lead_id, started_at, created_at")
          .eq("workspace_id", wsId)
          .not("lead_id", "is", null);

        let totalResponseTime = 0;
        let responseTimeCount = 0;
        (conversations || []).forEach(conv => {
          if (conv.started_at && conv.created_at) {
            const responseTime = new Date(conv.started_at) - new Date(conv.created_at);
            totalResponseTime += responseTime;
            responseTimeCount++;
          }
        });

        const avgResponseTimeMinutes = responseTimeCount > 0 
          ? Math.round(totalResponseTime / responseTimeCount / 60000) 
          : 0;

        return {
          status_distribution: statusCounts,
          channel_distribution: channelCounts,
          score_ranges: scoreRanges,
          average_score: averageScore,
          conversion_rate: conversionRate,
          total_leads: totalLeads,
          recent_leads_30d: recentLeads?.length || 0,
          leads_by_day: leadsByDay,
          average_response_time_minutes: avgResponseTimeMinutes,
        };
      });

      return res.status(200).json({ data: insights });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/leads/:id/activity — Lead activity timeline with engagement metrics
// =============================================================================
router.get(
  "/:id/activity",
  verifyJWT,
  requireWorkspace,
  attachWorkspacePlan,
  requireCrmPlan,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const leadId = req.params.id;

      // Verify lead belongs to workspace
      const { data: lead, error: leadError } = await supabaseAdmin
        .from("leads")
        .select("id, conversation_id")
        .eq("id", leadId)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (leadError || !lead) {
        throw new AppError("Lead not found.", 404, "NOT_FOUND");
      }

      // Get conversation messages
      const { data: messages } = await supabaseAdmin
        .from("messages")
        .select("id, role, content, created_at, confidence_tier, top_similarity")
        .eq("conversation_id", lead.conversation_id)
        .order("created_at", { ascending: true });

      // Calculate engagement metrics
      const userMessages = (messages || []).filter(m => m.role === "user");
      const aiMessages = (messages || []).filter(m => m.role === "assistant");
      
      const totalMessages = messages?.length || 0;
      const avgConfidence = aiMessages.length > 0 
        ? Math.round(
            aiMessages.reduce((sum, m) => {
              if (m.confidence_tier === "HIGH_CONFIDENCE") return sum + 90;
              if (m.confidence_tier === "MEDIUM_CONFIDENCE") return sum + 60;
              return sum + 30;
            }, 0) / aiMessages.length
          )
        : 0;

      // Calculate response times
      const responseTimes = [];
      for (let i = 0; i < messages?.length - 1; i++) {
        if (messages[i].role === "user" && messages[i + 1].role === "assistant") {
          const responseTime = new Date(messages[i + 1].created_at) - new Date(messages[i].created_at);
          responseTimes.push(responseTime / 1000); // in seconds
        }
      }

      const avgResponseTime = responseTimes.length > 0
        ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
        : 0;

      // Get lead notes as activity
      const { data: notes } = await supabaseAdmin
        .from("lead_notes")
        .select("id, content, created_at, author_id, users(full_name)")
        .eq("lead_id", leadId)
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false });

      // Combine timeline
      const timeline = [];
      
      (messages || []).forEach(msg => {
        timeline.push({
          type: "message",
          role: msg.role,
          content: msg.content,
          created_at: msg.created_at,
          confidence_tier: msg.confidence_tier,
          top_similarity: msg.top_similarity,
        });
      });

      (notes || []).forEach(note => {
        timeline.push({
          type: "note",
          content: note.content,
          created_at: note.created_at,
          author: note.users?.full_name || "Unknown",
        });
      });

      timeline.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      return res.status(200).json({
        data: {
          lead_id: leadId,
          engagement_metrics: {
            total_messages: totalMessages,
            user_messages: userMessages.length,
            ai_messages: aiMessages.length,
            avg_confidence_score: avgConfidence,
            avg_response_time_seconds: avgResponseTime,
            conversation_length_days: messages?.length > 0 
              ? Math.ceil((new Date(messages[messages.length - 1].created_at) - new Date(messages[0].created_at)) / 86400000)
              : 0,
          },
          timeline: timeline.slice(0, 50), // Limit to last 50 activities
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PATCH /api/leads/:id — Update lead
// =============================================================================
router.patch(
  "/:id",
  verifyJWT,
  requireWorkspace,
  attachWorkspacePlan,
  requireCrmPlan,
  validateParams(UUIDParamSchema),
  validateBody(LeadUpdateSchema),
  async (req, res, next) => {
    try {
      const updates = { ...req.body, updated_at: new Date().toISOString() };

      const { data: lead, error } = await supabaseAdmin
        .from("leads")
        .update(updates)
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .select()
        .single();

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          leadId: req.params.id,
          error: error.message,
        }, "[leads/update] Update failed");
        throw new AppError("Failed to update lead.", 500);
      }

      if (!lead) {
        throw new AppError("Lead not found.", 404, "NOT_FOUND");
      }

      return res.status(200).json({ data: lead });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
