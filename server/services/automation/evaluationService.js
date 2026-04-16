import { supabaseAdmin } from "../../supabaseClient.js";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../lib/logger.js";

const SUPPORTED_OPERATORS = new Set([
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "contains",
  "in",
]);

const WORKFLOW_NODE_ROLES = new Set(["trigger", "condition", "action"]);

/**
 * Evaluates a single rule condition against an event context.
 * @param {{field: string, operator: string, value: any}} condition
 * @param {Record<string, any>} context
 * @returns {boolean}
 */
export function evaluateCondition(condition, context) {
  const { field, operator, value } = condition;
  if (!field || !operator) return false;
  if (!SUPPORTED_OPERATORS.has(operator)) return false;

  const left = context[field];

  if (operator === "eq") return left === value;
  if (operator === "neq") return left !== value;
  if (operator === "gt") return Number(left) > Number(value);
  if (operator === "gte") return Number(left) >= Number(value);
  if (operator === "lt") return Number(left) < Number(value);
  if (operator === "lte") return Number(left) <= Number(value);
  if (operator === "contains") return String(left ?? "").toLowerCase().includes(String(value ?? "").toLowerCase());
  if (operator === "in") return Array.isArray(value) && value.includes(left);

  // c8 ignore next 1
  return false;
}

/**
 * Evaluates all conditions of a rule.
 * @param {{logic?: "and"|"or", conditions?: Array<{field:string,operator:string,value:any}>}} ruleCondition
 * @param {Record<string, any>} context
 * @returns {boolean}
 */
export function evaluateRule(ruleCondition, context) {
  const logic = ruleCondition?.logic === "or" ? "or" : "and";
  const conditions = Array.isArray(ruleCondition?.conditions) ? ruleCondition.conditions : [];
  if (conditions.length === 0) return false;

  if (logic === "or") {
    return conditions.some((item) => evaluateCondition(item, context));
  }
  return conditions.every((item) => evaluateCondition(item, context));
}

function resolveWorkflowGraph(actionConfig) {
  const workflowGraph = actionConfig?.workflow_graph;

  if (!workflowGraph || typeof workflowGraph !== "object") {
    return null;
  }

  if (!Array.isArray(workflowGraph.nodes) || !Array.isArray(workflowGraph.edges)) {
    return null;
  }

  return workflowGraph;
}

function getNodeRole(node) {
  const role = node?.data?.nodeRole;
  return WORKFLOW_NODE_ROLES.has(role) ? role : null;
}

function normalizeNodeCondition(conditionNode) {
  const raw = conditionNode?.data?.condition;

  if (!raw || typeof raw !== "object") {
    return null;
  }

  if (!raw.field || !raw.operator) {
    return null;
  }

  return {
    field: raw.field,
    operator: raw.operator,
    value: raw.value,
  };
}

function collectWorkflowActionsForTrigger({ workflowGraph, triggerType, context, fallbackActionType }) {
  if (!workflowGraph) {
    return null;
  }

  const nodesById = new Map();
  const adjacency = new Map();

  for (const node of workflowGraph.nodes) {
    if (!node?.id) continue;
    nodesById.set(node.id, node);
  }

  for (const edge of workflowGraph.edges) {
    if (!edge?.source || !edge?.target) continue;
    if (!nodesById.has(edge.source) || !nodesById.has(edge.target)) continue;

    const currentTargets = adjacency.get(edge.source) || [];
    currentTargets.push(edge.target);
    adjacency.set(edge.source, currentTargets);
  }

  const triggerNodeIds = workflowGraph.nodes
    .filter((node) => getNodeRole(node) === "trigger")
    .filter((node) => node?.data?.triggerType === triggerType)
    .map((node) => node.id);

  if (triggerNodeIds.length === 0) {
    return [];
  }

  const queue = [...triggerNodeIds];
  const visitedTransitions = new Set();
  const collectedActions = new Map();

  while (queue.length > 0) {
    const currentId = queue.shift();
    const targets = adjacency.get(currentId) || [];

    for (const targetId of targets) {
      const transitionKey = `${currentId}->${targetId}`;
      if (visitedTransitions.has(transitionKey)) {
        continue;
      }

      visitedTransitions.add(transitionKey);

      const node = nodesById.get(targetId);
      const role = getNodeRole(node);

      if (role === "condition") {
        const condition = normalizeNodeCondition(node);
        if (condition && evaluateCondition(condition, context)) {
          queue.push(targetId);
        }
        continue;
      }

      if (role === "action") {
        const actionType = typeof node?.data?.actionType === "string"
          ? node.data.actionType
          : fallbackActionType;
        const actionConfig =
          node?.data?.actionConfig && typeof node.data.actionConfig === "object"
            ? node.data.actionConfig
            : {};

        if (actionType) {
          collectedActions.set(targetId, {
            actionType,
            actionConfig,
            graphNodeId: targetId,
          });
        }
        continue;
      }

      if (role === "trigger") {
        if (node?.data?.triggerType === triggerType) {
          queue.push(targetId);
        }
        continue;
      }

      queue.push(targetId);
    }
  }

  return Array.from(collectedActions.values());
}

/**
 * Finds active matching rules and enqueues configured actions.
 * @param {{workspaceId:string, botId:string, triggerType:string, context:Record<string, any>}} params
 * @returns {Promise<Array<{ruleId:string, actionType:string, actionConfig:Record<string, any>}>>}
 */
export async function evaluateAndCollectActions(params) {
  const { workspaceId, botId, triggerType, context } = params;
  if (!workspaceId || !botId || !triggerType) {
    throw new AppError("Missing automation evaluation context.", 400);
  }

  const { data: rules, error } = await supabaseAdmin
    .from("rules")
    .select("id, condition, action_type, action_config")
    .eq("workspace_id", workspaceId)
    .eq("bot_id", botId)
    .eq("trigger_type", triggerType)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    logger.error({ error: error.message, workspaceId, botId, triggerType }, "[automation/evaluate] Failed fetching rules");
    throw new AppError("Failed to evaluate automation rules.", 500);
  }

  const matches = [];
  for (const rule of rules ?? []) {
    const workflowGraph = resolveWorkflowGraph(rule.action_config);
    const graphActions = collectWorkflowActionsForTrigger({
      workflowGraph,
      triggerType,
      context,
      fallbackActionType: rule.action_type,
    });

    if (graphActions !== null) {
      for (const graphAction of graphActions) {
        matches.push({
          ruleId: rule.id,
          actionType: graphAction.actionType,
          actionConfig: graphAction.actionConfig || {},
          graphNodeId: graphAction.graphNodeId,
        });
      }
      continue;
    }

    const matched = evaluateRule(rule.condition, context);
    if (matched) {
      matches.push({
        ruleId: rule.id,
        actionType: rule.action_type,
        actionConfig: rule.action_config || {},
      });
    }
  }
  return matches;
}
