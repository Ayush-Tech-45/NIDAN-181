import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingSkeleton({
  rows = 4,
  variant = 'cards',
}: {
  rows?: number;
  variant?: 'cards' | 'table' | 'dashboard';
}) {
  if (variant === 'dashboard') {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading dashboard">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-xl border border-slate-800/80 bg-[#0F172A]/80 p-5"
            >
              <div className="h-3.5 w-28 rounded bg-slate-800" />
              <div className="mt-4 h-7 w-24 rounded bg-slate-800" />
              <div className="mt-3 h-3 w-36 rounded bg-slate-800/70" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 h-80 rounded-xl border border-slate-800/80 bg-[#0F172A]/80 p-5" />
          <div className="xl:col-span-5 h-80 rounded-xl border border-slate-800/80 bg-[#0F172A]/80 p-5" />
        </div>
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div
        className="rounded-xl border border-slate-800/80 bg-[#0F172A]/80 overflow-hidden animate-pulse"
        aria-busy="true"
        aria-label="Loading table data"
      >
        <div className="h-11 border-b border-slate-800/80 bg-slate-900/60 px-4 flex items-center gap-4">
          <div className="h-3 w-24 rounded bg-slate-800" />
          <div className="h-3 w-48 rounded bg-slate-800" />
          <div className="h-3 w-32 rounded bg-slate-800 ml-auto" />
        </div>
        <div className="divide-y divide-slate-800/60">
          {Array.from({ length: rows }).map((_, idx) => (
            <div key={idx} className="h-12 px-4 flex items-center justify-between gap-4">
              <div className="h-3.5 w-28 rounded bg-slate-800/90" />
              <div className="h-3.5 w-64 rounded bg-slate-800/70" />
              <div className="h-3.5 w-24 rounded bg-slate-800/60" />
              <div className="h-3.5 w-20 rounded bg-slate-800/80" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse"
      aria-busy="true"
      aria-label="Loading content"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-40 rounded-xl border border-slate-800/80 bg-[#0F172A]/80 p-5"
        >
          <div className="h-4 w-48 rounded bg-slate-800" />
          <div className="mt-3 h-3 w-full rounded bg-slate-800/70" />
          <div className="mt-2 h-3 w-4/5 rounded bg-slate-800/60" />
          <div className="mt-6 h-3 w-32 rounded bg-slate-800/70" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0B1222]/90 px-6 py-12 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/10 text-violet-300">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-100">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-600/20 px-4 py-2 text-sm font-medium text-violet-100 transition-colors hover:bg-violet-600/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load demonstration intelligence data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-500/30 bg-rose-950/20 px-6 py-8 text-center"
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-rose-100">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-rose-200/80">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-rose-400/40 bg-rose-500/20 px-4 py-2 text-sm font-medium text-rose-100 transition-colors hover:bg-rose-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry Request
        </button>
      )}
    </div>
  );
}
