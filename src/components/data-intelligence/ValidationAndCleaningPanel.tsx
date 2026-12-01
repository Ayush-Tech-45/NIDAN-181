import { AlertTriangle, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import type { IngestedDataset } from '../../types/nidan';
import { ALL_CANONICAL_COLUMNS, REQUIRED_COLUMNS } from '../../utils/csvProcessor';

interface ValidationAndCleaningPanelProps {
  dataset: IngestedDataset;
}

export function ValidationAndCleaningPanel({ dataset }: ValidationAndCleaningPanelProps) {
  const { validation, cleaning, analytics } = dataset;

  const totalRows = Math.max(1, analytics.totalComplaints);
  const nonEmptyRate = Math.round(
    ((analytics.totalComplaints - cleaning.emptyRowsDetected) / totalRows) * 100
  );
  const uniqueIdRate = Math.round(
    ((analytics.totalComplaints - cleaning.duplicateIdCount) / totalRows) * 100
  );
  const dateValidityRate = Math.round(
    ((analytics.validRecordCount - Math.min(analytics.validRecordCount, cleaning.invalidDateCount)) /
      Math.max(1, analytics.validRecordCount)) *
      100
  );
  const fieldCompletenessRate = Math.max(0, Math.round(100 - analytics.missingDataPct));

  const qualityIndicators = [
    { label: 'Non-Empty Row Rate', pct: nonEmptyRate },
    { label: 'Complaint ID Uniqueness', pct: Math.max(0, uniqueIdRate) },
    { label: 'Date Format Validity', pct: Math.max(0, dateValidityRate) },
    { label: 'Field Completeness', pct: fieldCompletenessRate },
  ];

  const columnsWithMissing = ALL_CANONICAL_COLUMNS.filter(
    (col) => cleaning.missingFieldStats[col] > 0
  );

  return (
    <section
      aria-label="Schema validation and data cleaning summary"
      className="grid grid-cols-1 gap-5 xl:grid-cols-12"
    >
      {/* Validation Report */}
      <div className="glass-surface xl:col-span-5 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-50">
              Schema Validation Report
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Evaluated against the 11-field NIDAN 181 canonical grievance schema
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
              validation.isSchemaValid ? 'text-cyan-300' : 'text-rose-300'
            }`}
          >
            {validation.isSchemaValid ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            )}
            {validation.isSchemaValid ? 'Schema Valid' : 'Missing Required Columns'}
          </span>
        </div>

        <div className="mt-4 space-y-2 text-xs">
          {validation.messages.map((msg, i) => (
            <p
              key={i}
              className="rounded-lg border border-slate-800/80 bg-[#080E1E] px-3 py-2 leading-relaxed text-slate-300"
            >
              {msg}
            </p>
          ))}
        </div>

        <div className="mt-4 border-t border-slate-800/70 pt-3.5 text-xs">
          <p className="font-medium text-slate-300">Column Mapping Status</p>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
            {ALL_CANONICAL_COLUMNS.map((col) => {
              const isPresent = validation.presentColumns.includes(col);
              const isReq = REQUIRED_COLUMNS.includes(col);
              return (
                <div key={col} className="flex items-center justify-between gap-2">
                  <span className="font-mono text-slate-300 truncate">{col}</span>
                  <span
                    className={
                      isPresent
                        ? 'text-cyan-300'
                        : isReq
                          ? 'text-rose-300 font-semibold'
                          : 'text-slate-500'
                    }
                  >
                    {isPresent ? 'Present' : isReq ? 'Missing Req' : 'Optional'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Data Cleaning & Quality Indicators */}
      <div className="glass-surface xl:col-span-7 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-50">
                Preprocessing &amp; Data Quality Summary
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Non-destructive cleaning audit — all {analytics.totalComplaints} uploaded rows preserved
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              0 Rows Discarded
            </span>
          </div>

          {/* Cleaning Counters */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3">
              <span className="text-slate-400">Whitespace Normalized</span>
              <p className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                {cleaning.whitespaceNormalizedFields}
              </p>
              <span className="text-[11px] text-slate-500">cells trimmed</span>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3">
              <span className="text-slate-400">Empty Rows</span>
              <p className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
                {cleaning.emptyRowsDetected}
              </p>
              <span className="text-[11px] text-slate-500">flagged in preview</span>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3">
              <span className="text-slate-400">Duplicate IDs</span>
              <p className="mt-1 font-mono text-lg font-bold text-rose-300 tabular-nums">
                {cleaning.duplicateIdCount}
              </p>
              <span className="text-[11px] text-slate-500 truncate block">
                {cleaning.duplicateIds.length > 0
                  ? cleaning.duplicateIds.join(', ')
                  : 'none found'}
              </span>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3">
              <span className="text-slate-400">Invalid Dates</span>
              <p className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
                {cleaning.invalidDateCount}
              </p>
              <span className="text-[11px] text-slate-500">date checks</span>
            </div>
          </div>

          {/* Quality Indicator Bars */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {qualityIndicators.map((ind) => (
              <div key={ind.label} className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>{ind.label}</span>
                  <span className="font-mono tabular-nums text-cyan-300">{ind.pct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                    style={{ width: `${ind.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Missing Field Breakdown */}
        <div className="mt-5 border-t border-slate-800/70 pt-3.5 text-xs">
          <div className="flex items-center justify-between gap-2 text-slate-300">
            <span className="font-medium inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              Missing Value Breakdown
            </span>
            <span className="font-mono text-slate-400 tabular-nums">
              {cleaning.totalMissingCells} missing / {cleaning.totalCellsEvaluated} cells
            </span>
          </div>
          {columnsWithMissing.length === 0 ? (
            <p className="mt-1.5 text-slate-400">No missing values across mapped columns.</p>
          ) : (
            <p className="mt-1.5 font-mono text-slate-400 leading-relaxed">
              {columnsWithMissing
                .map((col) => `${col}: ${cleaning.missingFieldStats[col]}`)
                .join(' · ')}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
