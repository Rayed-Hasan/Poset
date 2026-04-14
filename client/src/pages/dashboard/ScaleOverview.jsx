import { Link } from 'react-router-dom';
import {
  useDashboardStats,
  useAutomationStats,
  useMonthlyReports,
} from '../../hooks/useApi';
import {
  Activity,
  TrendingUp,
  Workflow,
  FileBarChart,
  ChevronRight,
  Loader2,
} from 'lucide-react';

export default function ScaleOverview() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: automationStats, isLoading: automationLoading } = useAutomationStats();
  const { data: reports = [], isLoading: reportsLoading } = useMonthlyReports(1);

  const kpis = stats?.kpis || {};
  const latestReport = reports[0] || null;

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-8 rounded-2xl border border-border bg-white p-7 shadow-sm">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-accent-green-text">Scale Command Center</p>
        <h1 className="text-[26px] font-bold tracking-[-0.6px] text-text-primary">
          Enterprise performance at a glance
        </h1>
        <p className="mt-2 max-w-[680px] text-[13px] font-medium text-text-muted">
          Monitor automation reliability, conversion quality, and monthly intelligence outputs from your Scale model tier.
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
