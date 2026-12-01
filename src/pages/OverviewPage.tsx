import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  FileText,
  GitBranch,
  MapPin,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HotspotMapSvg } from '../components/charts/HotspotMapSvg';
import { KpiCard } from '../components/ui/KpiCard';
import { ErrorState, LoadingSkeleton } from '../components/ui/StateViews';
import { SyntheticNoticeBanner } from '../components/ui/SyntheticNoticeBanner';
import { nidanApi } from '../services/api';
import type {
  DashboardOverviewPayload,
  GeographicHotspot,
  NavPageId,
} from '../types/nidan';
import { formatCompactNumber } from '../utils/analytics';

interface OverviewPageProps {
  onNavigate: (page: NavPageId) => void;
  searchQuery: string;
}

export function OverviewPage({ onNavigate, searchQuery }: OverviewPageProps) {
  const [data, setData] = useState<DashboardOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trendMode, setTrendMode] = useState<'all' | 'recurring'>('all');
  const [selectedHotspot, setSelectedHotspot] = useState<GeographicHotspot | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await nidanApi.getOverview();
      setData(payload);
      setSelectedHotspot((prev) => prev ?? payload.hotspots[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading) {
    return <LoadingSkeleton variant="dashboard" />;
  }

  if (error || !data) {
    return (
      <ErrorState
        message={error ?? 'No overview payload returned from API.'}
        onRetry={loadOverview}
      />
    );
  }

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredEmerging = normalizedSearch
    ? data.emergingIssues.filter(
        (i) =>
          i.topic.toLowerCase().includes(normalizedSearch) ||
          i.department.toLowerCase().includes(normalizedSearch) ||
          i.district.toLowerCase().includes(normalizedSearch)
      )
    : data.emergingIssues;

  const filteredFindings = normalizedSearch
    ? data.recentFindings.filter(
        (f) =>
          f.title.toLowerCase().includes(normalizedSearch) ||
          f.department.toLowerCase().includes(normalizedSearch) ||
          f.district.toLowerCase().includes(normalizedSearch)
      )
    : data.recentFindings;

  const activeSpot = selectedHotspot ?? data.hotspots[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-300">
            Systemic grievance intelligence across repeat clusters, causal bottlenecks, and preventive interventions.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-800 bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/45 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <RefreshCw className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
          Refresh Baseline
        </button>
      </div>

      <SyntheticNoticeBanner compact note={data.datasetMeta.disclaimer} />

      {/* 4-Column KPI Strip */}
      <section aria-label="Key grievance metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Grievances Analysed"
          value={data.kpis.totalGrievancesAnalysed.toLocaleString('en-IN')}
          sublabel="12-mo intake"
          trendText={`${data.kpis.totalGrievancesDeltaPct}% MoM`}
          trendDirection="down"
          tone="cyan"
          icon={<FileText className="h-5 w-5" />}
          onClick={() => onNavigate('data-intelligence')}
        />
        <KpiCard
          label="Recurring Complaints"
          value={data.kpis.recurringComplaints.toLocaleString('en-IN')}
          sublabel={`${data.kpis.recurringSharePct}% of total`}
          trendText="Repeat clusters"
          trendDirection="up"
          tone="violet"
          icon={<Activity className="h-5 w-5" />}
          onClick={() => onNavigate('pattern-detection')}
        />
        <KpiCard
          label="Identified Root Causes"
          value={data.kpis.identifiedRootCauses}
          sublabel={`${data.kpis.rootCausesNewThisMonth} new this cycle`}
          trendText="Mapped"
          trendDirection="neutral"
          tone="amber"
          icon={<GitBranch className="h-5 w-5" />}
          onClick={() => onNavigate('root-cause')}
        />
        <KpiCard
          label="High-Risk Hotspots"
          value={data.kpis.highRiskHotspots}
          sublabel={`${data.kpis.criticalDistrictsCount} critical zones`}
          trendText="District view"
          trendDirection="up"
          tone="rose"
          icon={<MapPin className="h-5 w-5" />}
          onClick={() => onNavigate('geographic')}
        />
      </section>

      {/* Primary Charts Row */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Complaint Trends Chart */}
        <div className="glass-surface xl:col-span-7 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-50">
                Complaint Trends &amp; Repeat Prevention
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Monthly total intake vs recurring complaints and prevented repeats (Synthetic)
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#080E1E] p-1">
              <button
                type="button"
                onClick={() => setTrendMode('all')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  trendMode === 'all'
                    ? 'bg-violet-600/30 text-slate-50 border border-violet-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                All Series
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('recurring')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  trendMode === 'recurring'
                    ? 'bg-violet-600/30 text-slate-50 border border-violet-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Repeat Focus
              </button>
            </div>
          </div>

          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.trendsSeries} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradRecurring" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradPrevented" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22D3EE" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis
                  dataKey="month"
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => formatCompactNumber(v)}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1224',
                    borderColor: 'rgba(139, 92, 246, 0.35)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                />
                {trendMode === 'all' && (
                  <Area
                    type="monotone"
                    dataKey="totalGrievances"
                    name="Total Grievances"
                    stroke="#8B5CF6"
                    strokeWidth={2}
                    fill="url(#gradTotal)"
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="recurringComplaints"
                  name="Recurring Complaints"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  fill="url(#gradRecurring)"
                />
                <Area
                  type="monotone"
                  dataKey="preventedRepeats"
                  name="Prevented Repeats"
                  stroke="#22D3EE"
                  strokeWidth={2}
                  fill="url(#gradPrevented)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-5 border-t border-slate-800/70 pt-3 text-xs text-slate-400">
            {trendMode === 'all' && (
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-violet-500" aria-hidden="true" />
                Total Grievances
              </span>
            )}
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
              Recurring Complaints
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400" aria-hidden="true" />
              Prevented Repeats
            </span>
          </div>
        </div>

        {/* Department-wise Analysis */}
        <div className="glass-surface xl:col-span-5 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-50">
                Department-wise Analysis
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Total volume vs recurring share across departments
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('data-intelligence')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
            >
              Inspect Records
            </button>
          </div>

          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.departmentAnalysis}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => formatCompactNumber(v)}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  width={98}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1224',
                    borderColor: 'rgba(139, 92, 246, 0.35)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                />
                <Bar dataKey="total" name="Total Grievances" fill="#6D28D9" radius={[0, 4, 4, 0]} barSize={10} />
                <Bar dataKey="recurring" name="Recurring" fill="#22D3EE" radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex items-center gap-5 border-t border-slate-800/70 pt-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-violet-700" aria-hidden="true" />
              Total Grievances
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400" aria-hidden="true" />
              Recurring Share
            </span>
          </div>
        </div>
      </section>

      {/* Geographic Preview + Emerging Issues */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Geographic Intelligence Map Preview */}
        <div className="glass-surface xl:col-span-7 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-50">
                Geographic Intelligence Map
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Click any demonstration zone node to inspect repeat-complaint density
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('geographic')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
            >
              Open Geographic View
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <HotspotMapSvg
            hotspots={data.hotspots}
            selectedId={activeSpot?.id ?? null}
            onSelect={(spot) => setSelectedHotspot(spot)}
            heightClass="h-64"
          />

          {activeSpot && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/70 pt-3.5 text-xs">
              <div>
                <p className="font-semibold text-slate-100">{activeSpot.district}</p>
                <p className="mt-0.5 text-slate-400">
                  {activeSpot.division} · Top Signal: {activeSpot.topCategory}
                </p>
              </div>
              <div className="flex items-center gap-5 font-mono tabular-nums">
                <div>
                  <span className="text-slate-400">Risk: </span>
                  <span className="font-semibold text-amber-300">{activeSpot.riskTier}</span>
                </div>
                <div>
                  <span className="text-slate-400">Repeat Rate: </span>
                  <span className="font-semibold text-cyan-300">{activeSpot.repeatRatePct}%</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Emerging Issues */}
        <div className="glass-surface xl:col-span-5 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-50">
                Emerging Issues
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Fastest-growing synthetic complaint clusters
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pattern-detection')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
            >
              View Patterns
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-800/70">
            {filteredEmerging.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No emerging issues match "{searchQuery}".
              </p>
            ) : (
              filteredEmerging.map((issue) => (
                <div key={issue.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-slate-100 leading-snug">
                      {issue.topic}
                    </p>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                      +{issue.growthPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>{issue.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>{issue.district}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {issue.recentCount} filings ({issue.timeframe})
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Bottom Row: Recent Intelligence Findings + Preventive Action Summary */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Recent Intelligence Findings */}
        <div className="glass-surface xl:col-span-7 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-50">
                Recent Intelligence Findings
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Deterministic synthetic baseline correlations (Stage-2 Gemini synthesis upcoming)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('root-cause')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
            >
              Root Causes
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-800/70">
            {filteredFindings.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No baseline findings match "{searchQuery}".
              </p>
            ) : (
              filteredFindings.map((finding) => (
                <article key={finding.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">{finding.title}</h3>
                    <span
                      className={`text-xs font-medium ${
                        finding.severity === 'Critical'
                          ? 'text-rose-300'
                          : finding.severity === 'High'
                            ? 'text-amber-300'
                            : 'text-cyan-300'
                      }`}
                    >
                      {finding.severity} Priority
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {finding.summary}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>{finding.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>{finding.district}</span>
                    <span aria-hidden="true">·</span>
                    <span>{finding.findingBasis}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{finding.discoveredAt}</span>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>

        {/* Preventive Action Summary */}
        <div className="glass-surface xl:col-span-5 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-50">
                  Preventive Action Summary
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Systemic interventions tracked against repeat causes
                </p>
              </div>
              <ShieldCheck className="h-5 w-5 text-cyan-400 shrink-0" aria-hidden="true" />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3.5">
                <p className="text-xs text-slate-400">Active Interventions</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-50 tabular-nums">
                  {data.preventiveSummary.totalActions}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3.5">
                <p className="text-xs text-slate-400">Est. Repeat Reduction</p>
                <p className="mt-1 font-display text-2xl font-bold text-cyan-300 tabular-nums">
                  {data.preventiveSummary.avgEstReductionPct}%
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300">
                  <span>Overall Portfolio Progress</span>
                  <span className="font-mono tabular-nums">{data.preventiveSummary.avgProgressPct}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                    style={{ width: `${data.preventiveSummary.avgProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                <div className="rounded-lg border border-slate-800/70 bg-slate-900/50 py-2.5">
                  <p className="font-mono text-base font-semibold text-cyan-300 tabular-nums">
                    {data.preventiveSummary.completed}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Completed</p>
                </div>
                <div className="rounded-lg border border-slate-800/70 bg-slate-900/50 py-2.5">
                  <p className="font-mono text-base font-semibold text-violet-300 tabular-nums">
                    {data.preventiveSummary.inProgress}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">In Progress</p>
                </div>
                <div className="rounded-lg border border-slate-800/70 bg-slate-900/50 py-2.5">
                  <p className="font-mono text-base font-semibold text-slate-300 tabular-nums">
                    {data.preventiveSummary.planned}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Planned</p>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('preventive-actions')}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-violet-500/40 bg-violet-600/20 px-4 py-2.5 text-sm font-medium text-violet-100 transition-colors hover:bg-violet-600/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            Manage Preventive Interventions
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
