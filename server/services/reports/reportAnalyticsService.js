// =============================================================================
// Monthly Report Analytics Helper
// server/services/reports/reportAnalyticsService.js
// =============================================================================

import { supabaseAdmin } from "../../supabaseClient.js";

const FUNNEL_STAGES = ["new", "contacted", "qualified", "proposal", "converted", "lost"];
const PAGE_SIZE = 1000;
const MAX_ROWS = 50000;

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

function createBucketKeys(startIso, endIso) {
  const keys = [];
  const cursor = new Date(startIso);
  const end = new Date(endIso);

  while (cursor < end) {
    keys.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return keys;
}

function formatBucketLabel(dateKey) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

async function fetchPagedRows(getPage) {
  const rows = [];

  for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
    const { data, error } = await getPage(offset, PAGE_SIZE);

    if (error) {
      throw error;
    }

    const batch = data || [];
    rows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
  }

  return rows;
}

function buildSeries(bucketKeys, buckets) {
  return bucketKeys.map((dateKey) => ({
    date: dateKey,
    label: formatBucketLabel(dateKey),
    value: buckets.get(dateKey) || 0,
  }));
}

export async function getMonthlyReportAnalytics({ workspaceId, monthKey }) {
  const { data: report, error: reportError } = await supabaseAdmin
    .from("monthly_reports")
    .select("metrics_snapshot, status")
    .eq("workspace_id", workspaceId)
    .eq("month_key", monthKey)
    .maybeSingle();

  if (reportError) {
    throw reportError;
  }

  if (!report) {
    throw new Error("Monthly report not found.");
  }

  const { startIso, endIso } = parseMonthWindow(monthKey);
  const bucketKeys = createBucketKeys(startIso, endIso);

  const conversationBuckets = new Map(bucketKeys.map((key) => [key, 0]));
  const leadBuckets = new Map(bucketKeys.map((key) => [key, 0]));

  const funnelCounts = FUNNEL_STAGES.reduce((acc, stage) => {
    acc[stage] = 0;
    return acc;
  }, {});

  const channelCounts = {
    web_widget: 0,
    whatsapp: 0,
    instagram: 0,
  };

  const [conversations, leads] = await Promise.all([
    fetchPagedRows((offset, pageSize) =>
      supabaseAdmin
        .from("conversations")
        .select("started_at, channel")
        .eq("workspace_id", workspaceId)
        .gte("started_at", startIso)
        .lt("started_at", endIso)
        .order("started_at", { ascending: true })
        .range(offset, offset + pageSize - 1)
    ),
    fetchPagedRows((offset, pageSize) =>
      supabaseAdmin
        .from("leads")
        .select("created_at, status")
        .eq("workspace_id", workspaceId)
        .gte("created_at", startIso)
        .lt("created_at", endIso)
        .order("created_at", { ascending: true })
        .range(offset, offset + pageSize - 1)
    ),
  ]);

  for (const row of conversations || []) {
    const dateKey = row?.started_at?.slice(0, 10);
    if (dateKey && conversationBuckets.has(dateKey)) {
      conversationBuckets.set(dateKey, (conversationBuckets.get(dateKey) || 0) + 1);
    }

    if (row?.channel && channelCounts[row.channel] !== undefined) {
      channelCounts[row.channel] += 1;
    }
  }

  for (const row of leads || []) {
    const dateKey = row?.created_at?.slice(0, 10);
    if (dateKey && leadBuckets.has(dateKey)) {
      leadBuckets.set(dateKey, (leadBuckets.get(dateKey) || 0) + 1);
    }

    const stage = String(row?.status || "").toLowerCase();
    if (funnelCounts[stage] !== undefined) {
      funnelCounts[stage] += 1;
    }
  }

  const metricsSnapshot = report.metrics_snapshot || {};
  const snapshotChannels = metricsSnapshot.channel_split;
  const snapshotIntents = metricsSnapshot.top_intents;

  const channels = snapshotChannels && typeof snapshotChannels === "object"
    ? {
        web_widget: Number(snapshotChannels.web_widget) || 0,
        whatsapp: Number(snapshotChannels.whatsapp) || 0,
        instagram: Number(snapshotChannels.instagram) || 0,
      }
    : channelCounts;

  const topIntents = Array.isArray(snapshotIntents)
    ? snapshotIntents.map((intent) => ({
        intent: String(intent?.intent || "Unknown"),
        count: Number(intent?.count) || 0,
      }))
    : [];

  return {
    month_key: monthKey,
    status: report.status,
    window: {
      start: startIso,
      end: endIso,
      days: bucketKeys.length,
    },
    series: {
      conversations: buildSeries(bucketKeys, conversationBuckets),
      leads: buildSeries(bucketKeys, leadBuckets),
    },
    channels,
    funnel: {
      stages: FUNNEL_STAGES.map((stage) => ({
        stage,
        count: funnelCounts[stage] || 0,
      })),
      total: leads.length || 0,
    },
    top_intents: topIntents,
  };
}
