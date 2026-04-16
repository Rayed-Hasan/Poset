/**
 * Skeleton — Universal Skeleton Loader Library
 * ─────────────────────────────────────────────
 * Drop-in loading states for every dashboard section.
 * All components use the same pulse animation via Tailwind.
 */

// ── Base pulse block ─────────────────────────────────────────────────────────
export function Skeleton({ className = '' }) {
  return (
    <div
      className={`bg-[#e8e5de] animate-pulse rounded-[8px] ${className}`}
      aria-hidden="true"
    />
  );
}

// ── KPI stat card skeleton ────────────────────────────────────────────────────
export function StatCardSkeleton() {
  return (
    <div className="bg-white border-[0.5px] border-border rounded-[16px] p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <Skeleton className="w-4 h-4 rounded-full" />
        <Skeleton className="h-2.5 w-20 rounded-full" />
      </div>
      <Skeleton className="h-7 w-16 mb-1 rounded-[6px]" />
      <Skeleton className="h-2 w-24 rounded-full mt-2" />
    </div>
  );
}

// ── Table row skeleton ────────────────────────────────────────────────────────
export function TableRowSkeleton({ cols = 4 }) {
  const widths = ['w-32', 'w-24', 'w-20', 'w-16', 'w-28'];
  return (
    <div className="flex items-center gap-4 px-4 py-3.5 border-b-[0.5px] border-border last:border-0">
      <Skeleton className="w-8 h-8 rounded-full shrink-0" />
      {Array.from({ length: cols }).map((_, i) => (
        <Skeleton key={i} className={`h-3 rounded-full ${widths[i % widths.length]}`} />
      ))}
      <Skeleton className="h-6 w-16 rounded-full ml-auto" />
    </div>
  );
}

// ── Card skeleton (CRM lead card, rule card, etc.) ───────────────────────────
export function CardSkeleton({ lines = 2 }) {
  return (
    <div className="bg-white border-[0.5px] border-border rounded-[14px] p-5 shadow-sm">
      <div className="flex items-center gap-3 mb-3">
        <Skeleton className="w-10 h-10 rounded-[10px] shrink-0" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-3.5 w-3/4 rounded-full" />
          <Skeleton className="h-2.5 w-1/2 rounded-full" />
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={`h-2.5 rounded-full mt-2 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

// ── Inbox conversation thread skeleton ───────────────────────────────────────
export function InboxItemSkeleton() {
  return (
    <div className="flex items-start gap-3 px-4 py-3 border-b-[0.5px] border-border">
      <Skeleton className="w-9 h-9 rounded-full shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex justify-between">
          <Skeleton className="h-3 w-28 rounded-full" />
          <Skeleton className="h-2.5 w-12 rounded-full" />
        </div>
        <Skeleton className="h-2.5 w-full rounded-full" />
        <Skeleton className="h-2.5 w-2/3 rounded-full" />
      </div>
    </div>
  );
}

// ── Automation log row skeleton ───────────────────────────────────────────────
export function LogRowSkeleton() {
  return (
    <div className="flex items-center gap-4 bg-white border-[0.5px] border-border rounded-[10px] px-5 py-3">
      <Skeleton className="w-2 h-2 rounded-full shrink-0" />
      <div className="flex-1 space-y-1">
        <Skeleton className="h-3 w-40 rounded-full" />
        <Skeleton className="h-2 w-24 rounded-full" />
      </div>
      <Skeleton className="h-5 w-14 rounded-full" />
      <Skeleton className="h-2.5 w-20 rounded-full" />
    </div>
  );
}

// ── Analytics chart area skeleton ────────────────────────────────────────────
export function ChartSkeleton({ height = 'h-[180px]' }) {
  return (
    <div className={`bg-white border-[0.5px] border-border rounded-[16px] p-5 shadow-sm ${height} flex flex-col justify-between`}>
      <div className="flex justify-between items-center mb-4">
        <Skeleton className="h-4 w-32 rounded-full" />
        <Skeleton className="h-7 w-24 rounded-[8px]" />
      </div>
      {/* Fake bar chart */}
      <div className="flex items-end gap-2 flex-1 pb-2">
        {[60, 85, 45, 90, 70, 55, 80].map((h, i) => (
          <Skeleton key={i} className="flex-1 rounded-t-[4px]" style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
  );
}

// ── Channel card skeleton ─────────────────────────────────────────────────────
export function ChannelCardSkeleton() {
  return (
    <div className="bg-white border-[0.5px] border-border rounded-[16px] p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-28 rounded-full" />
            <Skeleton className="h-2.5 w-20 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-7 w-20 rounded-full" />
      </div>
      <Skeleton className="h-[1px] w-full rounded-full mb-4" />
      <div className="space-y-2">
        <Skeleton className="h-2.5 w-full rounded-full" />
        <Skeleton className="h-2.5 w-3/4 rounded-full" />
      </div>
    </div>
  );
}

// ── Page-level skeleton (Overview) ───────────────────────────────────────────
export function OverviewPageSkeleton() {
  return (
    <div className="animate-fade-in-up pb-12 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <Skeleton className="h-6 w-48 rounded-full" />
        <Skeleton className="h-3.5 w-72 rounded-full" />
      </div>
      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)}
      </div>
      {/* Charts row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ChartSkeleton height="h-[220px]" />
        <ChartSkeleton height="h-[220px]" />
      </div>
      {/* Table */}
      <div className="bg-white border-[0.5px] border-border rounded-[16px] overflow-hidden shadow-sm">
        <div className="p-5 border-b-[0.5px] border-border">
          <Skeleton className="h-4 w-32 rounded-full" />
        </div>
        {Array.from({ length: 5 }).map((_, i) => <TableRowSkeleton key={i} />)}
      </div>
    </div>
  );
}

export default Skeleton;
