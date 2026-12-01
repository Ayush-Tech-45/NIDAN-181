import { AlertCircle, TrendingUp } from 'lucide-react';
import type { PatternAnalysisResult, RecurrenceBucketItem } from '../../types/nidan';

interface EmergingAndRecurrencePanelProps {
  analysis: PatternAnalysisResult;
}

function RecurrenceTable({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle: string;
  rows: RecurrenceBucketItem[];
}) {
  return (
    <section className="glass-surface overflow-hidden rounded-xl border border-slate-800/80 shadow-lg shadow-black/20">
      <div className="border-b border-slate-800/80 px-5 py-3.5">
        <h3 className="font-display text-sm font-semibold text-slate-50">{title}</h3>
        <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800/80 bg-[#080E1E]/85 text-slate-400">
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="px-3 py-2.5 font-medium text-right">Total</th>
              <th className="px-3 py-2.5 font-medium text-right">Recurring</th>
              <th className="px-3 py-2.5 font-medium text-right">Reopened</th>
              <th className="px-4 py-2.5 font-medium text-right">Repeat Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {rows.map((r) => (
              <tr key={r.name} className="hover:bg-slate-800/25">
                <td className="px-4 py-2.5 text-slate-200 font-medium">{r.name}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                  {r.totalComplaints}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-cyan-300 font-semibold">
                  {r.recurringComplaints}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-300">
                  {r.reopenedComplaints}
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums text-violet-300">
                  {r.repeatSharePct}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function EmergingAndRecurrencePanel({ analysis }: EmergingAndRecurrencePanelProps) {
  const { emerging, distributions } = analysis;

  return (
    <div className="space-y-6">
      {/* Emerging Patterns Period-over-Period Section */}
      <section
        aria-label="Emerging pattern detection"
        className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-50">
              <TrendingUp className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Emerging Grievance Patterns (Period-over-Period)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Comparing recent submission window against earlier period using actual CSV dates
            </p>
          </div>
          {emerging.hasSufficientHistory && (
            <div className="text-right font-mono text-[11px] text-slate-400 tabular-nums">
              <p>Earlier: {emerging.previousPeriodLabel}</p>
              <p className="text-cyan-300">Recent: {emerging.recentPeriodLabel}</p>
            </div>
          )}
        </div>

        {!emerging.hasSufficientHistory ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 text-xs text-amber-100">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-amber-200">Insufficient Historical Data for Trend Comparison</p>
              <p className="mt-1 text-amber-100/85 leading-relaxed">
                {emerging.insufficientReason} ({emerging.datedRecordCount} valid dated records across{' '}
                {emerging.distinctDateCount} unique date(s)).
              </p>
            </div>
          </div>
        ) : emerging.patterns.length === 0 ? (
          <div className="mt-4 rounded-xl border border-slate-800 bg-[#080E1E] p-4 text-xs text-slate-300">
            No grievance theme showed an upward frequency shift in the recent window ({emerging.recentPeriodLabel}) compared to the earlier period ({emerging.previousPeriodLabel}).
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {emerging.patterns.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-800/80 bg-[#080E1E]/90 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="text-cyan-300 font-semibold">{item.id}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-violet-300">{item.category}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{item.department}</span>
                    </div>
                    <h4 className="mt-1 font-display text-sm font-semibold text-slate-50">
                      {item.issueName}
                    </h4>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-xs font-bold ${
                      item.priorityLevel === 'Critical'
                        ? 'text-rose-300'
                        : item.priorityLevel === 'High'
                          ? 'text-amber-300'
                          : item.priorityLevel === 'Medium'
                            ? 'text-cyan-300'
                            : item.priorityLevel === 'Low'
                              ? 'text-slate-300'
                              : 'text-slate-400'
                    }`}
                  >
                    {item.priorityLevel === 'Insufficient Data'
                      ? 'Insufficient Data'
                      : `${item.priorityLevel} Priority`}
                  </span>
                </div>

                <p className="text-xs text-slate-400">
                  Affected District / Location:{' '}
                  <span className="text-slate-200">{item.affectedDistrictLocation}</span>
                </p>

                <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-800/80 bg-[#0B1224] p-2.5 text-xs font-mono tabular-nums">
                  <div>
                    <span className="text-[11px] text-slate-400">Earlier Period</span>
                    <p className="font-semibold text-slate-200">{item.previousCount}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400">Recent Period</span>
                    <p className="font-semibold text-cyan-300">{item.recentCount}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400">Change</span>
                    <p className="font-semibold text-amber-300">{item.changeLabel}</p>
                  </div>
                </div>

                <p className="rounded-lg border border-slate-800/70 bg-[#0B1224]/70 px-3 py-2 text-[11px] text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-200">Priority Rationale: </span>
                  {item.priorityReason}
                </p>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {item.supportingEvidence}
                  {item.sampleComplaintIds.length > 0 && (
                    <span className="block mt-1 font-mono text-slate-300">
                      {item.totalEvidenceCount > item.sampleComplaintIds.length
                        ? `Representative Evidence IDs (showing ${item.sampleComplaintIds.length} of ${item.totalEvidenceCount}): `
                        : `Evidence IDs (${item.totalEvidenceCount}): `}
                      {item.sampleComplaintIds.join(', ')}
                    </span>
                  )}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Multi-Dimensional Recurrence Breakdown Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <RecurrenceTable
          title="Repeated Complaints by District"
          subtitle="District-level recurrence, reopened counts, and repeat share"
          rows={distributions.byDistrict}
        />
        <RecurrenceTable
          title="Repeated Complaints by Location (Top 15)"
          subtitle="Specific wards, sectors, and feeder zones with repeated grievances"
          rows={distributions.byLocation}
        />
        <RecurrenceTable
          title="Department-wise Recurring Issues"
          subtitle="Public service departments ranked by recurring complaint volume"
          rows={distributions.byDepartment}
        />
        <RecurrenceTable
          title="Category-wise Recurrence"
          subtitle="Grievance categories ranked by recurring and reopened incidence"
          rows={distributions.byCategory}
        />
      </div>
    </div>
  );
}
