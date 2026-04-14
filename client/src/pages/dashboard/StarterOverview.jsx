import { Link } from 'react-router-dom';
import { useDashboardStats, useWorkspace } from '../../hooks/useApi';
import {
  Sparkles,
  ArrowUpRight,
  MessageSquare,
  UserPlus,
  Lock,
  Rocket,
  Loader2,
} from 'lucide-react';

export default function StarterOverview() {
  const { data: stats, isLoading } = useDashboardStats();
  const { data: workspace } = useWorkspace();

  const conversations = stats?.kpis?.conversations ?? 0;
  const leads = stats?.kpis?.leads ?? 0;
  const hotLeads = stats?.kpis?.hot_leads ?? 0;

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-8 rounded-2xl border border-border bg-gradient-to-br from-white to-main/40 p-7">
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
              Growth unlocks workflow automation and monthly AI reports.
            </p>
          </div>

          <Link
            to="/dashboard/billing"
            className="shrink-0 rounded-xl bg-text-primary px-4 py-2.5 text-[12px] font-bold text-shell transition hover:opacity-90"
          >
            Upgrade Plan
          </Link>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3">
        <MetricCard
          icon={MessageSquare}
          title="Conversations"
          value={isLoading ? '...' : conversations.toLocaleString()}
        />
        <MetricCard
          icon={UserPlus}
          title="Leads Captured"
          value={isLoading ? '...' : leads.toLocaleString()}
        />
        <MetricCard
          icon={Rocket}
          title="Hot Leads"
          value={isLoading ? '...' : hotLeads.toLocaleString()}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <LockedFeatureCard
          title="Automation Rules"
          description="Set trigger-based Slack/email/webhook actions when lead score or intent changes."
        />
        <LockedFeatureCard
          title="Monthly AI Reports"
          description="Get executive monthly summaries by model tier, delivered to dashboard and email."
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

function MetricCard({ icon: Icon, title, value }) {
  return (
    <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="mb-2 inline-flex rounded-lg bg-main p-2 text-text-secondary">
        <Icon size={14} />
      </div>
      <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">{title}</p>
      <p className="mt-1 text-[22px] font-bold tracking-tight text-text-primary">{value}</p>
    </div>
  );
}

function LockedFeatureCard({ title, description }) {
  return (
    <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-main px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-text-secondary">
        <Lock size={12} /> Growth or Scale
      </div>
      <h2 className="text-[16px] font-bold text-text-primary">{title}</h2>
      <p className="mt-2 text-[12px] font-medium leading-relaxed text-text-muted">{description}</p>
      <Link
        to="/dashboard/billing"
        className="mt-4 inline-flex items-center gap-1 text-[12px] font-bold text-text-secondary transition hover:text-text-primary"
      >
        View plans <ArrowUpRight size={13} />
      </Link>
    </div>
  );
}
