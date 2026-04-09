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
