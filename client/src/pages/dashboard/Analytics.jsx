import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useDashboardStats, useFunnelAnalytics, useAiConfidence } from '../../hooks/useApi';
import {
  BarChart3,
  Lock,
  TrendingUp,
  Clock3,
  ShieldCheck,
  Smile,
  ArrowUpRight,
  Download,
} from 'lucide-react';
import { jsPDF } from 'jspdf';

function normalizePlan(plan) {
  if (plan === 'pro') {
    return 'scale';
  }
  return plan || 'starter';
}

export default function Analytics() {
  const workspace = useAuthStore((state) => state.workspace);
  const plan = normalizePlan(workspace?.plan);

  const rangeDays = plan === 'starter' ? 7 : 90;
  const hasGrowthPlus = plan === 'growth' || plan === 'scale';
  const confidencePeriod = rangeDays === 7 ? '7d' : rangeDays >= 90 ? '90d' : '30d';

  const { data: stats, isLoading: statsLoading } = useDashboardStats(rangeDays);
  const { data: funnel, isLoading: funnelLoading } = useFunnelAnalytics(rangeDays);
  const { data: aiConfidence, isLoading: confidenceLoading } = useAiConfidence(confidencePeriod);

  const kpis = stats?.kpis || {};
  const channels = stats?.channels || {};

  const csatDisplay = kpis.csat_score != null ? `${kpis.csat_score}%` : '—';
  const deflectionValue = aiConfidence?.deflection_rate ?? kpis.deflection_rate ?? kpis.resolution_rate ?? 0;
  const deflectionDisplay = `${deflectionValue}%`;

  const funnelStages = funnel?.funnel || [];
  const stageCount = (stage) => funnelStages.find((item) => item.stage === stage)?.count ?? 0;

  const leadsCaptured = funnel?.total_leads ?? 0;
  const leadsQualified = stageCount('qualified');
  const leadsConverted = stageCount('converted');

  const conversionRate = leadsCaptured > 0
    ? Math.round((leadsConverted / leadsCaptured) * 100)
    : 0;

  const channelRows = [
    { label: 'Web Widget', value: channels.web_widget ?? 0 },
    { label: 'WhatsApp', value: channels.whatsapp ?? 0 },
    { label: 'Instagram', value: channels.instagram ?? 0 },
  ];

  const totalChannelConversations = channelRows.reduce((sum, row) => sum + row.value, 0);

  const handleExportPDF = () => {
    const doc = new jsPDF();
    
    // Title
    doc.setFontSize(20);
    doc.text('poset Analytics Report', 20, 20);
    
    doc.setFontSize(10);
    doc.text(`Workspace: ${workspace?.name || 'N/A'}`, 20, 30);
    doc.text(`Plan: ${plan}`, 20, 36);
    doc.text(`Data Window: Last ${rangeDays} days`, 20, 42);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 48);
    
    // KPIs
    doc.setFontSize(14);
    doc.text('Key Performance Indicators', 20, 60);
    
    doc.setFontSize(10);
    const kpiData = [
      ['Conversations', (kpis.conversations ?? 0).toLocaleString()],
      ['Deflection Rate', deflectionDisplay],
      ['Avg Response Time', kpis.avg_response_time || '—'],
      ['CSAT Score', csatDisplay],
      ['Total Leads', (kpis.leads ?? 0).toLocaleString()],
      ['Converted Leads', (kpis.converted_leads ?? 0).toLocaleString()],
      ['Lead Conversion Rate', `${kpis.lead_conversion_rate ?? 0}%`],
      ['AI Assisted Conversions', (kpis.ai_assisted_conversions ?? 0).toLocaleString()],
      ['AI Assist Rate', `${kpis.ai_assist_rate ?? 0}%`],
    ];
    
    let yPos = 70;
    kpiData.forEach(([label, value]) => {
      doc.text(`${label}:`, 20, yPos);
      doc.text(value, 80, yPos);
      yPos += 7;
    });
    
    // Channel Split
    yPos += 10;
    doc.setFontSize(14);
    doc.text('Channel Distribution', 20, yPos);
    yPos += 10;
    
    doc.setFontSize(10);
    channelRows.forEach((row) => {
      const pct = totalChannelConversations > 0
        ? Math.round((row.value / totalChannelConversations) * 100)
        : 0;
      doc.text(`${row.label}:`, 20, yPos);
      doc.text(`${row.value.toLocaleString()} (${pct}%)`, 80, yPos);
      yPos += 7;
    });
    
    // Lead Funnel
    yPos += 10;
    doc.setFontSize(14);
    doc.text('Lead Funnel', 20, yPos);
    yPos += 10;
    
    doc.setFontSize(10);
    const funnelData = [
      ['Captured', leadsCaptured],
      ['Qualified', leadsQualified],
      ['Converted', leadsConverted],
    ];
    
    funnelData.forEach(([label, value]) => {
      doc.text(`${label}:`, 20, yPos);
      doc.text(value.toLocaleString(), 80, yPos);
      yPos += 7;
    });
    
    doc.text(`Conversion Rate: ${conversionRate}%`, 20, yPos + 5);
    
    doc.save(`poset-analytics-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-7 rounded-2xl border border-border bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-main px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-text-secondary">
              <BarChart3 size={12} /> Analytics
            </p>
            <h1 className="text-[24px] font-bold tracking-[-0.6px] text-text-primary">Performance Analytics</h1>
            <p className="mt-2 text-[13px] font-medium text-text-muted">
              Plan tier: <span className="font-bold text-text-secondary">{plan}</span> · Data window:{' '}
              <span className="font-bold text-text-secondary">last {rangeDays} days</span>
            </p>
          </div>
          <button
            onClick={handleExportPDF}
            disabled={statsLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-main px-3 py-2 text-[11px] font-bold text-text-primary hover:bg-main/70 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download size={13} /> Export PDF
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-4 gap-3">
        <AnalyticsCard
          icon={TrendingUp}
          label="Conversations"
          value={statsLoading ? '...' : (kpis.conversations ?? 0).toLocaleString()}
        />
        <AnalyticsCard
          icon={ShieldCheck}
          label="Deflection"
          value={statsLoading || confidenceLoading ? '...' : deflectionDisplay}
        />
        <AnalyticsCard
          icon={Clock3}
          label="Resolution Time"
          value={statsLoading ? '...' : (kpis.avg_response_time || '—')}
        />
        <AnalyticsCard
          icon={Smile}
          label="CSAT"
          value={statsLoading ? '...' : csatDisplay}
          note={hasGrowthPlus ? 'Growth/Scale signal' : 'Unlock richer quality signals on Growth'}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-[15px] font-bold text-text-primary">Channel Split</h2>

          {statsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div key={item}>
                  <div className="mb-1.5 flex items-center justify-between">
                    <div className="h-3 w-24 animate-pulse rounded bg-main" />
                    <div className="h-3 w-16 animate-pulse rounded bg-main/80" />
                  </div>
                  <div className="h-1.5 animate-pulse rounded-full bg-main" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {channelRows.map((row) => {
                const pct = totalChannelConversations > 0
                  ? Math.round((row.value / totalChannelConversations) * 100)
                  : 0;

                return (
                  <div key={row.label}>
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-text-secondary">
                      <span>{row.label}</span>
                      <span>{row.value.toLocaleString()} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-main">
                      <div
                        className="h-full rounded-full bg-text-primary transition-all"
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-[15px] font-bold text-text-primary">Lead Funnel</h2>

          {funnelLoading ? (
            <>
              <div className="mb-4 grid grid-cols-3 gap-2.5">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="rounded-lg border border-border bg-main/20 p-3">
                    <div className="h-2.5 w-16 animate-pulse rounded bg-main" />
                    <div className="mt-2 h-5 w-12 animate-pulse rounded bg-main/80" />
                  </div>
                ))}
              </div>
              <div className="h-10 animate-pulse rounded-lg border border-border bg-main/20" />
            </>
          ) : hasGrowthPlus ? (
            <>
              <div className="mb-4 grid grid-cols-3 gap-2.5">
                <FunnelTile label="Captured" value={leadsCaptured} />
                <FunnelTile label="Qualified" value={leadsQualified} />
                <FunnelTile label="Converted" value={leadsConverted} />
              </div>

              <div className="rounded-lg border border-border bg-main/20 px-3 py-2.5 text-[12px] font-medium text-text-secondary">
                Conversion rate: <span className="font-bold text-text-primary">{conversionRate}%</span>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-border bg-main/20 p-4">
              <p className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-text-muted">
                <Lock size={12} /> Growth Feature
              </p>
              <p className="text-[12px] font-medium text-text-secondary">
                Unlock 90-day funnel analytics, quality metrics, and deeper conversion breakdowns.
              </p>
              <Link
                to="/dashboard/billing?upgrade=growth&feature=analytics"
                className="mt-3 inline-flex items-center gap-1 text-[12px] font-bold text-text-secondary hover:text-text-primary"
              >
                Upgrade to Growth <ArrowUpRight size={13} />
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-border bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-bold text-text-primary">Monthly Reports</h2>
            <p className="mt-1 text-[12px] font-medium text-text-muted">
              AI-generated executive summaries, wins, risks, and recommended actions.
            </p>
          </div>

          {hasGrowthPlus ? (
            <Link
              to="/dashboard/reports"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-main px-3 py-1.5 text-[11px] font-bold text-text-primary hover:bg-main/70"
            >
              Open Reports <ArrowUpRight size={13} />
            </Link>
          ) : (
            <Link
              to="/dashboard/billing?upgrade=growth&feature=reports"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-main px-3 py-1.5 text-[11px] font-bold text-text-secondary hover:text-text-primary"
            >
              Unlock on Growth <ArrowUpRight size={13} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function AnalyticsCard({ icon: Icon, label, value, note }) {
  return (
    <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="mb-2 inline-flex rounded-lg bg-main p-2 text-text-secondary">
        <Icon size={14} />
      </div>
      <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">{label}</p>
      <p className="mt-1 text-[22px] font-bold tracking-tight text-text-primary">{value}</p>
      {note ? <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-text-muted">{note}</p> : null}
    </div>
  );
}

function FunnelTile({ label, value }) {
  return (
    <div className="rounded-lg border border-border bg-main/20 p-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">{label}</p>
      <p className="mt-1 text-[18px] font-bold text-text-primary">{value.toLocaleString()}</p>
    </div>
  );
}
