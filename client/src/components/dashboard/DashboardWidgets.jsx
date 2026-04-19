import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

export function KPICard({ label, value, trend, trendValue, icon: Icon, onClick }) {
  const isTrendPositive = trend === 'up';
  
  return (
    <motion.div 
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="bg-white border-[0.5px] border-border rounded-[10px] p-4 pb-3.5 cursor-pointer hover:border-text-muted transition-colors group"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] text-text-muted font-medium tracking-[.02em] uppercase">{label}</span>
        <div className="w-[22px] h-[22px] rounded-[5px] bg-sb flex items-center justify-center group-hover:bg-text-primary transition-colors">
          <Icon className="w-3 h-3 text-text-secondary group-hover:text-shell transition-colors" strokeWidth={2.5} />
        </div>
      </div>
      <div className="text-[28px] font-fira font-semibold text-text-primary tracking-[-1.2px] leading-none mb-2 tabular-nums">
        {value}
      </div>
      <div className="flex items-center gap-1.5">
        <span className={cn(
          "text-[11px] font-medium",
          isTrendPositive ? "text-accent-green-text" : "text-accent-red-text"
        )}>
          {trendValue}
        </span>
        <span className="text-[11px] text-text-light">vs last week</span>
      </div>
    </motion.div>
  );
}

export function InboxRow({ ch, chClass, name, msg, time, score, scoreClass }) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-[11px] border-b-[0.5px] border-shell last:border-0 cursor-pointer transition-colors hover:bg-main group">
      <span className={cn(
        "text-[9px] font-semibold px-1.5 py-0.5 rounded-[3px] shrink-0 tracking-[.04em]",
        chClass
      )}>{ch}</span>
      <div className="flex-1 min-w-0">
        <div className="text-[12px] font-medium text-text-primary leading-tight">{name}</div>
        <div className="text-[11px] text-text-muted whitespace-nowrap overflow-hidden text-ellipsis mt-[1px]">{msg}</div>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span className="text-[10px] text-text-light">{time}</span>
        <span className={cn(
          "text-[10px] font-semibold px-2 py-0.5 rounded-[8px]",
          scoreClass
        )}>{score}</span>
      </div>
    </div>
  );
}

export function LeadRow({ av, avClass, name, q, sp, spClass }) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-2.5 border-b-[0.5px] border-shell last:border-0 cursor-pointer transition-colors hover:bg-main group">
      <div className={cn(
        "w-[30px] h-[30px] rounded-[7px] text-[11px] font-semibold flex items-center justify-center shrink-0 transition-transform group-hover:scale-105",
        avClass
      )}>
        {av}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[12px] font-medium text-text-primary group-hover:text-accent-purp-text transition-colors">{name}</div>
        <div className="text-[11px] text-text-muted mt-px">{q}</div>
      </div>
      <span className={cn(
        "text-[10px] font-medium px-2 py-0.5 rounded-[8px] ml-auto shrink-0",
        spClass
      )}>{sp}</span>
    </div>
  );
}
