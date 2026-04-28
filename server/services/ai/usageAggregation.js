import { supabaseAdmin } from "../../supabaseClient.js";

const MAX_RANGE_DAYS = 365;
const PAGE_SIZE = 1000;
const MAX_ROWS = 10000;

function parseRangeDays(input) {
  const parsed = Number.parseInt(input, 10);
  if (!Number.isInteger(parsed)) return 30;
  if (parsed < 1) return 1;
  if (parsed > MAX_RANGE_DAYS) return MAX_RANGE_DAYS;
  return parsed;
}

function toSafeNumber(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function ensureAggregateBucket(map, key) {
  if (!map[key]) {
    map[key] = {
      key,
      requests: 0,
      success: 0,
      failed: 0,
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
      estimated_cost_usd: 0,
    };
  }

  return map[key];
}

function applyRowToBucket(bucket, row) {
  const promptTokens = toSafeNumber(row.prompt_tokens);
  const completionTokens = toSafeNumber(row.completion_tokens);
  const totalTokens = toSafeNumber(row.total_tokens);
  const estimatedCost = toSafeNumber(row.estimated_cost_usd);

  bucket.requests += 1;
  if (row.status === "success") {
    bucket.success += 1;
  } else {
    bucket.failed += 1;
  }
  bucket.prompt_tokens += promptTokens;
  bucket.completion_tokens += completionTokens;
  bucket.total_tokens += totalTokens;
  bucket.estimated_cost_usd += estimatedCost;
}

function finalizeBucket(bucket) {
  const successRate = bucket.requests
    ? Math.round((bucket.success / bucket.requests) * 100)
    : 0;

  return {
    ...bucket,
    success_rate: successRate,
    estimated_cost_usd: Number(bucket.estimated_cost_usd.toFixed(6)),
  };
}

async function fetchUsageRows(workspaceId, startIso) {
  const rows = [];

  for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
    const { data, error } = await supabaseAdmin
      .from("llm_usage_events")
      .select(
        "provider, model, operation, status, prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd, created_at"
      )
      .eq("workspace_id", workspaceId)
      .gte("created_at", startIso)
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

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

export async function getWorkspaceLlmUsageSummary({ workspaceId, rangeDays }) {
  const normalizedRangeDays = parseRangeDays(rangeDays);
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - normalizedRangeDays + 1);

  const startIso = startDate.toISOString();
  const rows = await fetchUsageRows(workspaceId, startIso);

  const totals = {
    requests: 0,
    success: 0,
    failed: 0,
    prompt_tokens: 0,
    completion_tokens: 0,
    total_tokens: 0,
    estimated_cost_usd: 0,
  };

  const providerMap = Object.create(null);
  const modelMap = Object.create(null);
  const operationMap = Object.create(null);
  const dailyMap = Object.create(null);

  for (const row of rows) {
    const provider = row.provider || "unknown";
    const model = row.model || "unknown";
    const operation = row.operation || "chat_completion";
    const dayKey = String(row.created_at || "").slice(0, 10) || "unknown";

    totals.requests += 1;
    if (row.status === "success") {
      totals.success += 1;
    } else {
      totals.failed += 1;
    }

    totals.prompt_tokens += toSafeNumber(row.prompt_tokens);
    totals.completion_tokens += toSafeNumber(row.completion_tokens);
    totals.total_tokens += toSafeNumber(row.total_tokens);
    totals.estimated_cost_usd += toSafeNumber(row.estimated_cost_usd);

    const providerBucket = ensureAggregateBucket(providerMap, provider);
    applyRowToBucket(providerBucket, row);

    const modelBucket = ensureAggregateBucket(modelMap, model);
    applyRowToBucket(modelBucket, row);

    const operationBucket = ensureAggregateBucket(operationMap, operation);
    applyRowToBucket(operationBucket, row);

    if (!dailyMap[dayKey]) {
      dailyMap[dayKey] = {
        date: dayKey,
        requests: 0,
        total_tokens: 0,
        estimated_cost_usd: 0,
      };
    }

    dailyMap[dayKey].requests += 1;
    dailyMap[dayKey].total_tokens += toSafeNumber(row.total_tokens);
    dailyMap[dayKey].estimated_cost_usd += toSafeNumber(row.estimated_cost_usd);
  }

  const overallSuccessRate = totals.requests
    ? Math.round((totals.success / totals.requests) * 100)
    : 0;

  return {
    window: {
      range_days: normalizedRangeDays,
      start: startIso,
      end: new Date().toISOString(),
    },
    totals: {
      ...totals,
      success_rate: overallSuccessRate,
      estimated_cost_usd: Number(totals.estimated_cost_usd.toFixed(6)),
    },
    by_provider: Object.values(providerMap)
      .map(finalizeBucket)
      .sort((a, b) => b.requests - a.requests),
    by_model: Object.values(modelMap)
      .map(finalizeBucket)
      .sort((a, b) => b.requests - a.requests),
    by_operation: Object.values(operationMap)
      .map(finalizeBucket)
      .sort((a, b) => b.requests - a.requests),
    daily: Object.values(dailyMap)
      .map((day) => ({
        ...day,
        estimated_cost_usd: Number(day.estimated_cost_usd.toFixed(6)),
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
