import { Link } from 'react-router-dom';
import { useDashboardStats, useWorkspace, useRetryHealth, useLlmUsageSummary } from '../../hooks/useApi';
import {
  Sparkles,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Lock,
  Gauge,
  AlertTriangle,
  Loader2,
  ShieldCheck,
  Bot,
} from 'lucide-react';
import ConfigurableAnalyticsGraph from '../../components/dashboard/ConfigurableAnalyticsGraph';

const STARTER_MESSAGE_LIMIT = 1000;

export default function StarterOverview() {
  const { data: stats, isLoading } = useDashboardStats();
  const { data: workspace } = useWorkspace();
  const { data: retryHealth, isLoading: retryLoading } = useRetryHealth(20);
  const { data: llmUsage, isLoading: llmLoading } = useLlmUsageSummary(30);

  const kpis = stats?.kpis || {};
  const retrySummary = retryHealth?.summary || {};
  const llmTotals = llmUsage?.totals || {};

  const usedMessages = workspace?.conversation_count_this_month ?? kpis.conversations ?? 0;
  const usagePercent = Math.min(
    Math.round((usedMessages / STARTER_MESSAGE_LIMIT) * 100),
    100
  );

  const showSoftNudge = usagePercent >= 80 && usagePercent < 100;
  const hardLocked = Boolean(workspace?.is_usage_locked) || usagePercent >= 100;

  const todayTotal = kpis.today_conversations ?? 0;
  const todayOpen = kpis.today_open ?? 0;
  const todayResolved = kpis.today_resolved ?? 0;
  const deflectionRate = kpis.deflection_rate ?? kpis.resolution_rate ?? 0;
  const failedJobs = retrySummary.failed_jobs ?? 0;
  const dlqJobs = retrySummary.dlq_jobs ?? 0;
  const oldestAgeSeconds = retrySummary.oldest_failed_job_age_seconds ?? 0;
  const llmRequests = llmTotals.requests ?? 0;
  const llmCostUsd = Number(llmTotals.estimated_cost_usd ?? 0);

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-8 rounded-2xl border border-border bg-gradient-to-br from-main to-sb p-7">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-accent-amb-bg px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-accent-amb-text">
              <Sparkles size={12} /> Starter Workspace
            </p>
            <h1 className="text-[26px] font-bold tracking-[-0.6px] text-text-primary">
              Keep selling. Unlock deeper automation when ready.
            </h1>
            <p className="mt-2 max-w-[640px] text-[13px] font-medium text-text-muted">
              {workspace?.name || 'Your workspace'} is on Starter. You get core channels, CRM basics, and lead capture.
              Growth unlocks workflow automation, deeper analytics, and monthly AI reports.
            </p>
          </div>

          <Link
            to="/dashboard/billing?upgrade=growth&feature=starter_limit"
            className="shrink-0 rounded-xl bg-text-primary px-4 py-2.5 text-[12px] font-bold text-shell transition hover:opacity-90"
          >
            Upgrade Plan
          </Link>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3">
        <MetricCard
          icon={Gauge}
          title="Message Usage"
          value={isLoading ? '...' : `${usedMessages.toLocaleString()} / ${STARTER_MESSAGE_LIMIT.toLocaleString()}`}
          subtitle={isLoading ? 'Loading usage...' : `${usagePercent}% used this month`}
          progress={usagePercent}
          danger={usagePercent >= 80}
        />
        <MetricCard
          icon={Clock3}
          title="Today's Conversations"
          value={isLoading ? '...' : todayTotal.toLocaleString()}
          subtitle={
            isLoading
              ? 'Loading today stats...'
              : `${todayOpen} open · ${todayResolved} resolved`
          }
        />
        <MetricCard
          icon={CheckCircle2}
          title="AI Deflection"
          value={isLoading ? '...' : `${deflectionRate}%`}
          subtitle="Auto-resolved conversations"
        />
      </div>

      <div className="mb-6">
        <ConfigurableAnalyticsGraph />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Inbound Retry Health</h2>
            <ShieldCheck size={15} className="text-text-muted" />
          </div>

          {retryLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading retry telemetry...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2.5 mb-3">
                <MiniStat label="Failed" value={failedJobs} />
                <MiniStat label="DLQ" value={dlqJobs} tone={dlqJobs > 0 ? 'warning' : 'default'} />
                <MiniStat label="Oldest" value={formatAge(oldestAgeSeconds)} />
              </div>
              <p className="text-[11px] font-medium text-text-muted">
                Queue-first ingestion is active. Retries and dead-letter events are monitored continuously.
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">LLM Usage (30d)</h2>
            <Bot size={15} className="text-text-muted" />
          </div>

          {llmLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading AI usage...
            </div>
          ) : (
            <>
              <p className="text-[22px] font-bold tracking-tight text-text-primary">
                ${llmCostUsd.toFixed(2)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-text-muted">
                {llmRequests.toLocaleString()} requests • {(llmTotals.total_tokens ?? 0).toLocaleString()} tokens
              </p>
              <p className="mt-3 text-[11px] font-medium text-text-muted">
                Model costs are estimated from token usage and pricing tables.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {(showSoftNudge || hardLocked) && (
          <div className="rounded-xl border border-border bg-accent-amb-bg/40 p-5 shadow-sm">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-accent-amb-text">
              <AlertTriangle size={12} />
              {hardLocked ? 'Usage Limit Reached' : 'Approaching Monthly Limit'}
            </div>

            <h2 className="text-[16px] font-bold text-text-primary">
              {hardLocked
                ? `You've reached ${STARTER_MESSAGE_LIMIT.toLocaleString()} messages this month`
                : `You're approaching your limit (${usedMessages.toLocaleString()} / ${STARTER_MESSAGE_LIMIT.toLocaleString()})`}
            </h2>

            <p className="mt-2 text-[12px] font-medium leading-relaxed text-text-muted">
              {hardLocked
                ? 'Upgrade to Growth to keep conversations flowing without interruption.'
                : 'Upgrade before hitting the cap to avoid interruptions in customer conversations.'}
            </p>

            <Link
              to="/dashboard/billing?upgrade=growth&feature=starter_limit"
              className="mt-4 inline-flex items-center gap-1 text-[12px] font-bold text-text-secondary transition hover:text-text-primary"
            >
              Unlock Growth <ArrowUpRight size={13} />
            </Link>
          </div>
        )}

        <LockedFeatureCard
          title="Automation Rules"
          description="Set trigger-based Slack/email/webhook actions when lead score or intent changes."
          feature="automation"
        />
        <LockedFeatureCard
          title="Monthly AI Reports"
          description="Get executive monthly summaries by model tier, delivered to dashboard and email."
          feature="reports"
        />
      </div>

      {isLoading && (
        <div className="mt-6 inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
          <Loader2 size={14} className="animate-spin" /> Refreshing usage metrics...
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, tone = 'default' }) {
  const toneClass = tone === 'warning' ? 'text-accent-amb-text' : 'text-text-primary';

  return (
    <div className="rounded-lg border border-border bg-main/20 px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">{label}</p>
      <p className={`mt-1 text-[14px] font-bold ${toneClass}`}>{value}</p>
    </div>
  );
}

function formatAge(seconds) {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total <= 0) {
    return 'fresh';
  }

  const minutes = Math.floor(total / 60);
  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 48) {
    return `${hours}h`;
  }

  return `${Math.floor(hours / 24)}d`;
}

function MetricCard({ icon: Icon, title, value, subtitle, progress, danger = false }) {
  return (
    <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="mb-2 inline-flex rounded-lg bg-main p-2 text-text-secondary">
        <Icon size={14} />
      </div>
      <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">{title}</p>
      <p className="mt-1 text-[22px] font-bold tracking-tight text-text-primary">{value}</p>
      {subtitle ? <p className="mt-1 text-[11px] font-medium text-text-muted">{subtitle}</p> : null}
      {typeof progress === 'number' ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-main">
          <div
            className={`h-full rounded-full transition-all ${danger ? 'bg-accent-amb-text' : 'bg-text-primary'}`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function LockedFeatureCard({ title, description, feature }) {
  return (
    <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-main px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-text-secondary">
        <Lock size={12} /> Growth or Scale
      </div>
      <h2 className="text-[16px] font-bold text-text-primary">{title}</h2>
      <p className="mt-2 text-[12px] font-medium leading-relaxed text-text-muted">{description}</p>
      <Link
        to={`/dashboard/billing?upgrade=growth&feature=${feature}`}
        className="mt-4 inline-flex items-center gap-1 text-[12px] font-bold text-text-secondary transition hover:text-text-primary"
      >
        View plans <ArrowUpRight size={13} />
      </Link>
    </div>
  );
}
