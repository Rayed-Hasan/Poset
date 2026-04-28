// =============================================================================
// Monthly Report Service
// server/services/reports/monthlyReportService.js
// =============================================================================

import { supabaseAdmin } from "../../supabaseClient.js";
import { callLLM } from "../ai/openrouter.js";
import { sendMonthlyReportEmail } from "../email/resend.js";
import { logger } from "../../lib/logger.js";

const PLAN_MODEL_MAP = {
  growth: "openai/gpt-4o-mini",
  scale: "anthropic/claude-3.5-sonnet",
};

function normalizePlan(plan) {
  return plan === "pro" ? "scale" : plan;
}

export function getPreviousMonthKey(referenceDate = new Date()) {
  const date = new Date(referenceDate.getTime());
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function parseMonthWindow(monthKey) {
  const match = /^([0-9]{4})-([0-9]{2})$/.exec(monthKey);
  if (!match) {
    throw new Error(`Invalid month key: ${monthKey}`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);

  if (month < 1 || month > 12) {
    throw new Error(`Invalid month value in key: ${monthKey}`);
  }

  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0));

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

function toPercent(numerator, denominator) {
  if (!denominator) {
    return 0;
  }
  return Math.round((numerator / denominator) * 100);
}

function toFixedNumber(value, digits = 1) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)) : 0;
}

function fallbackNarrative(metrics) {
  return {
    executive_summary:
      `In ${metrics.month_key}, the workspace handled ${metrics.conversations_total} conversations and generated ${metrics.leads_total} leads.`,
    wins: [
      `Resolution rate reached ${metrics.resolution_rate}%`,
      `Hot leads captured: ${metrics.hot_leads}`,
    ],
    risks: [
      "Monitor response latency on high-volume channels.",
      "Audit low-performing intents for missing knowledge coverage.",
    ],
    recommended_actions: [
      "Prioritize follow-up for hot leads within 24 hours.",
      "Improve top 2 weak intents with targeted KB updates.",
      "Review automation failures and close broken rules.",
    ],
    cost_watchouts: [
      "Keep monthly report prompts concise to control token usage.",
      "Use plan-based model routing for predictable AI spend.",
    ],
  };
}

function normalizeReportJson(raw, metrics) {
  if (!raw || typeof raw !== "object") {
    return fallbackNarrative(metrics);
  }

  const toArray = (value, fallback) => {
    if (Array.isArray(value) && value.length > 0) {
      return value.map((item) => String(item));
    }
    return fallback;
  };

  const fallback = fallbackNarrative(metrics);

  return {
    executive_summary:
      typeof raw.executive_summary === "string" && raw.executive_summary.trim().length > 0
        ? raw.executive_summary.trim()
        : fallback.executive_summary,
    wins: toArray(raw.wins, fallback.wins),
    risks: toArray(raw.risks, fallback.risks),
    recommended_actions: toArray(raw.recommended_actions, fallback.recommended_actions),
    cost_watchouts: toArray(raw.cost_watchouts, fallback.cost_watchouts),
  };
}

function markdownList(items) {
  if (!items || items.length === 0) {
    return "- None";
  }
  return items.map((item) => `- ${item}`).join("\n");
}

function buildMarkdownReport({ workspaceName, monthKey, plan, modelName, metrics, reportJson }) {
  return `# Monthly AI Report\n\n` +
    `- Workspace: ${workspaceName}\n` +
    `- Month: ${monthKey}\n` +
    `- Plan: ${plan}\n` +
    `- Model: ${modelName}\n\n` +
    `## Executive Summary\n\n` +
    `${reportJson.executive_summary}\n\n` +
    `## KPI Snapshot\n\n` +
    `| KPI | Value |\n` +
    `| --- | --- |\n` +
    `| Conversations | ${metrics.conversations_total} |\n` +
    `| Resolution Rate | ${metrics.resolution_rate}% |\n` +
    `| Leads | ${metrics.leads_total} |\n` +
    `| Hot Leads | ${metrics.hot_leads} |\n` +
    `| Converted Leads | ${metrics.converted_leads} |\n` +
    `| Lead Conversion Rate | ${metrics.lead_conversion_rate}% |\n` +
    `| Avg Response (sec) | ${metrics.avg_response_seconds} |\n` +
    `| Automation Success Rate | ${metrics.automation_success_rate}% |\n\n` +
    `## Channel Split\n\n` +
    `- Web Widget: ${metrics.channel_split.web_widget}\n` +
    `- WhatsApp: ${metrics.channel_split.whatsapp}\n` +
    `- Instagram: ${metrics.channel_split.instagram}\n\n` +
    `## Top Intents\n\n` +
    (metrics.top_intents.length > 0
      ? metrics.top_intents.map((intent) => `- ${intent.intent}: ${intent.count}`).join("\n")
      : "- No intent data") +
    `\n\n## Wins\n\n${markdownList(reportJson.wins)}\n\n` +
    `## Risks\n\n${markdownList(reportJson.risks)}\n\n` +
    `## Recommended Actions\n\n${markdownList(reportJson.recommended_actions)}\n\n` +
    `## Cost Watchouts\n\n${markdownList(reportJson.cost_watchouts)}\n`;
}

function averageResponseSeconds(messages) {
  if (!Array.isArray(messages) || messages.length < 2) {
    return 0;
  }

  const lastUserByConversation = new Map();
  let totalMs = 0;
  let sampleCount = 0;

  for (const message of messages) {
    if (!message?.conversation_id || !message?.created_at || !message?.role) {
      continue;
    }

    if (message.role === "user") {
      lastUserByConversation.set(
        message.conversation_id,
        new Date(message.created_at).getTime()
      );
      continue;
    }

    if (message.role === "assistant") {
      const previousUserTs = lastUserByConversation.get(message.conversation_id);
      if (!previousUserTs) {
        continue;
      }

      const assistantTs = new Date(message.created_at).getTime();
      const diff = assistantTs - previousUserTs;
      if (Number.isFinite(diff) && diff >= 0) {
        totalMs += diff;
        sampleCount += 1;
      }

      lastUserByConversation.delete(message.conversation_id);
    }
  }

  if (!sampleCount) {
    return 0;
  }

  return toFixedNumber(totalMs / sampleCount / 1000, 1);
}

async function collectMetrics(workspaceId, monthKey, startIso, endIso) {
  const [
    totalConversations,
    resolvedConversations,
    webConversations,
    whatsappConversations,
    instagramConversations,
    totalLeads,
    hotLeads,
    convertedLeads,
    automationRuns,
    automationSuccessRuns,
    intentRowsResult,
    messagesResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .gte("started_at", startIso)
      .lt("started_at", endIso),

    supabaseAdmin
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("status", "resolved")
      .gte("started_at", startIso)
      .lt("started_at", endIso),

    supabaseAdmin
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("channel", "web_widget")
      .gte("started_at", startIso)
      .lt("started_at", endIso),

    supabaseAdmin
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("channel", "whatsapp")
      .gte("started_at", startIso)
      .lt("started_at", endIso),

    supabaseAdmin
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("channel", "instagram")
      .gte("started_at", startIso)
      .lt("started_at", endIso),

    supabaseAdmin
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .gte("created_at", startIso)
      .lt("created_at", endIso),

    supabaseAdmin
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .gte("score", 70)
      .gte("created_at", startIso)
      .lt("created_at", endIso),

    supabaseAdmin
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("status", "converted")
      .gte("created_at", startIso)
      .lt("created_at", endIso),

    supabaseAdmin
      .from("automation_logs")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .gte("created_at", startIso)
      .lt("created_at", endIso),

    supabaseAdmin
      .from("automation_logs")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("status", "success")
      .gte("created_at", startIso)
      .lt("created_at", endIso),

    supabaseAdmin
      .from("messages")
      .select("intent")
      .eq("workspace_id", workspaceId)
      .eq("role", "user")
      .not("intent", "is", null)
      .gte("created_at", startIso)
      .lt("created_at", endIso)
      .limit(2000),

    supabaseAdmin
      .from("messages")
      .select("conversation_id, role, created_at")
      .eq("workspace_id", workspaceId)
      .in("role", ["user", "assistant"])
      .gte("created_at", startIso)
      .lt("created_at", endIso)
      .order("created_at", { ascending: true })
      .limit(4000),
  ]);

  const intentRows = intentRowsResult.data || [];
  const messages = messagesResult.data || [];

  const intentCounts = {};
  for (const row of intentRows) {
    if (!row?.intent) {
      continue;
    }
    intentCounts[row.intent] = (intentCounts[row.intent] || 0) + 1;
  }

  const topIntents = Object.entries(intentCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([intent, count]) => ({ intent, count }));

  const conversationsTotal = totalConversations.count || 0;
  const resolvedTotal = resolvedConversations.count || 0;
  const leadsTotal = totalLeads.count || 0;
  const convertedTotal = convertedLeads.count || 0;

  return {
    month_key: monthKey,
    conversations_total: conversationsTotal,
    conversations_resolved: resolvedTotal,
    resolution_rate: toPercent(resolvedTotal, conversationsTotal),
    leads_total: leadsTotal,
    hot_leads: hotLeads.count || 0,
    converted_leads: convertedTotal,
    lead_conversion_rate: toPercent(convertedTotal, leadsTotal),
    avg_response_seconds: averageResponseSeconds(messages),
    channel_split: {
      web_widget: webConversations.count || 0,
      whatsapp: whatsappConversations.count || 0,
      instagram: instagramConversations.count || 0,
    },
    top_intents: topIntents,
    automation_runs: automationRuns.count || 0,
    automation_success_rate: toPercent(
      automationSuccessRuns.count || 0,
      automationRuns.count || 0
    ),
  };
}

async function fetchAdminRecipients(workspaceId) {
  const { data: admins, error } = await supabaseAdmin
    .from("workspace_members")
    .select("role, users(email)")
    .eq("workspace_id", workspaceId)
    .eq("role", "admin");

  if (error) {
    logger.error(
      {
        workspaceId,
        error: error.message,
      },
      "[monthlyReport] Failed to fetch workspace admins"
    );
    return [];
  }

  return (admins || [])
    .map((row) => row.users?.email)
    .filter((email) => typeof email === "string" && email.length > 0);
}

function buildPromptInput({ workspaceName, monthKey, plan, metrics }) {
  return [
    {
      role: "system",
      content:
        "You are a B2B revenue operations analyst. Return strict JSON only with keys executive_summary, wins, risks, recommended_actions, cost_watchouts. Keep each list concise and practical.",
    },
    {
      role: "user",
      content: JSON.stringify(
        {
          workspace_name: workspaceName,
          month: monthKey,
          plan,
          metrics,
          instructions: {
            tone: "executive, data-grounded, concise",
            max_bullets_per_list: 5,
            include_only_observations_from_metrics: true,
          },
        },
        null,
        2
      ),
    },
  ];
}

function parseReportJson(rawText, metrics) {
  try {
    const parsed = JSON.parse(rawText);
    return normalizeReportJson(parsed, metrics);
  } catch {
    return fallbackNarrative(metrics);
  }
}

export async function generateMonthlyReportForWorkspace({
  workspaceId,
  monthKey,
  force = false,
}) {
  const targetMonth = monthKey || getPreviousMonthKey();
  const { startIso, endIso } = parseMonthWindow(targetMonth);

  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from("workspaces")
    .select("id, name, plan")
    .eq("id", workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new Error(`Workspace not found for report generation (${workspaceId})`);
  }

  const normalizedPlan = normalizePlan(workspace.plan);
  if (normalizedPlan === "starter") {
    throw new Error(`Monthly reports are not enabled for starter plan (${workspaceId})`);
  }

  const modelName = PLAN_MODEL_MAP[normalizedPlan] || PLAN_MODEL_MAP.growth;

  const { data: existingReport } = await supabaseAdmin
    .from("monthly_reports")
    .select("id, status, generated_at, report_json, report_markdown, month_key")
    .eq("workspace_id", workspaceId)
    .eq("month_key", targetMonth)
    .maybeSingle();

  if (existingReport?.status === "completed" && !force) {
    logger.info(
      {
        workspaceId,
        monthKey: targetMonth,
      },
      "[monthlyReport] Existing completed report found, skipping"
    );
    return existingReport;
  }

  const nowIso = new Date().toISOString();

  await supabaseAdmin.from("monthly_reports").upsert(
    {
      workspace_id: workspaceId,
      month_key: targetMonth,
      plan: normalizedPlan,
      model_name: modelName,
      status: "generating",
      updated_at: nowIso,
      error_message: null,
    },
    { onConflict: "workspace_id,month_key" }
  );

  try {
    const metrics = await collectMetrics(workspaceId, targetMonth, startIso, endIso);
    const promptMessages = buildPromptInput({
      workspaceName: workspace.name,
      monthKey: targetMonth,
      plan: normalizedPlan,
      metrics,
    });

    const llmText = await callLLM(promptMessages, {
      model: modelName,
      temperature: 0.2,
      maxTokens: 900,
      jsonMode: true,
      usageContext: {
        workspaceId,
        operation: "monthly_report_generation",
        metadata: {
          month_key: targetMonth,
          plan: normalizedPlan,
        },
      },
    });

    const reportJson = parseReportJson(llmText, metrics);

    const reportMarkdown = buildMarkdownReport({
      workspaceName: workspace.name,
      monthKey: targetMonth,
      plan: normalizedPlan,
      modelName,
      metrics,
      reportJson,
    });

    const { data: saved, error: saveError } = await supabaseAdmin
      .from("monthly_reports")
      .upsert(
        {
          workspace_id: workspaceId,
          month_key: targetMonth,
          plan: normalizedPlan,
          model_name: modelName,
          status: "completed",
          metrics_snapshot: metrics,
          report_json: reportJson,
          report_markdown: reportMarkdown,
          generated_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          error_message: null,
        },
        { onConflict: "workspace_id,month_key" }
      )
      .select()
      .single();

    if (saveError || !saved) {
      throw new Error(`Failed to persist monthly report: ${saveError?.message}`);
    }

    const recipients = await fetchAdminRecipients(workspaceId);

    if (recipients.length > 0) {
      const emailResult = await sendMonthlyReportEmail({
        to: recipients,
        workspaceName: workspace.name,
        monthKey: targetMonth,
        plan: normalizedPlan,
        modelName,
        report: reportJson,
      });

      if (!emailResult?.error && !emailResult?.skipped) {
        await supabaseAdmin
          .from("monthly_reports")
          .update({ email_sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq("id", saved.id);
      }
    }

    logger.info(
      {
        workspaceId,
        monthKey: targetMonth,
        modelName,
      },
      "[monthlyReport] Report generated successfully"
    );

    return saved;
  } catch (err) {
    logger.error(
      {
        workspaceId,
        monthKey: targetMonth,
        error: err.message,
      },
      "[monthlyReport] Report generation failed"
    );

    await supabaseAdmin
      .from("monthly_reports")
      .upsert(
        {
          workspace_id: workspaceId,
          month_key: targetMonth,
          plan: normalizedPlan,
          model_name: modelName,
          status: "failed",
          error_message: err.message,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "workspace_id,month_key" }
      );

    throw err;
  }
}
