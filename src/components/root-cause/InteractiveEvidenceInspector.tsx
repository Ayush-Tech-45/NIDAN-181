import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Database,
  FileSearch,
  Search,
} from 'lucide-react';
import type {
  EvidenceClassification,
  EvidenceCoverageMetrics,
  HypothesisRecordEvidence,
} from '../../types/nidan';
import { EvidenceClassificationTag, ProvenanceTag } from './TransparencyBadges';

interface InteractiveEvidenceInspectorProps {
  hypothesisId: string;
  clusterId: string;
  datasetName?: string;
  recordEvidence: HypothesisRecordEvidence[];
  evidenceCoverage: EvidenceCoverageMetrics;
}

type FilterTab = 'All' | EvidenceClassification;

const CLASSIFICATION_TABS: FilterTab[] = [
  'All',
  'Supporting Evidence',
  'Contradictory Evidence',
  'Neutral Evidence',
  'Insufficient Evidence',
];

export function InteractiveEvidenceInspector({
  hypothesisId,
  clusterId,
  datasetName,
  recordEvidence,
  evidenceCoverage,
}: InteractiveEvidenceInspectorProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [query, setQuery] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  const countsByTab: Record<FilterTab, number> = {
    All: evidenceCoverage.recordsAnalyzed,
    'Supporting Evidence': evidenceCoverage.supportingRecords,
    'Contradictory Evidence': evidenceCoverage.contradictoryRecords,
    'Neutral Evidence': evidenceCoverage.neutralRecords,
    'Insufficient Evidence': evidenceCoverage.insufficientEvidenceRecords,
  };

  const filteredRecords = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return recordEvidence.filter((rec) => {
      if (activeTab !== 'All' && rec.classification !== activeTab) {
        return false;
      }
      if (!needle) return true;
      const haystack = [
        rec.complaintId,
        rec.complaintText,
        rec.district,
        rec.location,
        rec.department,
        rec.category,
        rec.complaintDate,
        rec.status,
        rec.rationale,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [recordEvidence, activeTab, query]);

  const toggleExpanded = (key: string) => {
    setExpandedKeys((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const expandVisible = () => {
    const next: Record<string, boolean> = { ...expandedKeys };
    for (const rec of filteredRecords.slice(0, 20)) {
      next[`${rec.rowIndex}-${rec.complaintId}`] = true;
    }
    setExpandedKeys(next);
  };

  const collapseAll = () => {
    setExpandedKeys({});
  };

  const analyzed = evidenceCoverage.recordsAnalyzed || 1;
  const pctSupport = (evidenceCoverage.supportingRecords / analyzed) * 100;
  const pctContra = (evidenceCoverage.contradictoryRecords / analyzed) * 100;
  const pctNeutral = (evidenceCoverage.neutralRecords / analyzed) * 100;
  const pctInsuff = (evidenceCoverage.insufficientEvidenceRecords / analyzed) * 100;

  return (
    <section
      aria-label="Section B: Evidence-to-Hypothesis Traceability & Interactive Inspector"
      className="glass-surface rounded-xl border border-slate-800/80 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
            Section B · Evidence-to-Hypothesis Traceability &amp; Interactive Evidence Inspector
          </p>
          <h3 className="mt-1 font-display text-sm font-semibold text-slate-100">
            Source Complaint Records Mapped to {hypothesisId} ({clusterId})
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Every analyzed record in the cluster is classified into a single mutually exclusive
            evidence category with zero duplicate counting. Expand any card to inspect full source
            CSV fields and mapping rationale.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <ProvenanceTag kind="observed" />
          <ProvenanceTag kind="gemini-hypothesis" />
        </div>
      </div>

      {/* Evidence Coverage Indicators */}
      <div
        aria-label="Evidence coverage metrics"
        className="rounded-xl border border-slate-800 bg-[#080E1E] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-100 flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            Evidence Coverage &amp; Non-Overlapping Classification Breakdown
          </span>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            Cluster Coverage: {evidenceCoverage.recordsAnalyzed} /{' '}
            {evidenceCoverage.totalClusterRecords} records ({evidenceCoverage.coveragePctOfCluster}%)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          <div className="rounded-lg border border-slate-800 bg-[#0B1224] p-2.5">
            <span className="text-[11px] text-slate-400">Total in Cluster</span>
            <p className="mt-0.5 font-mono text-base font-bold text-slate-100 tabular-nums">
              {evidenceCoverage.totalClusterRecords}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0B1224] p-2.5">
            <span className="text-[11px] text-slate-400">Records Analyzed</span>
            <p className="mt-0.5 font-mono text-base font-bold text-violet-200 tabular-nums">
              {evidenceCoverage.recordsAnalyzed}
            </p>
          </div>
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 p-2.5">
            <span className="text-[11px] text-cyan-300">Supporting</span>
            <p className="mt-0.5 font-mono text-base font-bold text-cyan-200 tabular-nums">
              {evidenceCoverage.supportingRecords}
            </p>
          </div>
          <div className="rounded-lg border border-rose-500/30 bg-rose-950/15 p-2.5">
            <span className="text-[11px] text-rose-300">Contradictory</span>
            <p className="mt-0.5 font-mono text-base font-bold text-rose-200 tabular-nums">
              {evidenceCoverage.contradictoryRecords}
            </p>
          </div>
          <div className="rounded-lg border border-slate-700/80 bg-[#0B1224] p-2.5">
            <span className="text-[11px] text-slate-300">Neutral</span>
            <p className="mt-0.5 font-mono text-base font-bold text-slate-200 tabular-nums">
              {evidenceCoverage.neutralRecords}
            </p>
          </div>
          <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-2.5">
            <span className="text-[11px] text-amber-300">Insufficient</span>
            <p className="mt-0.5 font-mono text-base font-bold text-amber-200 tabular-nums">
              {evidenceCoverage.insufficientEvidenceRecords}
            </p>
          </div>
        </div>

        {/* Segmented Coverage Bar */}
        <div className="space-y-1.5">
          <div
            aria-label="Classification proportion bar"
            className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800"
          >
            {pctSupport > 0 && (
              <div
                style={{ width: `${pctSupport}%` }}
                className="bg-cyan-400"
                title={`Supporting: ${evidenceCoverage.supportingRecords}`}
              />
            )}
            {pctContra > 0 && (
              <div
                style={{ width: `${pctContra}%` }}
                className="bg-rose-400"
                title={`Contradictory: ${evidenceCoverage.contradictoryRecords}`}
              />
            )}
            {pctNeutral > 0 && (
              <div
                style={{ width: `${pctNeutral}%` }}
                className="bg-slate-500"
                title={`Neutral: ${evidenceCoverage.neutralRecords}`}
              />
            )}
            {pctInsuff > 0 && (
              <div
                style={{ width: `${pctInsuff}%` }}
                className="bg-amber-400"
                title={`Insufficient: ${evidenceCoverage.insufficientEvidenceRecords}`}
              />
            )}
          </div>
          {evidenceCoverage.unexaminedClusterRecords > 0 && (
            <p className="text-[11px] text-amber-200/90 font-mono">
              Note: {evidenceCoverage.unexaminedClusterRecords} additional record(s) in {clusterId}{' '}
              exceeded the {evidenceCoverage.recordsAnalyzed}-record analysis window.
            </p>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter evidence by classification">
          {CLASSIFICATION_TABS.map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-violet-400/70 bg-violet-500/25 text-white'
                    : 'border-slate-800 bg-[#080E1E] text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {tab === 'All' ? 'All Analyzed' : tab.replace(' Evidence', '')} (
                <span className="font-mono tabular-nums">{countsByTab[tab]}</span>)
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Filter evidence records"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, location, text..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#080E1E] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={expandVisible}
            className="rounded-lg border border-slate-700/80 bg-[#080E1E] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="rounded-lg border border-slate-700/80 bg-[#080E1E] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-slate-600 hover:text-white"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* Expandable Evidence Cards */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-6 text-center text-xs text-slate-400">
          No complaint records match the selected classification or search filter.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          {filteredRecords.map((item) => {
            const cardKey = `${item.rowIndex}-${item.complaintId}`;
            const isExpanded = Boolean(expandedKeys[cardKey]);

            const borderCls =
              item.classification === 'Supporting Evidence'
                ? 'border-cyan-500/35 bg-cyan-950/10'
                : item.classification === 'Contradictory Evidence'
                  ? 'border-rose-500/35 bg-rose-950/10'
                  : item.classification === 'Insufficient Evidence'
                    ? 'border-amber-500/30 bg-amber-950/10'
                    : 'border-slate-800/90 bg-[#080E1E]';

            return (
              <article
                key={cardKey}
                className={`rounded-xl border p-3.5 text-xs transition-colors ${borderCls}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="font-semibold text-cyan-300">{item.complaintId}</span>
                    <EvidenceClassificationTag classification={item.classification} />
                    <span className="text-violet-300">{item.detectedLanguage}</span>
                    {item.isReopened && (
                      <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                        Reopened
                      </span>
                    )}
                    <span className="text-slate-400 tabular-nums">
                      {item.similarityToClusterPct}% cluster sim
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpanded(cardKey)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0B1224] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-violet-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <FileSearch className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                    {isExpanded ? 'Hide Source Record' : 'Inspect Source Record'}
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Required Visible Record Metadata */}
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg border border-slate-800/80 bg-[#0B1224]/75 px-3 py-2 text-[11px] sm:grid-cols-5">
                  <div>
                    <span className="text-slate-500">Complaint Date:</span>{' '}
                    <span className="font-mono text-slate-200">{item.complaintDate || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Location:</span>{' '}
                    <span className="text-slate-200">
                      {item.district} · {item.location}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Department:</span>{' '}
                    <span className="text-slate-200">{item.department}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Category:</span>{' '}
                    <span className="text-violet-200">{item.category}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Status:</span>{' '}
                    <span className="text-slate-200">{item.status}</span>
                  </div>
                </div>

                <p className="mt-2 text-slate-100 leading-relaxed">{item.complaintText}</p>

                {/* Expandable Traceability & Source Record Reference */}
                {isExpanded && (
                  <div className="mt-3 space-y-2.5 border-t border-slate-800/80 pt-3">
                    <div className="rounded-lg border border-violet-500/25 bg-violet-950/15 p-2.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-violet-200">
                          Classification Relationship to {hypothesisId}
                        </span>
                        <ProvenanceTag kind="gemini-hypothesis" />
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">{item.rationale}</p>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-[#0B1224] p-2.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-200">
                          Source Record Reference (Original Dataset Row #{item.rowIndex})
                        </span>
                        <ProvenanceTag kind="observed" />
                      </div>
                      <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-300 sm:grid-cols-4">
                        <div>
                          <span className="text-slate-500">Dataset:</span>{' '}
                          <span className="text-slate-200">{datasetName || 'Uploaded CSV'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Row Index:</span>{' '}
                          <span className="text-cyan-300">#{item.rowIndex}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Resolution Date:</span>{' '}
                          <span>{item.resolutionDate || 'Not resolved'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Repeat Count:</span>{' '}
                          <span>{item.repeatCount}x</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Reopened Flag:</span>{' '}
                          <span>{item.isReopened ? 'Yes' : 'No'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Pattern Basis:</span>{' '}
                          <span>{item.matchTypeLabel}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">District:</span>{' '}
                          <span>{item.district}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Ward / Location:</span>{' '}
                          <span>{item.location}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
