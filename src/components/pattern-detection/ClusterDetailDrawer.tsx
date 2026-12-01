import { useEffect } from 'react';
import {
  Calendar,
  MapPin,
  RotateCcw,
  X,
} from 'lucide-react';
import type { DetectedCluster, VerificationDecision } from '../../types/nidan';
import {
  AnalystDecisionBar,
  ExplanationCard,
  VerificationDecisionBadge,
} from './VerificationControls';

interface ClusterDetailDrawerProps {
  cluster: DetectedCluster | null;
  decision: VerificationDecision;
  onSetVerification: (itemId: string, decision: VerificationDecision) => void;
  onClose: () => void;
}

export function ClusterDetailDrawer({
  cluster,
  decision,
  onSetVerification,
  onClose,
}: ClusterDetailDrawerProps) {
  useEffect(() => {
    if (!cluster) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [cluster, onClose]);

  if (!cluster) return null;

  const reopenedCases = cluster.complaints.filter((c) => c.is_reopened);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${cluster.clusterId} cluster detail view`}
    >
      <div className="h-full w-full max-w-3xl overflow-y-auto border-l border-slate-800 bg-[#080E1E] p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="text-cyan-300 font-semibold">{cluster.clusterId}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-violet-300">{cluster.classification}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-300">{cluster.department}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-300">{cluster.primaryCategory}</span>
              <VerificationDecisionBadge decision={decision} />
            </div>
            <h2 className="mt-1.5 font-display text-lg font-bold text-slate-50">
              {cluster.clusterName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close cluster detail drawer"
            className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-6 text-xs">
          {/* Overview Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-3.5">
              <span className="text-slate-400">Related Reports</span>
              <p className="mt-1 font-display text-xl font-bold text-slate-50 tabular-nums">
                {cluster.complaintCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-3.5">
              <span className="text-slate-400">Mean Similarity</span>
              <p className="mt-1 font-display text-xl font-bold text-cyan-300 tabular-nums">
                {cluster.averageSimilarityPct}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-3.5">
              <span className="text-slate-400">Reopened Cases</span>
              <p className="mt-1 font-display text-xl font-bold text-amber-300 tabular-nums">
                {cluster.reopenedCount} ({cluster.reopenRatePct}%)
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-3.5">
              <span className="text-slate-400">Repeat Signals</span>
              <p className="mt-1 font-display text-xl font-bold text-violet-300 tabular-nums">
                {cluster.totalRepeatSignals} ({cluster.avgRepeatCount}x)
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-3.5">
              <span className="text-slate-400">Mean Interval</span>
              <p className="mt-1 font-display text-xl font-bold text-slate-100 tabular-nums">
                {cluster.avgIntervalDays !== null ? `${cluster.avgIntervalDays}d` : '—'}
              </p>
            </div>
          </div>

          {/* Evidence & 4-Way Human Verification Controls */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Grouping Evidence &amp; Analyst Verification
                </h3>
                <p className="text-[11px] text-slate-400">
                  Issue basis: <span className="text-cyan-300">{cluster.issueBasis}</span> · Decisions stored separately from CSV records
                </p>
              </div>
              <AnalystDecisionBar
                itemId={cluster.clusterId}
                decision={decision}
                onSetVerification={onSetVerification}
                compact
              />
            </div>

            <ExplanationCard explanation={cluster.explanation} />

            {cluster.reportingIntervalsDays.length > 0 && (
              <p className="text-[11px] font-mono text-slate-300 tabular-nums">
                Reporting Intervals (days):{' '}
                <span className="text-cyan-300">
                  {cluster.reportingIntervalsDays.slice(0, 12).join('d, ')}d
                  {cluster.reportingIntervalsDays.length > 12 ? ' …' : ''}
                </span>{' '}
                (Min {cluster.minIntervalDays}d · Max {cluster.maxIntervalDays}d · Span {cluster.spanDays}d)
              </p>
            )}

            <div>
              <span className="text-slate-400">Common Keywords: </span>
              <span className="font-mono text-cyan-200">
                {cluster.commonKeywords.join(' · ') || 'None extracted'}
              </span>
            </div>
          </div>

          {/* Geographic Distribution & Timeline */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-4">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-slate-100">
                <MapPin className="h-4 w-4 text-violet-400" aria-hidden="true" />
                Geographic Distribution
              </h3>
              <div className="mt-3 space-y-2 max-h-48 overflow-y-auto pr-1">
                {cluster.affectedDistricts.map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <span className="text-slate-200">{d.name}</span>
                    <span className="font-mono tabular-nums text-slate-400">
                      <strong className="text-cyan-300">{d.count}</strong> complaints ·{' '}
                      <span className="text-amber-300">{d.reopenedCount} reopened</span>
                    </span>
                  </div>
                ))}
              </div>
              {cluster.affectedLocations.length > 0 && (
                <p className="mt-3 border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
                  Top Locations:{' '}
                  <span className="text-slate-200">
                    {cluster.affectedLocations
                      .slice(0, 4)
                      .map((l) => `${l.name} (${l.count})`)
                      .join(', ')}
                  </span>
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-4">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-slate-100">
                <Calendar className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                Cluster Timeline ({cluster.firstReportedDate} → {cluster.latestReportedDate})
              </h3>
              <div className="mt-3 space-y-2 max-h-48 overflow-y-auto pr-1">
                {cluster.timeline.length === 0 ? (
                  <p className="text-slate-400">No valid submission dates in this cluster.</p>
                ) : (
                  cluster.timeline.map((pt) => (
                    <div key={pt.date} className="flex items-center justify-between font-mono text-xs tabular-nums">
                      <span className="text-slate-300">{pt.date}</span>
                      <span className="text-slate-400">
                        <strong className="text-slate-100">{pt.count}</strong> filed
                        {pt.reopenedCount > 0 && (
                          <span className="ml-2 text-amber-300">({pt.reopenedCount} reopened)</span>
                        )}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Reopened Cases Summary */}
          {reopenedCases.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-4">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-amber-200">
                <RotateCcw className="h-4 w-4 text-amber-400" aria-hidden="true" />
                Reopened Cases in Cluster ({reopenedCases.length})
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px] text-amber-100/90">
                {reopenedCases.map((rc) => (
                  <span key={`${rc.rowIndex}-${rc.complaint_id}`}>
                    {rc.complaint_id} ({rc.district}, {rc.submission_date || 'No date'}, {rc.repeat_count}x)
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Associated Complaints */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1224] p-4">
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Associated Complaints ({cluster.complaints.length})
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              All records preserved in original Hindi/English text with per-record similarity to cluster anchor.
            </p>
            <div className="mt-3 space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {cluster.complaints.map((item) => (
                <div
                  key={`${item.rowIndex}-${item.complaint_id}`}
                  className="rounded-lg border border-slate-800/90 bg-[#080E1E] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-slate-400">#{item.rowIndex}</span>
                      <span className="text-cyan-300 font-semibold">{item.complaint_id}</span>
                      <span className="text-violet-300">{item.detectedLanguage}</span>
                      <span className="text-slate-400">{item.matchTypeLabel}</span>
                      {item.is_reopened && (
                        <span className="text-amber-300 font-semibold">· Reopened</span>
                      )}
                    </div>
                    <span className="font-semibold text-cyan-300 tabular-nums">
                      {item.similarityToClusterPct}% similarity
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-100 leading-relaxed">
                    {item.complaint_text}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-400 font-mono tabular-nums">
                    {item.district} · {item.location} · {item.submission_date || 'No date'} · Status:{' '}
                    {item.status} · Repeats: {item.repeat_count}x
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
