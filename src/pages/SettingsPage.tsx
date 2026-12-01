import { useCallback, useEffect, useState } from 'react';
import { Cpu, Database, Flame, ShieldAlert } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '../components/ui/StateViews';
import { nidanApi } from '../services/api';
import type { SystemStatusPayload, ViewDensity } from '../types/nidan';

interface SettingsPageProps {
  density: ViewDensity;
  onChangeDensity: (d: ViewDensity) => void;
}

export function SettingsPage({ density, onChangeDensity }: SettingsPageProps) {
  const [status, setStatus] = useState<SystemStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await nidanApi.getSystemStatus();
      setStatus(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch system configuration status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  if (loading) return <LoadingSkeleton variant="cards" rows={4} />;
  if (error || !status) {
    return (
      <ErrorState
        message={error ?? 'System status unavailable.'}
        onRetry={loadStatus}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Dataset & Non-Affiliation Governance Notice */}
      <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/12 text-cyan-300">
            <Database className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-50">
              Dataset Governance &amp; Demonstration Scope
            </h2>
            <p className="mt-1 text-xs font-medium text-cyan-300">{status.datasetLabel}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {status.disclaimer}
            </p>
          </div>
        </div>
      </section>

      {/* Architecture Readiness Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Gemini API Server-Side Readiness */}
        <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/12 text-violet-300">
                <Cpu className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-50">
                  Gemini Intelligence Engine
                </h3>
                <p className="text-xs text-slate-400">{status.intelligenceEngineStage}</p>
              </div>
            </div>
            <span className="text-xs font-mono text-cyan-300">
              {status.geminiConfigured ? 'Configured (Server)' : 'Server Standby'}
            </span>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-300">
            {status.intelligenceEngineNote}
          </p>
          <p className="mt-3 text-[11px] text-slate-400">
            Server-side integration boundary enforced: API credentials are never sent to or managed inside browser code.
          </p>
        </section>

        {/* Firebase Modular Repository Readiness */}
        <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/12 text-amber-300">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-50">
                  Persistence &amp; Firebase Adapter
                </h3>
                <p className="text-xs text-slate-400">
                  Interface: {status.repositoryAdapter.firebaseReadyInterface}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-amber-300">
              {status.repositoryAdapter.firebaseConfigured ? 'Firebase Linked' : 'In-Memory Demo'}
            </span>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-300">
            Active repository adapter:{' '}
            <code className="font-mono text-cyan-300">{status.repositoryAdapter.active}</code>. All API routes consume an abstracted repository contract so Cloud Firestore collections can be connected seamlessly in subsequent stages.
          </p>
        </section>
      </div>

      {/* Workspace Preferences */}
      <section className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-50">
              Table Display Density
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Adjust row spacing across Data Intelligence and Preventive Action Tracker tables
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#080E1E] p-1 self-start">
            <button
              type="button"
              onClick={() => onChangeDensity('comfortable')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                density === 'comfortable'
                  ? 'bg-violet-600/30 text-slate-50 border border-violet-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Comfortable
            </button>
            <button
              type="button"
              onClick={() => onChangeDensity('compact')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                density === 'compact'
                  ? 'bg-violet-600/30 text-slate-50 border border-violet-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Compact
            </button>
          </div>
        </div>
      </section>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <ShieldAlert className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span>
          NIDAN 181 Stage-1 Foundation · All analytics rendered from deterministic synthetic baseline endpoints.
        </span>
      </div>
    </div>
  );
}
