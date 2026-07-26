// =============================================================================
// Automation Routes — Rules CRUD + Logs API
// routes/automation.js
//
// Full REST API for managing automation rules and viewing execution logs.
// All endpoints require JWT auth + workspace scope.
// =============================================================================

import { Router } from "express";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { requirePlanAtLeast, normalizePlan } from "../middleware/planGuard.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import { UUIDParamSchema } from "../schemas/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { z } from "zod";
import { logger, getRequestId } from "../lib/logger.js";
import { logAuditEvent } from "../services/automation/auditService.js";
import { PLAN_LIMITS } from "./billing.js";

const router = Router();
const requireAutomationPlan = requirePlanAtLeast("growth", {
  featureName: "Automation",
});

const TRIGGER_TYPES = ["onLeadScoreIncreased", "onSalesStageUpdated", "onNewMessage"];
const ACTION_TYPES = ["slack", "email", "webhook"];

const TriggerTypeSchema = z.enum(TRIGGER_TYPES);
const ActionTypeSchema = z.enum(ACTION_TYPES);

function ensureWebhookActionAccess(req, actionType) {
  if (actionType !== "webhook") {
    return;
  }

  const plan = normalizePlan(req.workspacePlan || "starter");
  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.starter;

  if (!limits.webhooks_access) {
    throw new AppError(
      "Webhook automation actions are available on the Scale plan.",
      403,
      "PLAN_UPGRADE_REQUIRED"
    );
  }
}

/**
 * Check if workspace can create more workflows based on plan limits
 */
async function ensureWorkflowCapacity(workspaceId, plan) {
  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.starter;
  
  // If unlimited (null) or no limit, allow
  if (limits.workflows === null || limits.workflows === undefined) {
    return;
  }
  
  // If limit is 0, block
  if (limits.workflows === 0) {
    throw new AppError(
      "Workflows are not available on your current plan. Upgrade to Growth or Scale to use automation.",
      403,
      "PLAN_LIMIT_REACHED"
    );
  }
  
  // Count active workflows
  const { count } = await supabaseAdmin
    .from("rules")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("is_active", true);
  
  const activeCount = count ?? 0;
  
  if (activeCount >= limits.workflows) {
    throw new AppError(
      `You have reached your plan's workflow limit (${limits.workflows}). Upgrade to Scale for unlimited workflows.`,
      403,
      "WORKFLOW_LIMIT_REACHED"
    );
  }
}

// =============================================================================
// Validation Schemas
// =============================================================================

const ConditionItemSchema = z.object({
  field: z.string().min(1).max(100),
  operator: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "contains", "in"]),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]),
});

const RuleConditionSchema = z.object({
  logic: z.enum(["and", "or"]).default("and"),
  conditions: z.array(ConditionItemSchema).min(1).max(10),
});

const ActionConfigSchema = z.record(z.unknown()).default({});

const WorkflowNodeSchema = z
  .object({
    id: z.string().min(1).max(200),
    data: z
      .object({
        nodeRole: z.enum(["trigger", "condition", "action"]),
        triggerType: TriggerTypeSchema.optional(),
        condition: ConditionItemSchema.optional(),
        actionType: ActionTypeSchema.optional(),
        actionConfig: z.record(z.unknown()).optional(),
      })
      .passthrough(),
  })
  .passthrough();

const WorkflowEdgeSchema = z
  .object({
    source: z.string().min(1).max(200),
    target: z.string().min(1).max(200),
  })
  .passthrough();

const WorkflowGraphSchema = z
  .object({
    version: z.number().int().min(1).default(1),
    nodes: z.array(WorkflowNodeSchema).min(1).max(250),
    edges: z.array(WorkflowEdgeSchema).max(500).default([]),
  })
  .superRefine((graph, ctx) => {
    const triggerNodes = graph.nodes.filter((node) => node?.data?.nodeRole === "trigger");

    if (triggerNodes.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Workflow graph must include exactly one trigger node.",
        path: ["nodes"],
      });
    }

    const nodeIds = new Set(graph.nodes.map((node) => node.id));
    for (const edge of graph.edges) {
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Workflow edge source/target must reference existing nodes.",
          path: ["edges"],
        });
        break;
      }
    }
  });

const CreateRuleSchema = z.object({
  bot_id: z.string().uuid("Invalid bot_id format"),
  name: z.string().min(1, "Rule name is required").max(255).trim(),
  trigger_type: TriggerTypeSchema,
  condition: RuleConditionSchema,
  action_type: ActionTypeSchema,
  action_config: ActionConfigSchema,
  workflow_graph: WorkflowGraphSchema.optional(),
  is_active: z.boolean().default(true),
});

const UpdateRuleSchema = z.object({
  name: z.string().min(1).max(255).trim().optional(),
  trigger_type: TriggerTypeSchema.optional(),
  condition: RuleConditionSchema.optional(),
  action_type: ActionTypeSchema.optional(),
  action_config: ActionConfigSchema.optional(),
  workflow_graph: WorkflowGraphSchema.optional(),
  is_active: z.boolean().optional(),
});

const RuleListQuery = z.object({
  trigger_type: TriggerTypeSchema.optional(),
  action_type: ActionTypeSchema.optional(),
  is_active: z.enum(["true", "false"]).optional(),
  bot_id: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const LogListQuery = z.object({
  rule_id: z.string().uuid().optional(),
  action_type: ActionTypeSchema.optional(),
  status: z.enum(["success", "failed"]).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

function deriveAutomationShapeFromGraph(workflowGraph) {
  if (!workflowGraph) {
    return { triggerType: null, actionType: null };
  }

  const triggerNode = workflowGraph.nodes.find((node) => node?.data?.nodeRole === "trigger");
  const firstActionNode = workflowGraph.nodes.find((node) => node?.data?.nodeRole === "action");

  const triggerType = triggerNode?.data?.triggerType;
  const actionType = firstActionNode?.data?.actionType;

  return {
    triggerType: TriggerTypeSchema.safeParse(triggerType).success ? triggerType : null,
    actionType: ActionTypeSchema.safeParse(actionType).success ? actionType : null,
  };
}

function mergeActionConfig(actionConfig, workflowGraph) {
  if (!workflowGraph) {
    return actionConfig;
  }

  return {
    ...(actionConfig || {}),
    workflow_graph: workflowGraph,
  };
}

// =============================================================================
// GET /api/automation/rules — List automation rules
// =============================================================================
router.get(
  "/rules",
  verifyJWT,
  requireWorkspace,
  requireAutomationPlan,
  validateQuery(RuleListQuery),
  async (req, res, next) => {
    try {
      const { trigger_type, action_type, is_active, bot_id, page, limit } = req.query;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("rules")
        .select("id, workspace_id, bot_id, name, trigger_type, condition, action_type, action_config, is_active, created_at, updated_at", { count: "exact" })
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (trigger_type) query = query.eq("trigger_type", trigger_type);
      if (action_type) query = query.eq("action_type", action_type);
      if (is_active !== undefined) query = query.eq("is_active", is_active === "true");
      if (bot_id) query = query.eq("bot_id", bot_id);

      const { data, error, count } = await query;

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          error: error.message,
        }, "[automation/rules] List query failed");
        throw new AppError("Failed to retrieve rules.", 500);
      }

      const normalizedRules = (data ?? []).map((rule) => ({
        ...rule,
        trigger: rule.trigger_type,
      }));

      return res.status(200).json({
        data: normalizedRules,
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
// POST /api/automation/rules — Create a new automation rule
// =============================================================================
router.post(
  "/rules",
  verifyJWT,
  requireWorkspace,
  requireAutomationPlan,
  requireRole("admin"),
  validateBody(CreateRuleSchema),
  async (req, res, next) => {
    try {
      const {
        bot_id,
        name,
        trigger_type,
        condition,
        action_type,
        action_config,
        workflow_graph,
        is_active,
      } = req.body;

      // Verify bot exists in this workspace
      const { data: bot, error: botError } = await supabaseAdmin
        .from("bots")
        .select("id")
        .eq("id", bot_id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (botError || !bot) {
        throw new AppError("Bot not found in this workspace.", 404, "BOT_NOT_FOUND");
      }

      // Check workflow capacity if activating
      if (is_active) {
        await ensureWorkflowCapacity(req.workspaceId, req.workspacePlan);
      }

      const derived = deriveAutomationShapeFromGraph(workflow_graph);
      const resolvedTriggerType = derived.triggerType || trigger_type;
      const resolvedActionType = derived.actionType || action_type;

      if (derived.triggerType && derived.triggerType !== trigger_type) {
        throw new AppError(
          "workflow_graph trigger does not match trigger_type payload.",
          400,
          "WORKFLOW_GRAPH_INVALID"
        );
      }

      if (derived.actionType && derived.actionType !== action_type) {
        throw new AppError(
          "workflow_graph action does not match action_type payload.",
          400,
          "WORKFLOW_GRAPH_INVALID"
        );
      }

      ensureWebhookActionAccess(req, resolvedActionType);

      const { data: rule, error } = await supabaseAdmin
        .from("rules")
        .insert({
          workspace_id: req.workspaceId,
          bot_id,
          name,
          trigger_type: resolvedTriggerType,
          condition,
          action_type: resolvedActionType,
          action_config: mergeActionConfig(action_config, workflow_graph),
          is_active,
        })
        .select()
        .single();

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          error: error.message,
        }, "[automation/rules] Create failed");
        throw new AppError("Failed to create rule.", 500);
      }

      // Audit log
      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "rule.created",
        resourceType: "rule",
        resourceId: rule.id,
        metadata: { name, trigger_type: resolvedTriggerType, action_type: resolvedActionType },
        ipAddress: req.ip,
      });

      logger.info({
        requestId: getRequestId(req),
        ruleId: rule.id,
        name,
      }, "[automation/rules] Rule created");

      return res.status(201).json({ data: rule });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/automation/rules/:id — Get single rule
// =============================================================================
router.get(
  "/rules/:id",
  verifyJWT,
  requireWorkspace,
  requireAutomationPlan,
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { data: rule, error } = await supabaseAdmin
        .from("rules")
        .select("*")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (error || !rule) {
        throw new AppError("Rule not found.", 404, "NOT_FOUND");
      }

      // Get execution stats for this rule
      const { count: totalRuns } = await supabaseAdmin
        .from("automation_logs")
        .select("id", { count: "exact", head: true })
        .eq("rule_id", req.params.id)
        .eq("workspace_id", req.workspaceId);

      const { count: successRuns } = await supabaseAdmin
        .from("automation_logs")
        .select("id", { count: "exact", head: true })
        .eq("rule_id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .eq("status", "success");

      const { data: recentLogs } = await supabaseAdmin
        .from("automation_logs")
        .select("id, trigger_type, action_type, status, error_message, created_at")
        .eq("rule_id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false })
        .limit(10);

      return res.status(200).json({
        data: {
          ...rule,
          stats: {
            total_runs: totalRuns ?? 0,
            success_runs: successRuns ?? 0,
            failure_runs: (totalRuns ?? 0) - (successRuns ?? 0),
            success_rate: totalRuns > 0 ? Math.round(((successRuns ?? 0) / totalRuns) * 100) : 0,
          },
          recent_logs: recentLogs ?? [],
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PATCH /api/automation/rules/:id — Update rule
// =============================================================================
router.patch(
  "/rules/:id",
  verifyJWT,
  requireWorkspace,
  requireAutomationPlan,
  requireRole("admin"),
  validateParams(UUIDParamSchema),
  validateBody(UpdateRuleSchema),
  async (req, res, next) => {
    try {
      const { data: existing, error: existingError } = await supabaseAdmin
        .from("rules")
        .select("id, action_type, trigger_type, action_config")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (existingError || !existing) {
        throw new AppError("Rule not found.", 404, "NOT_FOUND");
      }

      const graphSource = req.body.workflow_graph
        ? req.body.workflow_graph
        : existing.action_config?.workflow_graph;
      const derived = deriveAutomationShapeFromGraph(graphSource);

      if (derived.triggerType && req.body.trigger_type && derived.triggerType !== req.body.trigger_type) {
        throw new AppError(
          "workflow_graph trigger does not match trigger_type payload.",
          400,
          "WORKFLOW_GRAPH_INVALID"
        );
      }

      if (derived.actionType && req.body.action_type && derived.actionType !== req.body.action_type) {
        throw new AppError(
          "workflow_graph action does not match action_type payload.",
          400,
          "WORKFLOW_GRAPH_INVALID"
        );
      }

      const nextActionType =
        derived.actionType || req.body.action_type || existing.action_type;
      ensureWebhookActionAccess(req, nextActionType);

      const nextTriggerType =
        derived.triggerType || req.body.trigger_type || existing.trigger_type;

      const nextActionConfig = req.body.workflow_graph
        ? mergeActionConfig(req.body.action_config ?? existing.action_config, req.body.workflow_graph)
        : req.body.action_config;

      const updates = {
        ...req.body,
        trigger_type: nextTriggerType,
        action_type: nextActionType,
        ...(nextActionConfig ? { action_config: nextActionConfig } : {}),
        updated_at: new Date().toISOString(),
      };

      delete updates.workflow_graph;

      const { data: rule, error } = await supabaseAdmin
        .from("rules")
        .update(updates)
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .select()
        .single();

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          ruleId: req.params.id,
          error: error.message,
        }, "[automation/rules] Update failed");
        throw new AppError("Failed to update rule.", 500);
      }

      if (!rule) {
        throw new AppError("Rule not found.", 404, "NOT_FOUND");
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "rule.updated",
        resourceType: "rule",
        resourceId: rule.id,
        metadata: { updates: Object.keys(req.body) },
        ipAddress: req.ip,
      });

      return res.status(200).json({ data: rule });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PATCH /api/automation/rules/:id/toggle — Toggle active/inactive
// =============================================================================
router.patch(
  "/rules/:id/toggle",
  verifyJWT,
  requireWorkspace,
  requireAutomationPlan,
  requireRole("admin"),
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      // Get current state
      const { data: existing, error: fetchErr } = await supabaseAdmin
        .from("rules")
        .select("id, is_active")
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .single();

      if (fetchErr || !existing) {
        throw new AppError("Rule not found.", 404, "NOT_FOUND");
      }

      const newState = !existing.is_active;

      // Check workflow capacity if activating
      if (newState) {
        await ensureWorkflowCapacity(req.workspaceId, req.workspacePlan);
      }

      const { data: rule, error } = await supabaseAdmin
        .from("rules")
        .update({ is_active: newState, updated_at: new Date().toISOString() })
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .select()
        .single();

      if (error) {
        throw new AppError("Failed to toggle rule.", 500);
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: newState ? "rule.activated" : "rule.deactivated",
        resourceType: "rule",
        resourceId: rule.id,
        metadata: { is_active: newState },
        ipAddress: req.ip,
      });

      logger.info({
        requestId: getRequestId(req),
        ruleId: rule.id,
        is_active: newState,
      }, "[automation/rules] Rule toggled");

      return res.status(200).json({ data: rule });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// DELETE /api/automation/rules/:id — Delete rule
// =============================================================================
router.delete(
  "/rules/:id",
  verifyJWT,
  requireWorkspace,
  requireAutomationPlan,
  requireRole("admin"),
  validateParams(UUIDParamSchema),
  async (req, res, next) => {
    try {
      const { data: rule, error } = await supabaseAdmin
        .from("rules")
        .delete()
        .eq("id", req.params.id)
        .eq("workspace_id", req.workspaceId)
        .select("id, name")
        .single();

      if (error || !rule) {
        throw new AppError("Rule not found.", 404, "NOT_FOUND");
      }

      await logAuditEvent({
        workspaceId: req.workspaceId,
        userId: req.user.id,
        action: "rule.deleted",
        resourceType: "rule",
        resourceId: rule.id,
        metadata: { name: rule.name },
        ipAddress: req.ip,
      });

      logger.info({
        requestId: getRequestId(req),
        ruleId: rule.id,
      }, "[automation/rules] Rule deleted");

      return res.status(200).json({ message: "Rule deleted.", id: rule.id });
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// GET /api/automation/logs — List automation execution logs
// =============================================================================
router.get(
  "/logs",
  verifyJWT,
  requireWorkspace,
  requireAutomationPlan,
  validateQuery(LogListQuery),
  async (req, res, next) => {
    try {
      const { rule_id, action_type, status, from, to, page, limit } = req.query;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("automation_logs")
        .select(
          "id, rule_id, trigger_type, action_type, payload, status, error_message, created_at, rules(name)",
          { count: "exact" }
        )
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (rule_id) query = query.eq("rule_id", rule_id);
      if (action_type) query = query.eq("action_type", action_type);
      if (status) query = query.eq("status", status);
      if (from) query = query.gte("created_at", from);
      if (to) query = query.lte("created_at", to);

      const { data, error, count } = await query;

      if (error) {
        logger.error({
          requestId: getRequestId(req),
          error: error.message,
        }, "[automation/logs] Query failed");
        throw new AppError("Failed to retrieve automation logs.", 500);
      }

      const normalizedLogs = (data ?? []).map((log) => ({
        ...log,
        trigger: log.trigger_type,
        rule_name: log.rules?.name ?? null,
      }));

      return res.status(200).json({
        data: normalizedLogs,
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
// GET /api/automation/stats — Automation summary metrics
// =============================================================================
router.get(
  "/stats",
  verifyJWT,
  requireWorkspace,
  requireAutomationPlan,
  async (req, res, next) => {
    try {
      const wsId = req.workspaceId;

      const [
        totalRulesResult,
        activeRulesResult,
        totalRunsResult,
        successRunsResult,
        failedRunsResult,
        slackRunsResult,
        emailRunsResult,
        webhookRunsResult,
        recentLogsResult,
      ] = await Promise.all([
        supabaseAdmin.from("rules").select("id", { count: "exact", head: true }).eq("workspace_id", wsId),
        supabaseAdmin.from("rules").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("is_active", true),
        supabaseAdmin.from("automation_logs").select("id", { count: "exact", head: true }).eq("workspace_id", wsId),
        supabaseAdmin.from("automation_logs").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("status", "success"),
        supabaseAdmin.from("automation_logs").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("status", "failed"),
        supabaseAdmin.from("automation_logs").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("action_type", "slack"),
        supabaseAdmin.from("automation_logs").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("action_type", "email"),
        supabaseAdmin.from("automation_logs").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("action_type", "webhook"),
        supabaseAdmin
          .from("automation_logs")
          .select("id, trigger_type, action_type, status, created_at")
          .eq("workspace_id", wsId)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      const totalRuns = totalRunsResult.count ?? 0;
      const successRuns = successRunsResult.count ?? 0;

      return res.status(200).json({
        data: {
          rules: {
            total: totalRulesResult.count ?? 0,
            active: activeRulesResult.count ?? 0,
          },
          executions: {
            total: totalRuns,
            success: successRuns,
            failed: failedRunsResult.count ?? 0,
            success_rate: totalRuns > 0 ? Math.round((successRuns / totalRuns) * 100) : 0,
          },
          by_action: {
            slack: slackRunsResult.count ?? 0,
            email: emailRunsResult.count ?? 0,
            webhook: webhookRunsResult.count ?? 0,
          },
          recent_logs: recentLogsResult.data ?? [],
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
