import { Link } from 'react-router-dom';
import {
  useDashboardStats,
  useFunnelAnalytics,
  useIntegrations,
  useBotPerformance,
  useRetryHealth,
  useLlmUsageSummary,
} from '../../hooks/useApi';
import {
  Smile,
  ShieldCheck,
  Clock3,
  MessageCircle,
  ArrowUpRight,
  Loader2,
  GitBranch,
  Bot,
} from 'lucide-react';
import ConfigurableAnalyticsGraph from '../../components/dashboard/ConfigurableAnalyticsGraph';

export default function GrowthOverview() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats(90);
  const { data: funnel, isLoading: funnelLoading } = useFunnelAnalytics(90);
  const { data: integrations = [], isLoading: integrationsLoading } = useIntegrations();
  const { data: botPerformance = [], isLoading: perfLoading } = useBotPerformance();
  const { data: retryHealth, isLoading: retryLoading } = useRetryHealth(30);
  const { data: llmUsage, isLoading: llmLoading } = useLlmUsageSummary(30);

  const kpis = stats?.kpis || {};
  const retrySummary = retryHealth?.summary || {};
  const llmTotals = llmUsage?.totals || {};
  const csatScore = kpis.csat_score != null ? `${kpis.csat_score}%` : '—';
  const deflectionRate = `${kpis.deflection_rate ?? kpis.resolution_rate ?? 0}%`;
  const resolutionTime = kpis.avg_response_time || '—';

  const perfByBotId = new Map(
    (botPerformance || []).map((item) => [item.bot_id, item])
  );

  const whatsappIntegrations = integrations.filter(
    (integration) => integration.channel === 'whatsapp' && integration.status === 'connected'
  );

  const whatsappRows = whatsappIntegrations.map((integration) => {
    const perf = perfByBotId.get(integration.bot_id);
    return {
      id: integration.id,
      number: integration.meta_phone_number_id || 'Unknown Number',
      monthlyVolume: perf?.channels?.whatsapp ?? 0,
    };
  });

  const totalWaVolume = whatsappRows.reduce((sum, row) => sum + row.monthlyVolume, 0);

  const funnelStages = funnel?.funnel || [];
  const stageCount = (stage) => funnelStages.find((item) => item.stage === stage)?.count ?? 0;

  const leadsCaptured = funnel?.total_leads ?? 0;
  const leadsQualified = stageCount('qualified');
  const leadsConverted = stageCount('converted');

  const qualifiedRate = leadsCaptured > 0
    ? Math.round((leadsQualified / leadsCaptured) * 100)
    : 0;
  const convertedRate = leadsCaptured > 0
    ? Math.round((leadsConverted / leadsCaptured) * 100)
    : 0;
  const llmCostUsd = Number(llmTotals.estimated_cost_usd ?? 0);
  const topProvider = llmUsage?.by_provider?.[0]?.provider || 'n/a';

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-8 rounded-2xl border border-border bg-white p-7 shadow-sm">
        <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-accent-green-bg px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-accent-green-text">
          <ShieldCheck size={12} /> Growth Operations View
        </p>
        <h1 className="text-[26px] font-bold tracking-[-0.6px] text-text-primary">
          Is your support engine actually performing?
        </h1>
        <p className="mt-2 max-w-[720px] text-[13px] font-medium text-text-muted">
          Growth workspaces focus on outcomes, not limits. This view tracks quality, speed, and funnel conversion across the last 90 days.
        </p>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3">
        <KpiCard
          icon={Smile}
          title="CSAT Score"
          value={statsLoading ? '...' : csatScore}
          subtitle="Customer rating signal"
        />
        <KpiCard
          icon={ShieldCheck}
          title="Deflection Rate"
          value={statsLoading ? '...' : deflectionRate}
          subtitle="AI-resolved conversations"
        />
        <KpiCard
          icon={Clock3}
          title="Resolution Time"
          value={statsLoading ? '...' : resolutionTime}
          subtitle="Average response latency"
        />
      </div>

      <div className="mb-6">
        <ConfigurableAnalyticsGraph />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Inbound Reliability</h2>
            <ShieldCheck size={15} className="text-text-muted" />
          </div>

          {retryLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading queue health...
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              <FunnelMetric label="Failed Jobs" value={retrySummary.failed_jobs ?? 0} />
              <FunnelMetric label="DLQ" value={retrySummary.dlq_jobs ?? 0} />
              <FunnelMetric
                label="Oldest Retry"
                value={formatAge(retrySummary.oldest_failed_job_age_seconds ?? 0)}
              />
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">AI Spend Monitor</h2>
            <Bot size={15} className="text-text-muted" />
          </div>

          {llmLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading usage summary...
            </div>
          ) : (
            <>
              <p className="text-[22px] font-bold tracking-tight text-text-primary">${llmCostUsd.toFixed(2)}</p>
              <p className="mt-1 text-[11px] font-medium text-text-muted">
                {(llmTotals.requests ?? 0).toLocaleString()} requests • {(llmTotals.total_tokens ?? 0).toLocaleString()} tokens
              </p>
              <p className="mt-3 text-[11px] font-medium text-text-muted">
                Dominant provider: <span className="font-bold text-text-secondary">{topProvider}</span>
              </p>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Active WhatsApp Numbers</h2>
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-widest">
              {whatsappRows.length} Connected
            </span>
          </div>

          {integrationsLoading || perfLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading number volume...
            </div>
          ) : whatsappRows.length === 0 ? (
            <div className="rounded-lg border border-border bg-main/20 p-4 text-[12px] font-medium text-text-muted">
              No active WhatsApp numbers connected yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {whatsappRows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-main/20 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-lg bg-accent-green-bg p-2 text-accent-green-text">
                      <MessageCircle size={14} />
                    </div>
                    <div>
                      <p className="text-[12px] font-bold text-text-primary">{row.number}</p>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">This month</p>
                    </div>
                  </div>
                  <p className="text-[13px] font-bold text-text-primary">
                    {row.monthlyVolume.toLocaleString()} msgs
                  </p>
                </div>
              ))}

              <div className="mt-2 rounded-lg bg-shell px-3 py-2 text-[11px] font-bold text-text-secondary">
                Total WhatsApp volume: {totalWaVolume.toLocaleString()} messages
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Lead Funnel Summary</h2>
            <Link
              to="/dashboard/crm"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-text-secondary hover:text-text-primary"
            >
              Open CRM <ArrowUpRight size={13} />
            </Link>
          </div>

          {funnelLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading funnel...
            </div>
          ) : (
            <>
              <div className="mb-4 grid grid-cols-3 gap-2.5">
                <FunnelMetric label="Captured" value={leadsCaptured} />
                <FunnelMetric label="Qualified" value={leadsQualified} />
                <FunnelMetric label="Converted" value={leadsConverted} />
              </div>

              <div className="space-y-3">
                <RateBar label="Qualified Rate" value={qualifiedRate} />
                <RateBar label="Conversion Rate" value={convertedRate} />
              </div>

              <div className="mt-4 rounded-lg border border-border bg-main/20 p-3.5">
                <p className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-text-muted">
                  <GitBranch size={12} /> Conversion Path
                </p>
                <p className="text-[12px] font-medium text-text-secondary">
                    Leads captured to qualified to converted over the last 90 days.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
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

function KpiCard({ icon: Icon, title, value, subtitle }) {
  return (
    <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="mb-2 inline-flex rounded-lg bg-main p-2 text-text-secondary">
        <Icon size={14} />
      </div>
      <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">{title}</p>
      <p className="mt-1 text-[22px] font-bold tracking-tight text-text-primary">{value}</p>
      <p className="mt-1 text-[11px] font-medium text-text-muted">{subtitle}</p>
    </div>
  );
}

function FunnelMetric({ label, value }) {
  return (
    <div className="rounded-lg border border-border bg-main/20 p-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">{label}</p>
      <p className="mt-1 text-[18px] font-bold text-text-primary">{value.toLocaleString()}</p>
    </div>
  );
}

function RateBar({ label, value }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-text-secondary">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-main">
        <div className="h-full rounded-full bg-text-primary transition-all" style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
    </div>
  );
}
