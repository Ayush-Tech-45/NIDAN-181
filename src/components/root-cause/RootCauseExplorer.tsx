import { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Filter,
  GitBranch,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type {
  ClusterRootCauseAnalysisResult,
  DatasetRootCauseReviewStore,
  EvidenceStrengthLevel,
  RootCauseExplorerFilter,
} from '../../types/nidan';
import { filterRootCauseItems } from '../../utils/rootCauseHelpers';
import {
  EvidenceStrengthTag,
  HypothesisStatusTag,
  ProvenanceTag,
} from './TransparencyBadges';

interface RootCauseExplorerProps {
  analyses: ClusterRootCauseAnalysisResult[];
  reviewStore: DatasetRootCauseReviewStore;
  filter: RootCauseExplorerFilter;
  globalSearchQuery: string;
  onChangeFilter: (next: RootCauseExplorerFilter) => void;
  onInspectHypothesis: (clusterId: string, hypothesisId: string) => void;
}

export function RootCauseExplorer({
  analyses,
  reviewStore,
  filter,
  globalSearchQuery,
  onChangeFilter,
  onInspectHypothesis,
}: RootCauseExplorerProps) {
  const filterOptions = useMemo(() => {
    const districts = new Set<string>();
    const departments = new Set<string>();
    const categories = new Set<string>();

    for (const analysis of analyses) {
      categories.add(analysis.category);
      departments.add(analysis.department);
      for (const h of analysis.hypotheses) {
        if (h.affectedDistrict) districts.add(h.affectedDistrict);
        if (h.relevantDepartment) departments.add(h.relevantDepartment);
      }
    }

    return {
      districts: Array.from(districts).sort(),
      departments: Array.from(departments).sort(),
      categories: Array.from(categories).sort(),
    };
  }, [analyses]);

  const items = useMemo(
    () => filterRootCauseItems(analyses, reviewStore, filter, globalSearchQuery),
    [analyses, reviewStore, filter, globalSearchQuery]
  );

  if (analyses.length === 0) {
    return (
      <section className="rounded-xl border border-slate-800/80 bg-[#0B1224] px-6 py-10 text-center">
        <GitBranch className="mx-auto h-8 w-8 text-violet-400/80" aria-hidden="true" />
        <h3 className="mt-3 font-display text-sm font-semibold text-slate-100">
          No Clusters Analysed Yet
        </h3>
        <p className="mx-auto mt-1.5 max-w-lg text-xs text-slate-400">
          Select a recurring complaint cluster above and run Gemini AI Root Cause Synthesis to
          populate explainable hypotheses, competing alternatives, and preventive recommendations.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Root cause explorer" className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="glass-surface rounded-xl border border-slate-800/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-50">
              Root Cause Explorer ({items.length} hypothesis{items.length === 1 ? '' : 'es'})
            </h2>
          </div>
          <button
            type="button"
            onClick={() =>
              onChangeFilter({
                searchQuery: '',
                district: 'All',
                department: 'All',
                category: 'All',
                evidenceStrength: 'All',
              })
            }
            className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search root cause hypotheses"
              value={filter.searchQuery}
              onChange={(e) => onChangeFilter({ ...filter, searchQuery: e.target.value })}
              placeholder="Search hypothesis, ID, ward..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#080E1E] py-2 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by district"
            value={filter.district}
            onChange={(e) => onChangeFilter({ ...filter, district: e.target.value })}
            className="rounded-lg border border-slate-700/80 bg-[#080E1E] px-3 py-2 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Districts</option>
            {filterOptions.districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by department"
            value={filter.department}
            onChange={(e) => onChangeFilter({ ...filter, department: e.target.value })}
            className="rounded-lg border border-slate-700/80 bg-[#080E1E] px-3 py-2 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Departments</option>
            {filterOptions.departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={filter.category}
            onChange={(e) => onChangeFilter({ ...filter, category: e.target.value })}
            className="rounded-lg border border-slate-700/80 bg-[#080E1E] px-3 py-2 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Categories</option>
            {filterOptions.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by evidence strength"
            value={filter.evidenceStrength}
            onChange={(e) =>
              onChangeFilter({
                ...filter,
                evidenceStrength: e.target.value as EvidenceStrengthLevel | 'All',
              })
            }
            className="rounded-lg border border-slate-700/80 bg-[#080E1E] px-3 py-2 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Evidence Strengths</option>
            <option value="Strong Evidence">Strong Evidence</option>
            <option value="Moderate Evidence">Moderate Evidence</option>
            <option value="Weak Evidence">Weak Evidence</option>
            <option value="Insufficient Evidence">Insufficient Evidence</option>
          </select>
        </div>
      </div>

      {/* Hypothesis Cards */}
      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1224] px-6 py-8 text-center text-xs text-slate-400">
          No generated hypotheses match your current search or filter criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map(({ analysis, hypothesis, alternativeHypotheses, linkedRecommendations, reviewState }) => {
            const approvedRecsCount = linkedRecommendations.filter((r) => {
              const st = reviewStore.recommendations[r.recommendationId]?.status;
              return st === 'approved' || st === 'modified';
            }).length;

            return (
              <article
                key={hypothesis.hypothesisId}
                className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ProvenanceTag kind="gemini-hypothesis" />
                      {reviewState.status !== 'pending' && <ProvenanceTag kind="human-verified" />}
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {hypothesis.isAlternative ? 'Alternative Hypothesis' : 'Primary Hypothesis'} ·{' '}
                      {hypothesis.hypothesisId}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300 font-mono">
                    <span>{analysis.clusterId}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-violet-300">{analysis.category}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-300">{hypothesis.relevantDepartment}</span>
                  </div>

                  <h3 className="font-display text-base font-semibold text-slate-50 leading-snug">
                    {hypothesis.title}
                  </h3>

                  <p className="text-xs leading-relaxed text-slate-300 line-clamp-3">
                    {hypothesis.explanation}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <EvidenceStrengthTag strength={hypothesis.evidenceStrength} />
                    <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-200">
                      {hypothesis.confidenceIndicator}
                    </span>
                    <HypothesisStatusTag status={reviewState.status} />
                  </div>

                  <div className="rounded-lg border border-slate-800/90 bg-[#080E1E] p-3 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                        {hypothesis.affectedDistrict} · {hypothesis.affectedLocation}
                      </span>
                      <span className="font-mono tabular-nums text-cyan-300">
                        {hypothesis.evidenceCoverage
                          ? `${hypothesis.evidenceCoverage.supportingRecords}/${hypothesis.evidenceCoverage.recordsAnalyzed} supporting`
                          : `${hypothesis.supportingComplaintIds.length} supporting ID(s)`}
                      </span>
                    </div>
                    {hypothesis.evidenceCoverage && (
                      <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                        Coverage: {hypothesis.evidenceCoverage.supportingRecords} support ·{' '}
                        {hypothesis.evidenceCoverage.contradictoryRecords} contra ·{' '}
                        {hypothesis.evidenceCoverage.neutralRecords} neutral ·{' '}
                        {hypothesis.evidenceCoverage.insufficientEvidenceRecords} insufficient
                      </p>
                    )}
                    {hypothesis.supportingComplaintIds.length > 0 && (
                      <p className="font-mono text-[11px] text-slate-300 truncate">
                        Cited IDs: {hypothesis.supportingComplaintIds.slice(0, 5).join(', ')}
                        {hypothesis.supportingComplaintIds.length > 5
                          ? ` +${hypothesis.supportingComplaintIds.length - 5} more`
                          : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                    <span>{alternativeHypotheses.length} competing alt(s)</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                      {linkedRecommendations.length} rec(s) ({approvedRecsCount} officer-approved)
                    </span>
                    {reviewState.analystNotes && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Note logged
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectHypothesis(analysis.clusterId, hypothesis.hypothesisId)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/45 bg-violet-600/25 px-3.5 py-1.5 text-xs font-semibold text-violet-100 hover:bg-violet-600/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    Inspect Full Analysis (A–I)
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
