import { useEffect, useMemo, useState } from 'react';
import { Activity, BarChart3, TrendingUp } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDashboardTimeseries } from '../../hooks/useApi';

const GRAPH_METRICS = [
  { value: 'conversations', label: 'Sales Conversations' },
  { value: 'leads', label: 'CRM Leads Captured' },
  { value: 'qualified_leads', label: 'Qualified CRM Leads' },
  { value: 'converted_leads', label: 'Converted Leads (Sales)' },
  { value: 'hot_leads', label: 'Hot Leads (Score >= 70)' },
];

const RANGE_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

const GRAPH_TYPES = [
  { value: 'line', label: 'Line', icon: TrendingUp },
  { value: 'area', label: 'Area', icon: Activity },
  { value: 'bar', label: 'Bars', icon: BarChart3 },
];

const STORAGE_KEYS = {
  metric: 'dashboard-graph-metric',
  range: 'dashboard-graph-range',
  type: 'dashboard-graph-type',
};

function readStoredValue(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  return localStorage.getItem(key) || fallback;
}

export default function ConfigurableAnalyticsGraph() {
  const [selectedMetric, setSelectedMetric] = useState(() =>
    readStoredValue(STORAGE_KEYS.metric, 'conversations')
  );
  const [selectedRange, setSelectedRange] = useState(() => {
    const raw = readStoredValue(STORAGE_KEYS.range, '30');
    const parsed = Number.parseInt(raw, 10);
    return Number.isInteger(parsed) ? parsed : 30;
  });
  const [graphType, setGraphType] = useState(() =>
    readStoredValue(STORAGE_KEYS.type, 'line')
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.metric, selectedMetric);
  }, [selectedMetric]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.range, String(selectedRange));
  }, [selectedRange]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.type, graphType);
  }, [graphType]);

  const { data, isLoading, isError } = useDashboardTimeseries(selectedMetric, selectedRange);
  const series = useMemo(() => data?.series ?? [], [data?.series]);

  const metricLabel =
    GRAPH_METRICS.find((option) => option.value === selectedMetric)?.label || 'Analytics';

  const stats = useMemo(() => {
    if (series.length === 0) {
      return { total: 0, peak: 0, average: 0, maxValue: 1 };
    }

    const total = series.reduce((sum, point) => sum + (Number(point.value) || 0), 0);
    const peak = Math.max(...series.map((point) => Number(point.value) || 0));
    const average = Math.round(total / series.length);

    return {
      total,
      peak,
      average,
      maxValue: Math.max(peak, 1),
    };
  }, [series]);

  const linePoints = useMemo(() => {
    if (!series.length) return '';

    return series
      .map((point, index) => {
        const x = series.length === 1 ? 50 : (index / (series.length - 1)) * 100;
        const y = 40 - ((Number(point.value) || 0) / stats.maxValue) * 34;
        return `${x},${Math.max(4, y)}`;
      })
      .join(' ');
  }, [series, stats.maxValue]);

  const areaPath = useMemo(() => {
    if (!linePoints) return '';
    return `M0,40 L${linePoints} L100,40 Z`;
  }, [linePoints]);

  const xAxisLabels = useMemo(() => {
    if (series.length === 0) {
      return ['', '', ''];
    }

    const first = series[0]?.label || series[0]?.date || '';
    const middle = series[Math.floor(series.length / 2)]?.label || '';
    const last = series[series.length - 1]?.label || series[series.length - 1]?.date || '';

    return [first, middle, last];
  }, [series]);

  return (
    <div className="rounded-[14px] border-[0.5px] border-border bg-white shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b-[0.5px] border-sb bg-main/20 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Configurable Analytics Graph</p>
          <h3 className="text-[14px] font-bold text-text-primary mt-1">{metricLabel}</h3>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={selectedMetric}
            onChange={(event) => setSelectedMetric(event.target.value)}
            className="bg-white border-[0.5px] border-border rounded-[8px] px-2.5 py-1.5 text-[11px] font-bold text-text-primary"
          >
            {GRAPH_METRICS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={selectedRange}
            onChange={(event) => setSelectedRange(Number.parseInt(event.target.value, 10))}
            className="bg-white border-[0.5px] border-border rounded-[8px] px-2.5 py-1.5 text-[11px] font-bold text-text-primary"
          >
            {RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-[8px] border-[0.5px] border-border bg-white p-1 gap-1">
            {GRAPH_TYPES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setGraphType(option.value)}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-[10px] font-bold uppercase tracking-wider transition-all',
                  graphType === option.value
                    ? 'bg-text-primary text-shell'
                    : 'text-text-muted hover:text-text-primary'
                )}
              >
                <option.icon size={12} /> {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-5">
        {isLoading ? (
          <div className="h-[220px] flex items-end gap-2 animate-pulse">
            {[35, 58, 30, 70, 48, 62, 40, 74, 56, 44].map((height, index) => (
              <div key={index} className="flex-1 rounded-t-md bg-main" style={{ height: `${height}%` }} />
            ))}
          </div>
        ) : isError ? (
          <div className="h-[220px] flex items-center justify-center text-center">
            <p className="text-[12px] font-medium text-accent-red-text">Could not load analytics graph data right now.</p>
          </div>
        ) : series.length === 0 ? (
          <div className="h-[220px] flex items-center justify-center text-center">
            <p className="text-[12px] font-medium text-text-muted">No data available for this metric and range.</p>
          </div>
        ) : (
          <>
            <div className="h-[220px] rounded-[12px] border-[0.5px] border-border bg-main/10 p-3">
              {graphType === 'bar' ? (
                <div className="h-full flex items-end gap-1.5">
                  {series.map((point, index) => {
                    const value = Number(point.value) || 0;
                    const height = Math.max((value / stats.maxValue) * 100, 4);
                    return (
                      <div key={`${point.date}-${index}`} className="flex-1 h-full flex items-end">
                        <div
                          className="w-full rounded-t-sm transition-all"
                          style={{
                            height: `${height}%`,
                              backgroundColor: 'var(--color-text-primary)',
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <svg viewBox="0 0 100 40" className="w-full h-full" preserveAspectRatio="none" role="img" aria-label="Dashboard analytics graph">
                  <defs>
                    <linearGradient id="coreAreaGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-text-primary)" stopOpacity="0.36" />
                      <stop offset="100%" stopColor="var(--color-text-primary)" stopOpacity="0.04" />
                    </linearGradient>
                  </defs>

                  {graphType === 'area' && areaPath ? <path d={areaPath} fill="url(#coreAreaGradient)" /> : null}

                  <polyline
                    points={linePoints}
                    fill="none"
                    stroke="var(--color-text-primary)"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-text-muted">
              <span>{xAxisLabels[0]}</span>
              <span>{xAxisLabels[1]}</span>
              <span>{xAxisLabels[2]}</span>
            </div>
          </>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <GraphStat label="Total" value={stats.total.toLocaleString()} />
          <GraphStat label="Peak" value={stats.peak.toLocaleString()} />
          <GraphStat label="Daily Avg" value={stats.average.toLocaleString()} />
        </div>
      </div>
    </div>
  );
}

function GraphStat({ label, value }) {
  return (
    <div className="rounded-[10px] border-[0.5px] border-border bg-main/15 px-3 py-2.5">
      <p className="text-[9px] font-bold uppercase tracking-wider text-text-muted">{label}</p>
      <p className="mt-1 text-[13px] font-bold text-text-primary">{value}</p>
    </div>
  );
}
