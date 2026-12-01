import { useCallback, useEffect, useState } from 'react';
import { Download, FileBarChart2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/ui/StateViews';
import { SyntheticNoticeBanner } from '../components/ui/SyntheticNoticeBanner';
import { nidanApi } from '../services/api';
import type { DepartmentStat, ReportArtifact } from '../types/nidan';

interface ReportsInsightsPageProps {
  searchQuery: string;
}

export function ReportsInsightsPage({ searchQuery }: ReportsInsightsPageProps) {
  const [reports, setReports] = useState<ReportArtifact[]>([]);
  const [departments, setDepartments] = useState<DepartmentStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await nidanApi.getReports();
      setReports(res.reports);
      setDepartments(res.departments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports and insights.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleDownloadBrief = (report: ReportArtifact) => {
    const payload = {
      ...report,
      datasetDisclaimer:
        'Synthetic Demonstration Data — Not connected to live Madhya Pradesh CM Helpline 181.',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.id}-synthetic-brief.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingSkeleton variant="cards" rows={3} />;
  if (error) return <ErrorState message={error} onRetry={loadReports} />;

  const q = searchQuery.trim().toLowerCase();
  const filteredReports = q
    ? reports.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.departmentScope.toLowerCase().includes(q) ||
          r.summary.toLowerCase().includes(q)
      )
    : reports;

  return (
    <div className="space-y-6">
      <SyntheticNoticeBanner compact />

      {/* Reports Grid */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-50">
          Governance Intelligence Briefings
        </h2>

        {filteredReports.length === 0 ? (
          <EmptyState
            title="No briefing reports match your search"
            description="Clear your search query to view all synthetic department briefs."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {filteredReports.map((report) => (
              <article
                key={report.id}
                className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-cyan-300">
                    <FileBarChart2 className="h-4 w-4" aria-hidden="true" />
                    <span>{report.period}</span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-semibold text-slate-50 leading-snug">
                    {report.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    {report.summary}
                  </p>
                  <div className="mt-3 rounded-lg border border-slate-800/80 bg-[#080E1E] p-3 text-xs text-slate-200">
                    {report.keyTakeaway}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/70 pt-3 text-xs">
                  <span className="font-mono text-slate-400 tabular-nums">
                    {report.recordCount.toLocaleString('en-IN')} records
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadBrief(report)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-violet-500/40 bg-violet-600/20 px-3 py-1.5 font-medium text-violet-100 hover:bg-violet-600/35 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download Brief
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Department Repeat Rate Benchmark */}
      <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
        <h2 className="font-display text-base font-semibold text-slate-50">
          Department Repeat-Rate Benchmark (Synthetic)
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Comparing recurring grievance percentage across public service departments
        </p>

        <div className="mt-5 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={departments} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
              <XAxis dataKey="shortName" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `${v}%`}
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
              <Bar
                dataKey="repeatRatePct"
                name="Repeat Rate %"
                fill="#7C3AED"
                radius={[4, 4, 0, 0]}
                barSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
