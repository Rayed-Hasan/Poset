import { Link } from 'react-router-dom';
import {
  useDashboardStats,
  useAutomationStats,
  useMonthlyReports,
  useWorkspace,
  useIntegrations,
  useBotPerformance,
  useFunnelAnalytics,
  useRetryHealth,
  useLlmUsageSummary,
} from '../../hooks/useApi';
import {
  Activity,
  TrendingUp,
  Workflow,
  FileBarChart,
  ChevronRight,
  Loader2,
  Layers3,
  IndianRupee,
  Gauge,
  ShieldCheck,
  Bot,
} from 'lucide-react';
import ConfigurableAnalyticsGraph from '../../components/dashboard/ConfigurableAnalyticsGraph';

export default function ScaleOverview() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats(90);
  const { data: automationStats, isLoading: automationLoading } = useAutomationStats();
  const { data: reports = [], isLoading: reportsLoading } = useMonthlyReports(1);
  const { data: workspace } = useWorkspace();
  const { data: integrations = [], isLoading: integrationsLoading } = useIntegrations();
  const { data: botPerformance = [], isLoading: botPerfLoading } = useBotPerformance();
  const { data: funnel, isLoading: funnelLoading } = useFunnelAnalytics(90);
  const { data: retryHealth, isLoading: retryLoading } = useRetryHealth(50);
  const { data: llmUsage, isLoading: llmLoading } = useLlmUsageSummary(30);

  const kpis = stats?.kpis || {};
  const retrySummary = retryHealth?.summary || {};
  const llmTotals = llmUsage?.totals || {};
  const latestReport = reports[0] || null;

  const connectedMessagingAccounts = integrations.filter(
    (integration) => integration.status === 'connected' && (
      integration.channel === 'whatsapp' ||
      integration.channel === 'instagram' ||
      integration.type === 'instagram'
    )
  );

  const activeBotCount = botPerformance.filter((bot) => bot.is_active).length;
  const totalAccounts = connectedMessagingAccounts.length;

  const funnelStages = funnel?.funnel || [];
  const totalLeads = funnel?.total_leads ?? 0;
  const convertedLeads = funnelStages.find((stage) => stage.stage === 'converted')?.count ?? 0;
  const conversionRatio = totalLeads > 0 ? convertedLeads / totalLeads : 0;
  const attributedConversations = Math.round((kpis.conversations ?? 0) * conversionRatio);

  const assumedAov = Number(workspace?.settings?.analytics?.average_order_value_inr) || 2500;
  const attributedRevenue = convertedLeads * assumedAov;

  const apiCalls = Number(workspace?.api_calls_this_month) || (automationStats?.executions?.total ?? 0);
  const apiQuota = Number(workspace?.api_calls_quota) || 100000;
  const apiUsagePercent = Math.min(Math.round((apiCalls / apiQuota) * 100), 100);

  const providerBreakdown = (llmUsage?.by_provider || []).slice(0, 2);
  const llmCostUsd = Number(llmTotals.estimated_cost_usd ?? 0);

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-8 rounded-2xl border border-border bg-white p-7 shadow-sm">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-accent-green-text">Scale Command Center</p>
        <h1 className="text-[26px] font-bold tracking-[-0.6px] text-text-primary">
          Enterprise performance at a glance
        </h1>
        <p className="mt-2 max-w-[680px] text-[13px] font-medium text-text-muted">
          Monitor cross-account reliability, revenue impact, API load, and monthly intelligence from one control surface.
        </p>
      </div>

      <div className="mb-6 grid grid-cols-4 gap-3">
        <ScaleKpiCard
          icon={Activity}
          label="Conversations"
          value={statsLoading ? '...' : (kpis.conversations ?? 0).toLocaleString()}
        />
        <ScaleKpiCard
          icon={TrendingUp}
          label="Resolution Rate"
          value={statsLoading ? '...' : `${kpis.resolution_rate ?? 0}%`}
        />
        <ScaleKpiCard
          icon={Workflow}
          label="Automation Success"
          value={automationLoading ? '...' : `${automationStats?.executions?.success_rate ?? 0}%`}
        />
        <ScaleKpiCard
          icon={FileBarChart}
          label="Hot Leads"
          value={statsLoading ? '...' : (kpis.hot_leads ?? 0).toLocaleString()}
        />
      </div>

      <div className="mb-6">
        <ConfigurableAnalyticsGraph />
      </div>

      <div className="mb-4 grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Multi-Account Rollup</h2>
            <Layers3 size={15} className="text-text-muted" />
          </div>

          {(integrationsLoading || botPerfLoading) ? (
            <div className="inline-flex items-center gap-2 text-[11px] font-bold text-text-muted">
              <Loader2 size={13} className="animate-spin" /> Updating account graph
            </div>
          ) : (
            <div className="space-y-2.5 text-[12px] font-medium text-text-secondary">
              <ScaleStatRow label="Connected WhatsApp/Instagram Accounts" value={totalAccounts} />
              <ScaleStatRow label="Active Bots" value={activeBotCount} />
              <ScaleStatRow label="Total Conversations (90d)" value={(kpis.conversations ?? 0).toLocaleString()} />
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Revenue Attribution</h2>
            <IndianRupee size={15} className="text-text-muted" />
          </div>

          {funnelLoading || statsLoading ? (
            <div className="inline-flex items-center gap-2 text-[11px] font-bold text-text-muted">
              <Loader2 size={13} className="animate-spin" /> Calculating attribution
            </div>
          ) : (
            <>
              <div className="space-y-2.5 text-[12px] font-medium text-text-secondary">
                <ScaleStatRow label="Converted Leads" value={convertedLeads} />
                <ScaleStatRow label="Attributed Conversations" value={attributedConversations} />
                <ScaleStatRow
                  label="Attributed Revenue (INR)"
                  value={`₹${attributedRevenue.toLocaleString()}`}
                />
              </div>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-text-muted">
                Based on converted lead ratio across the 90-day funnel.
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">API Usage</h2>
            <Gauge size={15} className="text-text-muted" />
          </div>

          <p className="text-[22px] font-bold tracking-tight text-text-primary">
            {apiCalls.toLocaleString()} / {apiQuota.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] font-medium text-text-muted">calls this month</p>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-main">
            <div
              className="h-full rounded-full bg-text-primary transition-all"
              style={{ width: `${apiUsagePercent}%` }}
            />
          </div>
          <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-text-muted">
            {apiUsagePercent}% of quota consumed
          </p>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Inbound Retry Dashboard</h2>
            <ShieldCheck size={15} className="text-text-muted" />
          </div>

          {retryLoading ? (
            <div className="inline-flex items-center gap-2 text-[11px] font-bold text-text-muted">
              <Loader2 size={13} className="animate-spin" /> Loading retry diagnostics
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2.5">
              <ScaleStatRow label="Failed" value={retrySummary.failed_jobs ?? 0} />
              <ScaleStatRow label="DLQ" value={retrySummary.dlq_jobs ?? 0} />
              <ScaleStatRow label="Avg Attempts" value={retrySummary.average_failed_attempts ?? 0} />
              <ScaleStatRow label="Oldest" value={formatAge(retrySummary.oldest_failed_job_age_seconds ?? 0)} />
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">LLM Spend Breakdown</h2>
            <Bot size={15} className="text-text-muted" />
          </div>

          {llmLoading ? (
            <div className="inline-flex items-center gap-2 text-[11px] font-bold text-text-muted">
              <Loader2 size={13} className="animate-spin" /> Loading AI spend
            </div>
          ) : (
            <>
              <p className="text-[22px] font-bold tracking-tight text-text-primary">${llmCostUsd.toFixed(2)}</p>
              <p className="mt-1 text-[11px] font-medium text-text-muted">
                {(llmTotals.requests ?? 0).toLocaleString()} requests • {(llmTotals.total_tokens ?? 0).toLocaleString()} tokens
              </p>

              <div className="mt-3 space-y-2">
                {providerBreakdown.length === 0 ? (
                  <p className="text-[11px] font-medium text-text-muted">No provider usage recorded yet.</p>
                ) : (
                  providerBreakdown.map((provider) => (
                    <div key={provider.provider} className="flex items-center justify-between rounded-lg bg-main/30 px-3 py-2">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-text-muted">
                        {provider.provider}
                      </span>
                      <span className="text-[12px] font-bold text-text-primary">
                        ${(Number(provider.estimated_cost_usd ?? 0)).toFixed(2)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[1.2fr_1fr] gap-4">
        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Automation Reliability</h2>
            <Link to="/dashboard/auto" className="text-[11px] font-bold text-text-secondary hover:text-text-primary">
              Open Automation
            </Link>
          </div>

          <div className="space-y-3">
            <ScaleStatRow
              label="Active Rules"
              value={automationLoading ? '...' : automationStats?.rules?.active ?? 0}
            />
            <ScaleStatRow
              label="Total Runs"
              value={automationLoading ? '...' : automationStats?.executions?.total ?? 0}
            />
            <ScaleStatRow
              label="Failed Runs"
              value={automationLoading ? '...' : automationStats?.executions?.failed ?? 0}
            />
          </div>

          {(statsLoading || automationLoading) && (
            <div className="mt-4 inline-flex items-center gap-2 text-[11px] font-bold text-text-muted">
              <Loader2 size={13} className="animate-spin" /> Updating telemetry
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-text-primary">Monthly AI Report</h2>
            <Link
              to="/dashboard/reports"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-text-secondary hover:text-text-primary"
            >
              Open Reports <ChevronRight size={13} />
            </Link>
          </div>

          {reportsLoading ? (
            <div className="inline-flex items-center gap-2 text-[11px] font-bold text-text-muted">
              <Loader2 size={13} className="animate-spin" /> Loading report metadata
            </div>
          ) : latestReport ? (
            <>
              <p className="text-[12px] font-bold uppercase tracking-widest text-text-muted">Latest Month</p>
              <p className="mt-1 text-[20px] font-bold text-text-primary">{latestReport.month_key}</p>
              <p className="mt-2 text-[12px] font-medium text-text-muted">
                Status: <span className="font-bold text-text-secondary">{latestReport.status}</span>
              </p>
              <p className="mt-1 text-[12px] font-medium text-text-muted">
                Model: <span className="font-bold text-text-secondary">{latestReport.model_name}</span>
              </p>
            </>
          ) : (
            <p className="text-[12px] font-medium text-text-muted">
              No monthly report has been generated yet.
            </p>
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

function ScaleKpiCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="mb-2 inline-flex rounded-lg bg-main p-2 text-text-secondary">
        <Icon size={14} />
      </div>
      <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">{label}</p>
      <p className="mt-1 text-[22px] font-bold tracking-tight text-text-primary">{value}</p>
    </div>
  );
}

function ScaleStatRow({ label, value }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-main/30 px-3 py-2">
      <span className="text-[12px] font-medium text-text-secondary">{label}</span>
      <span className="text-[13px] font-bold text-text-primary">{value}</span>
    </div>
  );
}
