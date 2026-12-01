import { useCallback, useEffect, useState } from 'react';
import { MapPin, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HotspotMapSvg } from '../components/charts/HotspotMapSvg';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/ui/StateViews';
import { SyntheticNoticeBanner } from '../components/ui/SyntheticNoticeBanner';
import { nidanApi } from '../services/api';
import type { GeographicHotspot, RiskTier } from '../types/nidan';
import { filterHotspots } from '../utils/analytics';

interface GeographicIntelligencePageProps {
  searchQuery: string;
}

const RISK_TIERS: Array<RiskTier | 'All'> = ['All', 'Critical', 'High', 'Moderate', 'Low'];

export function GeographicIntelligencePage({ searchQuery }: GeographicIntelligencePageProps) {
  const [hotspots, setHotspots] = useState<GeographicHotspot[]>([]);
  const [selected, setSelected] = useState<GeographicHotspot | null>(null);
  const [riskFilter, setRiskFilter] = useState<RiskTier | 'All'>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHotspots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await nidanApi.getHotspots();
      setHotspots(res.hotspots);
      setSelected((prev) => prev ?? res.hotspots[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load geographic hotspots.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHotspots();
  }, [loadHotspots]);

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error) return <ErrorState message={error} onRetry={loadHotspots} />;

  const filtered = filterHotspots(hotspots, riskFilter, searchQuery);
  const activeSpot =
    filtered.find((s) => s.id === selected?.id) ?? filtered[0] ?? null;

  return (
    <div className="space-y-6">
      <SyntheticNoticeBanner compact />

      {/* Risk Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-50">
            District &amp; Division Hotspot Explorer
          </h2>
          <p className="text-xs text-slate-400">
            Select any demonstration node to inspect recurring density and primary root issue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#080E1E] p-1">
          {RISK_TIERS.map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setRiskFilter(tier)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                riskFilter === tier
                  ? 'bg-violet-600/30 text-slate-50 border border-violet-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tier === 'All' ? 'All Tiers' : `${tier} Risk`}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No demonstration districts match your criteria"
          description="Clear the search query or switch back to All Tiers to view the regional hotspot topology."
          actionLabel="Show All Districts"
          onAction={() => setRiskFilter('All')}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <HotspotMapSvg
                hotspots={filtered}
                selectedId={activeSpot?.id ?? null}
                onSelect={(spot) => setSelected(spot)}
                heightClass="h-88"
              />
            </div>

            <div className="glass-surface xl:col-span-5 rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20 flex flex-col justify-between">
              {activeSpot ? (
                <div>
                  <div className="flex items-start justify-between gap-3 border-b border-slate-800/70 pb-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-cyan-300">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{activeSpot.division}</span>
                      </div>
                      <h3 className="mt-1 font-display text-xl font-bold text-slate-50">
                        {activeSpot.district}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        activeSpot.riskTier === 'Critical'
                          ? 'text-rose-300'
                          : activeSpot.riskTier === 'High'
                            ? 'text-amber-300'
                            : activeSpot.riskTier === 'Moderate'
                              ? 'text-violet-300'
                              : 'text-cyan-300'
                      }`}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      {activeSpot.riskTier} Risk
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3.5">
                      <span className="text-slate-400">Total Filings (Demo)</span>
                      <p className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                        {activeSpot.totalComplaints.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3.5">
                      <span className="text-slate-400">Recurring Filings</span>
                      <p className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
                        {activeSpot.recurringComplaints.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3.5">
                      <span className="text-slate-400">Repeat Rate</span>
                      <p className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                        {activeSpot.repeatRatePct}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800/80 bg-[#080E1E] p-3.5">
                      <span className="text-slate-400">Density Index</span>
                      <p className="mt-1 font-mono text-lg font-bold text-violet-300 tabular-nums">
                        {activeSpot.populationIndex} / 100
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-lg border border-slate-800/80 bg-[#080E1E] p-3.5 text-xs">
                    <span className="text-slate-400">Dominant Recurring Category</span>
                    <p className="mt-1 font-medium text-slate-100">{activeSpot.topCategory}</p>
                  </div>
                </div>
              ) : null}

              <div className="mt-4 border-t border-slate-800/70 pt-3 text-xs text-slate-400">
                Coordinates and division boundaries are synthetic visual representations for demonstration only.
              </div>
            </div>
          </div>

          {/* District Repeat Rate Bar Chart */}
          <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
            <h3 className="font-display text-base font-semibold text-slate-50">
              District Repeat-Complaint Rate Comparison
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Percentage of total filings classified as recurring across synthetic districts
            </p>
            <div className="mt-5 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={filtered} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                  <XAxis
                    dataKey="district"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: string) => v.replace(' (Demo)', '')}
                  />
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
                      borderColor: 'rgba(34, 211, 238, 0.35)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#f1f5f9',
                    }}
                  />
                  <Bar
                    dataKey="repeatRatePct"
                    name="Repeat Rate %"
                    fill="#22D3EE"
                    radius={[4, 4, 0, 0]}
                    barSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
