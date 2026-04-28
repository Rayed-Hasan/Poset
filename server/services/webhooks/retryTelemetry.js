import { inboundWebhookIngressQueue, inboundWebhookDlqQueue } from "../../workers/queue.js";

const QUEUE_COUNT_FIELDS = ["waiting", "active", "completed", "failed", "delayed", "paused"];

function withDefaultCounts(raw = {}) {
  return {
    waiting: raw.waiting || 0,
    active: raw.active || 0,
    completed: raw.completed || 0,
    failed: raw.failed || 0,
    delayed: raw.delayed || 0,
    paused: raw.paused || 0,
  };
}

function resolveProvider(job) {
  return job?.data?.provider || job?.data?.originalProvider || "unknown";
}

function toAgeSeconds(timestamp, now) {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return 0;
  }

  return Math.max(0, Math.floor((now - timestamp) / 1000));
}

function normalizeJob(job, source, now) {
  const failedOn = Number(job?.failedOn || 0);
  const timestamp = Number(job?.timestamp || failedOn || now);

  return {
    source,
    queue_job_id: String(job?.id || "unknown"),
    provider: resolveProvider(job),
    attempts_made: Number(job?.attemptsMade || 0),
    max_attempts: Number(job?.opts?.attempts || 1),
    age_seconds: toAgeSeconds(timestamp, now),
    queued_at: timestamp ? new Date(timestamp).toISOString() : null,
    failed_at: failedOn ? new Date(failedOn).toISOString() : null,
    error_message:
      job?.failedReason ||
      job?.stacktrace?.[0] ||
      job?.data?.failedMessage ||
      null,
    source_request_id: job?.data?.sourceRequestId || null,
  };
}

function incrementProviderBucket(map, provider, key) {
  if (!map[provider]) {
    map[provider] = {
      failed: 0,
      dlq: 0,
    };
  }

  map[provider][key] += 1;
}

async function getQueueCounts(queue) {
  const raw = await queue.getJobCounts(...QUEUE_COUNT_FIELDS);
  return withDefaultCounts(raw);
}

export async function getInboundRetryDashboardSnapshot({ failedJobLimit = 50 } = {}) {
  const now = Date.now();

  const [ingressCounts, dlqCounts, ingressFailedJobs, dlqJobs] = await Promise.all([
    getQueueCounts(inboundWebhookIngressQueue),
    getQueueCounts(inboundWebhookDlqQueue),
    inboundWebhookIngressQueue.getJobs(["failed"], 0, Math.max(0, failedJobLimit - 1), false),
    inboundWebhookDlqQueue.getJobs(
      ["waiting", "delayed", "active", "completed", "failed"],
      0,
      Math.max(0, failedJobLimit - 1),
      false
    ),
  ]);

  const failedJobs = (ingressFailedJobs || []).map((job) => normalizeJob(job, "ingress_failed", now));
  const dlqEntries = (dlqJobs || []).map((job) => normalizeJob(job, "dlq", now));

  const providerBreakdown = {};
  for (const item of failedJobs) {
    incrementProviderBucket(providerBreakdown, item.provider, "failed");
  }
  for (const item of dlqEntries) {
    incrementProviderBucket(providerBreakdown, item.provider, "dlq");
  }

  const oldestFailedAgeSeconds = failedJobs.reduce(
    (max, item) => Math.max(max, item.age_seconds || 0),
    0
  );

  const averageFailedAttempts = failedJobs.length
    ? Number(
        (
          failedJobs.reduce((sum, item) => sum + (item.attempts_made || 0), 0) /
          failedJobs.length
        ).toFixed(2)
      )
    : 0;

  return {
    generated_at: new Date(now).toISOString(),
    queues: {
      ingress: ingressCounts,
      dlq: dlqCounts,
    },
    summary: {
      failed_jobs: failedJobs.length,
      dlq_jobs: dlqEntries.length,
      oldest_failed_age_seconds: oldestFailedAgeSeconds,
      average_failed_attempts: averageFailedAttempts,
    },
    provider_breakdown: providerBreakdown,
    failed_jobs: failedJobs,
    dlq_jobs: dlqEntries,
  };
}
