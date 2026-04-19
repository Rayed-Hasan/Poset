// =============================================================================
// Automation Trigger Service — Central Dispatch
// services/automation/triggerService.js
//
// Evaluates automation rules and enqueues matched actions.
// Used by both message.js (dashboard chat) and webhooks.js (WhatsApp).
// =============================================================================

import { evaluateAndCollectActions } from "./evaluationService.js";
import { actionQueue } from "../../workers/queue.js";
import { logger } from "../../lib/logger.js";
import { emitWebhookEvent } from "../webhookService.js";

/**
 * Dispatches automation triggers after an AI pipeline run.
 *
 * Smart trigger filtering:
 *  - onLeadScoreIncreased  → only fires when score actually changed
 *  - onSalesStageUpdated   → only fires when stage actually changed
 *  - onNewMessage          → always fires
 *
 * @param {Object} params
 * @param {string} params.workspaceId    — Workspace UUID
 * @param {string} params.botId          — Bot UUID
 * @param {Object} params.aiResult       — Output from runAIPipeline()
 * @param {string} params.conversationId — Conversation UUID
 * @param {string} [params.leadId]       — Lead UUID (if known)
 * @param {string} params.message        — Original user message
 * @param {number} [params.previousScore]  — Lead score before this pipeline run
 * @param {string} [params.previousStage]  — Sales stage before this pipeline run
 * @returns {Promise<{triggered: number, enqueued: number}>}
 */
export async function dispatchTriggers(params) {
  const {
    workspaceId,
    botId,
    aiResult,
    conversationId,
    leadId,
    message,
    previousScore = 0,
    previousStage = "awareness",
  } = params;

  if (!workspaceId || !botId || !aiResult) {
    logger.warn("[triggerService] Missing required params, skipping triggers");
    return { triggered: 0, enqueued: 0 };
  }

  const automationContext = {
    lead_score: aiResult.lead_score,
    intent: aiResult.intent,
    message,
    sales_stage: aiResult.sales_stage,
    conversation_id: conversationId,
    lead_id: leadId,
    confidence: aiResult.confidence,
    handoff: aiResult.handoff,
  };

  // Determine which triggers to evaluate based on what actually changed
  const triggersToEvaluate = [];

  // Always evaluate onNewMessage
  triggersToEvaluate.push("onNewMessage");

  // Only evaluate score trigger if score actually increased
  if (aiResult.lead_score > previousScore) {
    triggersToEvaluate.push("onLeadScoreIncreased");
    
    // Emit outbound webhook event for lead scored
    emitWebhookEvent(workspaceId, 'lead_scored', {
      lead_id: leadId,
      previous_score: previousScore,
      new_score: aiResult.lead_score,
      conversation_id: conversationId,
      bot_id: botId,
      intent: aiResult.intent,
      sales_stage: aiResult.sales_stage,
    });
  }

  // Only evaluate stage trigger if stage actually changed
  if (aiResult.sales_stage !== previousStage) {
    triggersToEvaluate.push("onSalesStageUpdated");
  }

  let totalTriggered = 0;
  let totalEnqueued = 0;

  for (const triggerType of triggersToEvaluate) {
    try {
      const matchedActions = await evaluateAndCollectActions({
        workspaceId,
        botId,
        triggerType,
        context: automationContext,
      });

      totalTriggered += matchedActions.length;

      if (matchedActions.length > 0) {
        await Promise.all(
          matchedActions.map((action) =>
            actionQueue.add(
              "run-action",
              {
                workspaceId,
                ruleId: action.ruleId,
                triggerType,
                actionType: action.actionType,
                actionConfig: action.actionConfig,
                context: automationContext,
              },
              {
                attempts: 3,
                backoff: { type: "exponential", delay: 2000 },
                removeOnComplete: 100,
                removeOnFail: 200,
              }
            )
          )
        );

        totalEnqueued += matchedActions.length;

        logger.info(
          {
            workspaceId,
            triggerType,
            matched: matchedActions.length,
          },
          "[triggerService] Actions enqueued"
        );
      }
    } catch (err) {
      // Don't let automation failures crash the main pipeline
      logger.error(
        {
          workspaceId,
          triggerType,
          error: err.message,
        },
        "[triggerService] Trigger evaluation failed"
      );
    }
  }

  return { triggered: totalTriggered, enqueued: totalEnqueued };
}
