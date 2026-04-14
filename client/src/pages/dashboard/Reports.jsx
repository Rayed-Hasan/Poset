import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileBarChart,
  Loader2,
  Lock,
  Mail,
  Calendar,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import {
  useGenerateMonthlyReport,
  useMonthlyReport,
  useMonthlyReports,
  useWorkspace,
} from '../../hooks/useApi';

function getPreviousMonthKeyLocal() {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthKeyToLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export default function Reports() {
  const { data: workspace } = useWorkspace();
  const plan = workspace?.plan === 'pro' ? 'scale' : (workspace?.plan || 'starter');
  const hasReportAccess = plan === 'growth' || plan === 'scale';

  const [targetMonth, setTargetMonth] = useState(getPreviousMonthKeyLocal());
  const [forceGenerate, setForceGenerate] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(null);

  const { data: reports = [], isLoading: reportsLoading } = useMonthlyReports(12, hasReportAccess);
  const activeMonth = selectedMonth || reports[0]?.month_key || null;
  const { data: activeReport, isLoading: activeLoading } = useMonthlyReport(activeMonth, hasReportAccess);
  const generateMutation = useGenerateMonthlyReport();

  const reportModelHint = plan === 'scale' ? 'anthropic/claude-3.5-sonnet' : 'openai/gpt-4o-mini';

  const generateDisabled = !targetMonth || generateMutation.isPending;

  const canShowContent = hasReportAccess;

  const statusChip = useMemo(() => {
    if (!activeReport?.status) {
      return 'queued';
    }
    return activeReport.status;
  }, [activeReport]);

  if (!canShowContent) {
    return (
      <div className="animate-fade-in-up pb-12">
        <div className="rounded-2xl border border-border bg-white p-8 shadow-sm">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-main px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-text-secondary">
            <Lock size={12} /> Reports Locked
          </p>
          <h1 className="text-[24px] font-bold tracking-[-0.6px] text-text-primary">
            Monthly AI reports are available on Growth and Scale
          </h1>
          <p className="mt-2 max-w-[680px] text-[13px] font-medium text-text-muted">
            Starter keeps your operations lean. Upgrade to unlock monthly executive reporting delivered in-app and by email.
          </p>

          <div className="mt-6 rounded-xl border border-border bg-main/30 p-5">
            <p className="text-[12px] font-bold uppercase tracking-widest text-text-muted">What unlocks</p>
            <ul className="mt-3 space-y-2 text-[12px] font-medium text-text-secondary">
              <li>- Month-by-month KPI intelligence</li>
              <li>- AI-generated wins, risks, and next actions</li>
              <li>- Automatic report delivery to admin inboxes</li>
            </ul>
          </div>

          <Link
            to="/dashboard/billing?upgrade=growth&feature=reports"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-text-primary px-4 py-2.5 text-[12px] font-bold text-shell transition hover:opacity-90"
          >
            Upgrade Plan
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-7 rounded-2xl border border-border bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-5">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-accent-purp-bg px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-accent-purp-text">
              <Sparkles size={12} /> Monthly Intelligence
            </p>
            <h1 className="text-[24px] font-bold tracking-[-0.6px] text-text-primary">Monthly Reports</h1>
            <p className="mt-2 text-[13px] font-medium text-text-muted">
              Plan tier: <span className="font-bold text-text-secondary">{plan}</span> · Model policy:{' '}
              <span className="font-bold text-text-secondary">{reportModelHint}</span>
            </p>
          </div>

          <div className="w-[320px] rounded-xl border border-border bg-main/30 p-4">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-text-muted">Generate report</p>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2">
                <Calendar size={14} className="text-text-light" />
                <input
                  type="month"
                  value={targetMonth}
                  onChange={(e) => setTargetMonth(e.target.value)}
                  className="w-full bg-transparent text-[12px] font-bold text-text-primary outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-[11px] font-bold text-text-secondary">
                <input
                  type="checkbox"
                  checked={forceGenerate}
                  onChange={(e) => setForceGenerate(e.target.checked)}
                  className="accent-text-primary"
                />
                Force regenerate if report already exists
              </label>

              <button
                type="button"
                onClick={() => generateMutation.mutate({ monthKey: targetMonth, force: forceGenerate })}
                disabled={generateDisabled}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-text-primary px-3 py-2.5 text-[12px] font-bold text-shell transition hover:opacity-90 disabled:opacity-60"
              >
                {generateMutation.isPending ? (
                  <><Loader2 size={14} className="animate-spin" /> Queuing...</>
                ) : (
                  <><RefreshCw size={14} /> Generate Monthly Report</>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[320px_1fr] gap-4">
        <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-text-muted">Report History</p>
          {reportsLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading reports
            </div>
          ) : reports.length === 0 ? (
            <p className="text-[12px] font-medium text-text-muted">No reports yet. Generate your first monthly report.</p>
          ) : (
            <div className="space-y-2">
              {reports.map((report) => {
                const active = activeMonth === report.month_key;
                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => setSelectedMonth(report.month_key)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left transition ${
                      active
                        ? 'border-text-primary bg-main/40'
                        : 'border-border bg-white hover:bg-main/20'
                    }`}
                  >
                    <p className="text-[12px] font-bold text-text-primary">{monthKeyToLabel(report.month_key)}</p>
                    <p className="mt-1 text-[11px] font-medium text-text-muted">
                      {report.status} · {report.model_name}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
          {!activeMonth ? (
            <p className="text-[12px] font-medium text-text-muted">Select a report month to view details.</p>
          ) : activeLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading report detail
            </div>
          ) : activeReport ? (
            <>
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[20px] font-bold tracking-tight text-text-primary">
                    {monthKeyToLabel(activeReport.month_key)}
                  </h2>
                  <p className="mt-1 text-[12px] font-medium text-text-muted">
                    Status: <span className="font-bold text-text-secondary">{statusChip}</span> · Model:{' '}
                    <span className="font-bold text-text-secondary">{activeReport.model_name}</span>
                  </p>
                </div>

                <div className="rounded-full border border-border bg-main/20 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-text-secondary">
                  <Mail size={12} className="mr-1 inline" />
                  {activeReport.email_sent_at ? 'Email sent' : 'Email pending'}
                </div>
              </div>

              <div className="mb-4 rounded-lg border border-border bg-main/25 p-4">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-text-muted">Executive Summary</p>
                <p className="text-[13px] font-medium leading-relaxed text-text-secondary">
                  {activeReport.report_json?.executive_summary || 'No summary available yet.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ReportListCard title="Wins" items={activeReport.report_json?.wins} />
                <ReportListCard title="Risks" items={activeReport.report_json?.risks} />
                <ReportListCard
                  title="Recommended Actions"
                  items={activeReport.report_json?.recommended_actions}
                />
                <ReportListCard
                  title="Cost Watchouts"
                  items={activeReport.report_json?.cost_watchouts}
                />
              </div>

              <div className="mt-4 rounded-lg border border-border bg-shell p-4">
                <p className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-text-muted">
                  <FileBarChart size={12} /> Markdown Report
                </p>
                <pre className="max-h-[320px] overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-text-secondary">
                  {activeReport.report_markdown || 'Markdown snapshot not available.'}
                </pre>
              </div>
            </>
          ) : (
            <p className="text-[12px] font-medium text-text-muted">Report not found for {activeMonth}.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ReportListCard({ title, items }) {
  const list = Array.isArray(items) ? items : [];

  return (
    <div className="rounded-lg border border-border bg-main/20 p-3.5">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-text-muted">{title}</p>
      {list.length === 0 ? (
        <p className="text-[12px] font-medium text-text-muted">No entries</p>
      ) : (
        <ul className="space-y-1.5 text-[12px] font-medium text-text-secondary">
          {list.map((item, idx) => (
            <li key={`${title}-${idx}`}>- {item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
