import { Info } from 'lucide-react';

export function SyntheticNoticeBanner({
  compact = false,
  note,
}: {
  compact?: boolean;
  note?: string;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border border-cyan-500/20 bg-cyan-950/20 text-slate-300 ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
      }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-semibold text-cyan-200">Synthetic Demonstration Dataset:</span>{' '}
        {note ??
          'Metrics, district hotspots, and grievance clusters displayed in NIDAN 181 are simulated for governance demonstration and are not connected to the live Madhya Pradesh CM Helpline 181 database.'}
      </p>
    </div>
  );
}
