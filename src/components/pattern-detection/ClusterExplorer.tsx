import { useMemo, useState } from 'react';
import {
  Calendar,
  Eye,
  Layers,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import type { DetectedCluster, VerificationDecision } from '../../types/nidan';
import { EmptyState } from '../ui/StateViews';
import { AnalystDecisionBar, VerificationDecisionBadge } from './VerificationControls';

interface ClusterExplorerProps {
  clusters: DetectedCluster[];
  globalSearchQuery: string;
  verifications: Record<string, VerificationDecision>;
  onSetVerification: (itemId: string, decision: VerificationDecision) => void;
  onSelectCluster: (cluster: DetectedCluster) => void;
}

type ClusterSortBy = 'count' | 'similarity' | 'reopened' | 'latestDate';

export function ClusterExplorer({
  clusters,
  globalSearchQuery,
  verifications,
  onSetVerification,
  onSelectCluster,
}: ClusterExplorerProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState<ClusterSortBy>('count');

  const filterOptions = useMemo(() => {
    const districts = new Set<string>();
    const departments = new Set<string>();
    const categories = new Set<string>();
    for (const c of clusters) {
      departments.add(c.department);
      categories.add(c.primaryCategory);
      for (const d of c.affectedDistricts) {
        if (d.name !== 'Unspecified') districts.add(d.name);
      }
    }
    return {
      districts: Array.from(districts).sort(),
      departments: Array.from(departments).sort(),
      categories: Array.from(categories).sort(),
    };
  }, [clusters]);

  const effectiveSearch = (localSearch || globalSearchQuery).trim().toLowerCase();

  const visibleClusters = useMemo(() => {
    const filtered = clusters.filter((c) => {
      if (
        districtFilter !== 'All' &&
        !c.affectedDistricts.some((d) => d.name === districtFilter)
      ) {
        return false;
      }
      if (departmentFilter !== 'All' && c.department !== departmentFilter) {
        return false;
      }
      if (categoryFilter !== 'All' && c.primaryCategory !== categoryFilter) {
        return false;
      }
      if (!effectiveSearch) return true;

      const haystack = [
        c.clusterId,
        c.clusterName,
        c.department,
        c.primaryCategory,
        ...c.commonKeywords,
        ...c.affectedDistricts.map((d) => d.name),
        ...c.affectedLocations.map((l) => l.name),
        ...c.complaints.slice(0, 8).map((r) => `${r.complaint_id} ${r.complaint_text}`),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(effectiveSearch);
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'similarity':
          return b.averageSimilarityPct - a.averageSimilarityPct || b.complaintCount - a.complaintCount;
        case 'reopened':
          return b.reopenedCount - a.reopenedCount || b.complaintCount - a.complaintCount;
        case 'latestDate':
          return b.latestReportedDate.localeCompare(a.latestReportedDate) || b.complaintCount - a.complaintCount;
        case 'count':
        default:
          return b.complaintCount - a.complaintCount || b.reopenedCount - a.reopenedCount;
      }
    });
  }, [clusters, districtFilter, departmentFilter, categoryFilter, effectiveSearch, sortBy]);

  const resetFilters = () => {
    setLocalSearch('');
    setDistrictFilter('All');
    setDepartmentFilter('All');
    setCategoryFilter('All');
    setSortBy('count');
  };

  return (
    <section aria-label="Interactive cluster explorer" className="space-y-4">
      {/* Filter Toolbar */}
      <div className="glass-surface rounded-xl border border-slate-800/80 p-4 shadow-lg shadow-black/20">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <label htmlFor="cluster-search-input" className="sr-only">
              Search clusters
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="cluster-search-input"
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search cluster ID, Hindi/English text, keyword, location..."
              className="w-full rounded-lg border border-slate-800 bg-[#080E1E] py-2 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => setLocalSearch('')}
                aria-label="Clear cluster search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div>
            <label htmlFor="cluster-district-filter" className="sr-only">
              Filter by district
            </label>
            <select
              id="cluster-district-filter"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-xs text-slate-200 focus:border-violet-500/60 focus:outline-none"
            >
              <option value="All">All Districts</option>
              {filterOptions.districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cluster-department-filter" className="sr-only">
              Filter by department
            </label>
            <select
              id="cluster-department-filter"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-xs text-slate-200 focus:border-violet-500/60 focus:outline-none"
            >
              <option value="All">All Departments</option>
              {filterOptions.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <label htmlFor="cluster-category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="cluster-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-xs text-slate-200 focus:border-violet-500/60 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {filterOptions.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/70 pt-3 text-xs">
          <p className="text-slate-400 tabular-nums">
            Showing <strong className="text-slate-200">{visibleClusters.length}</strong> of{' '}
            <strong className="text-slate-200">{clusters.length}</strong> detected clusters
          </p>

          <div className="flex items-center gap-2">
            <label htmlFor="cluster-sort-select" className="text-slate-400">
              Sort by:
            </label>
            <select
              id="cluster-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ClusterSortBy)}
              className="rounded-lg border border-slate-800 bg-[#080E1E] px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-500/60 focus:outline-none"
            >
              <option value="count">Complaint Count</option>
              <option value="similarity">Average Similarity</option>
              <option value="reopened">Reopened Count</option>
              <option value="latestDate">Latest Reported Date</option>
            </select>
          </div>
        </div>
      </div>

      {/* Cluster Grid */}
      {visibleClusters.length === 0 ? (
        <EmptyState
          title="No grievance clusters match your filters"
          description="Try clearing the search query, selecting All departments/districts, or lowering the semantic similarity threshold."
          actionLabel="Reset Cluster Filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleClusters.map((cluster) => {
            const decision = verifications[cluster.clusterId] ?? 'pending';
            return (
              <article
                key={cluster.clusterId}
                className={`glass-surface rounded-xl border p-5 shadow-lg shadow-black/20 flex flex-col justify-between transition-colors ${
                  decision === 'irrelevant'
                    ? 'border-slate-800/50 opacity-65'
                    : decision === 'recurring_issue'
                      ? 'border-violet-400/45'
                      : decision === 'potential_duplicate'
                        ? 'border-rose-400/45'
                        : decision === 'related_semantic'
                          ? 'border-cyan-500/40'
                          : 'border-slate-800/80 hover:border-violet-500/40'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className="text-cyan-300 font-semibold">{cluster.clusterId}</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 text-violet-300 font-semibold">
                          <Layers className="h-3 w-3" aria-hidden="true" />
                          {cluster.classification}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-slate-300">{cluster.primaryCategory}</span>
                        <VerificationDecisionBadge decision={decision} />
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-slate-50 leading-snug">
                        {cluster.clusterName}
                      </h3>
                    </div>

                    <div className="shrink-0 text-right font-mono tabular-nums">
                      <span className="text-xs text-slate-400">Mean Similarity</span>
                      <p className="text-sm font-bold text-cyan-300">{cluster.averageSimilarityPct}%</p>
                    </div>
                  </div>

                  <p className="mt-1.5 text-[11px] font-mono text-slate-400">
                    Department: <span className="text-slate-200">{cluster.department}</span> · Basis:{' '}
                    <span className="text-cyan-300">{cluster.issueBasis}</span>
                  </p>

                  <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                    {cluster.evidenceSummary}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                      {cluster.affectedLocations
                        .slice(0, 2)
                        .map((l) => `${l.name} (${l.count})`)
                        .join(', ')}
                      {cluster.affectedLocations.length > 2 &&
                        ` +${cluster.affectedLocations.length - 2} loc`}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                      {cluster.firstReportedDate} → {cluster.latestReportedDate}
                      {cluster.spanDays !== null ? ` (${cluster.spanDays}d span)` : ''}
                    </span>
                  </div>

                  {cluster.commonKeywords.length > 0 && (
                    <p className="mt-2.5 text-[11px] text-slate-400">
                      Keywords:{' '}
                      <span className="font-mono text-slate-200">
                        {cluster.commonKeywords.slice(0, 6).join(' · ')}
                      </span>
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-800/70 pt-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    <div className="flex flex-wrap items-center gap-4">
                      <span>
                        <span className="text-slate-400">Reports: </span>
                        <strong className="text-slate-100">{cluster.complaintCount}</strong>
                      </span>
                      <span>
                        <span className="text-slate-400">Reopened: </span>
                        <strong className="text-amber-300">
                          {cluster.reopenedCount} ({cluster.reopenRatePct}%)
                        </strong>
                      </span>
                      <span>
                        <span className="text-slate-400">Repeat Signals: </span>
                        <strong className="text-violet-300">{cluster.totalRepeatSignals}</strong>
                      </span>
                      <span>
                        <span className="text-slate-400">Interval: </span>
                        <strong className="text-slate-200">
                          {cluster.avgIntervalDays !== null ? `${cluster.avgIntervalDays}d avg` : '—'}
                        </strong>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectCluster(cluster)}
                      className="inline-flex items-center gap-1 rounded-md border border-violet-500/45 bg-violet-600/25 px-2.5 py-1 text-[11px] font-semibold text-slate-50 hover:bg-violet-600/40"
                    >
                      <Eye className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                      Open Detail
                    </button>
                  </div>

                  <AnalystDecisionBar
                    itemId={cluster.clusterId}
                    decision={decision}
                    onSetVerification={onSetVerification}
                    compact
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
