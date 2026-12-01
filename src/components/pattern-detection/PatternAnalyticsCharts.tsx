import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, Copy, GitCompare, Layers, RotateCcw } from 'lucide-react';
import type { PatternAnalysisResult } from '../../types/nidan';

interface PatternAnalyticsChartsProps {
  analysis: PatternAnalysisResult;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#0B1224',
  borderColor: 'rgba(139, 92, 246, 0.35)',
  borderRadius: '10px',
  fontSize: '12px',
  color: '#f1f5f9',
};

function shortenLabel(value: string, maxLen = 18): string {
  return value.length > maxLen ? `${value.slice(0, maxLen - 1)}…` : value;
}

export function PatternAnalyticsCharts({ analysis }: PatternAnalyticsChartsProps) {
  const { conceptDistinction, distributions, repeatIntervals } = analysis;

  const categoryData = distributions.byCategory.slice(0, 8).map((c) => ({
    ...c,
    shortName: shortenLabel(c.name, 16),
  }));

  const departmentData = distributions.byDepartment.slice(0, 8).map((d) => ({
    ...d,
    shortName: shortenLabel(d.name, 18),
  }));

  const districtData = distributions.byDistrict.slice(0, 12).map((d) => ({
    ...d,
    shortName: shortenLabel(d.name, 12),
  }));

  return (
    <div className="space-y-6">
      {/* Analytical Concept Distinction Strip */}
      <section aria-label="Pattern taxonomy distinction" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Potential Duplicate Rows</span>
            <Copy className="h-4 w-4 text-rose-400" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-display text-xl font-bold text-slate-50 tabular-nums">
            {conceptDistinction.potentialDuplicateRows} records
          </p>
          <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
            Same text, location &amp; within temporal window (or duplicate ID) — never auto-merged.
          </p>
        </div>

        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Semantic &amp; Concept Matches</span>
            <GitCompare className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-display text-xl font-bold text-cyan-300 tabular-nums">
            {conceptDistinction.semanticPairCount} text · {conceptDistinction.glossaryConceptPairCount} glossary
          </p>
          <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
            Lexical semantic pairs separated cleanly from glossary-only concept matches.
          </p>
        </div>

        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Reopened Complaints</span>
            <RotateCcw className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-display text-xl font-bold text-amber-300 tabular-nums">
            {conceptDistinction.reopenedComplaints} records
          </p>
          <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
            Cases explicitly marked reopened after initial closure (is_reopened / Reopened status).
          </p>
        </div>

        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Recurring Service Issues</span>
            <Layers className="h-4 w-4 text-violet-400" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-display text-xl font-bold text-violet-300 tabular-nums">
            {conceptDistinction.recurringServiceClusterRows} records
          </p>
          <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
            Repeated complaints across dates/locations grouped into recurring service-delivery issues.
          </p>
        </div>
      </section>

      {/* Repeat Intervals Summary Strip */}
      <section className="glass-surface rounded-xl border border-slate-800/80 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-slate-200 font-semibold">
            <Clock className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <span>Repeat Complaint Cadence (Calculated from Cluster Submission Dates)</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 font-mono tabular-nums">
            <span>
              <span className="text-slate-400">Mean Interval: </span>
              <strong className="text-cyan-300">
                {repeatIntervals.averageDaysBetweenRepeats !== null
                  ? `${repeatIntervals.averageDaysBetweenRepeats} days`
                  : 'N/A'}
              </strong>
            </span>
            <span>
              <span className="text-slate-400">Median Interval: </span>
              <strong className="text-violet-300">
                {repeatIntervals.medianDaysBetweenRepeats !== null
                  ? `${repeatIntervals.medianDaysBetweenRepeats} days`
                  : 'N/A'}
              </strong>
            </span>
            <span>
              <span className="text-slate-400">Shortest Gap: </span>
              <strong className="text-amber-300">
                {repeatIntervals.shortestIntervalDays !== null
                  ? `${repeatIntervals.shortestIntervalDays} days`
                  : 'N/A'}
              </strong>
            </span>
            <span>
              <span className="text-slate-400">Multi-date Clusters: </span>
              <strong className="text-slate-100">{repeatIntervals.clustersWithIntervals}</strong>
            </span>
          </div>
        </div>
      </section>

      {/* Row 1 Charts: Timeline + Category Distribution */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <h3 className="font-display text-sm font-semibold text-slate-50">
            Complaint Recurrence Timeline
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Chronological trajectory of total, clustered, and reopened complaints across valid dates
          </p>
          <div className="mt-4 h-72 w-full">
            {distributions.timeline.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No valid submission dates available for timeline plotting.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={distributions.timeline} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="p3TotalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="p3ClusterGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Area type="monotone" dataKey="total" name="Total Dated" stroke="#8B5CF6" strokeWidth={2} fill="url(#p3TotalGrad)" />
                  <Area type="monotone" dataKey="clustered" name="Clustered" stroke="#22D3EE" strokeWidth={2} fill="url(#p3ClusterGrad)" />
                  <Area type="monotone" dataKey="reopened" name="Reopened" stroke="#F59E0B" strokeWidth={1.8} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <h3 className="font-display text-sm font-semibold text-slate-50">
            Category-wise Pattern Distribution
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Clustered recurring volume and reopened cases per grievance category
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 4, right: 16, left: -12, bottom: 32 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend verticalAlign="top" wrapperStyle={{ fontSize: '12px', paddingBottom: '8px' }} />
                <Bar dataKey="clusterAppearances" name="Clustered" fill="#22D3EE" radius={[4, 4, 0, 0]} />
                <Bar dataKey="reopenedComplaints" name="Reopened" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 2 Charts: Department Recurring + District Distribution + Cluster Size Distribution */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <h3 className="font-display text-sm font-semibold text-slate-50">
            Department-wise Recurring Complaints
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Recurring and reopened complaints aggregated by department
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentData} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" horizontal={false} />
                <XAxis type="number" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={126}
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                <Bar dataKey="recurringComplaints" name="Recurring" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                <Bar dataKey="reopenedComplaints" name="Reopened" fill="#F59E0B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <h3 className="font-display text-sm font-semibold text-slate-50">
            District-wise Pattern Distribution
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Cluster appearances vs. reopened records across districts
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={districtData} margin={{ top: 8, right: 12, left: -14, bottom: 22 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend verticalAlign="top" wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                <Bar dataKey="clusterAppearances" name="In Clusters" fill="#22D3EE" radius={[4, 4, 0, 0]} />
                <Bar dataKey="reopenedComplaints" name="Reopened" fill="#F43F5E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <h3 className="font-display text-sm font-semibold text-slate-50">
            Cluster Size Distribution
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Number of detected clusters and grouped records per size tier
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributions.clusterSizes} margin={{ top: 8, right: 12, left: -14, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis dataKey="bucket" interval={0} stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend verticalAlign="top" wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                <Bar dataKey="clusterCount" name="Clusters" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="complaintCount" name="Complaints" fill="#22D3EE" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
