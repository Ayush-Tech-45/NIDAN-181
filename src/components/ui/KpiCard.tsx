import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string | number;
  sublabel: string;
  trendText?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  tone?: 'violet' | 'cyan' | 'amber' | 'rose';
  icon: ReactNode;
  onClick?: () => void;
}

export function KpiCard({
  label,
  value,
  sublabel,
  trendText,
  trendDirection = 'neutral',
  tone = 'violet',
  icon,
  onClick,
}: KpiCardProps) {
  const iconToneClasses = {
    violet: 'border-violet-500/30 bg-violet-500/12 text-violet-300',
    cyan: 'border-cyan-500/30 bg-cyan-500/12 text-cyan-300',
    amber: 'border-amber-500/30 bg-amber-500/12 text-amber-300',
    rose: 'border-rose-500/30 bg-rose-500/12 text-rose-300',
  }[tone];

  const trendColorClass =
    trendDirection === 'down'
      ? 'text-cyan-300'
      : trendDirection === 'up'
        ? 'text-amber-300'
        : 'text-slate-400';

  const TrendIcon =
    trendDirection === 'down'
      ? ArrowDownRight
      : trendDirection === 'up'
        ? ArrowUpRight
        : Minus;

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-slate-400 break-words">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-50 tabular-nums sm:text-3xl">
            {value}
          </p>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${iconToneClasses}`}>
          {icon}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-3 text-xs">
        <span className="truncate text-slate-400">{sublabel}</span>
        {trendText && (
          <span className={`inline-flex shrink-0 items-center gap-1 font-mono font-medium tabular-nums ${trendColorClass}`}>
            <TrendIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {trendText}
          </span>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="glass-surface group w-full rounded-xl border border-slate-800/80 p-5 text-left shadow-lg shadow-black/20 transition-all duration-150 hover:border-violet-500/45 hover:bg-slate-900/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
      {content}
    </div>
  );
}
