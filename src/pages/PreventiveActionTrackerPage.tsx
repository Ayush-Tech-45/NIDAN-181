import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, ShieldCheck, X } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/ui/StateViews';
import { SyntheticNoticeBanner } from '../components/ui/SyntheticNoticeBanner';
import { nidanApi } from '../services/api';
import type { ActionStatus, PreventiveAction, ViewDensity } from '../types/nidan';
import { computePreventiveSummary } from '../utils/analytics';

interface PreventiveActionTrackerPageProps {
  searchQuery: string;
  density: ViewDensity;
}

const STATUS_OPTIONS: ActionStatus[] = ['Planned', 'In Progress', 'Completed', 'Blocked'];

export function PreventiveActionTrackerPage({
  searchQuery,
  density,
}: PreventiveActionTrackerPageProps) {
  const [actions, setActions] = useState<PreventiveAction[]>([]);
  const [statusFilter, setStatusFilter] = useState<ActionStatus | 'All'>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // New intervention form state
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Public Health Engineering');
  const [targetRootCause, setTargetRootCause] = useState('');
  const [targetDistrict, setTargetDistrict] = useState('Indore (Demo)');
  const [owner, setOwner] = useState('');
  const [dueDate, setDueDate] = useState('2027-01-15');
  const [estimatedReduction, setEstimatedReduction] = useState('35');

  const loadActions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await nidanApi.getActions();
      setActions(res.actions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load preventive interventions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActions();
  }, [loadActions]);

  const summary = useMemo(() => computePreventiveSummary(actions), [actions]);

  const filteredActions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return actions.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.department.toLowerCase().includes(q) ||
        a.targetDistrict.toLowerCase().includes(q) ||
        a.targetRootCause.toLowerCase().includes(q) ||
        a.owner.toLowerCase().includes(q)
      );
    });
  }, [actions, statusFilter, searchQuery]);

  const handleStatusChange = async (id: string, nextStatus: ActionStatus) => {
    try {
      const nextProgress =
        nextStatus === 'Completed' ? 100 : nextStatus === 'Planned' ? 15 : 55;
      const res = await nidanApi.updateAction(id, {
        status: nextStatus,
        progressPct: nextProgress,
      });
      setActions((prev) => prev.map((a) => (a.id === id ? res.action : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update intervention status.');
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim() || !targetRootCause.trim() || !owner.trim() || !dueDate.trim()) {
      setFormError('Please fill out all required intervention fields.');
      return;
    }

    setSaving(true);
    try {
      const res = await nidanApi.createAction({
        title: title.trim(),
        department,
        targetRootCause: targetRootCause.trim(),
        targetDistrict,
        owner: owner.trim(),
        dueDate,
        estimatedRepeatReductionPct: Number(estimatedReduction) || 25,
      });
      setActions((prev) => [res.action, ...prev]);
      setTitle('');
      setTargetRootCause('');
      setOwner('');
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save intervention.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton variant="table" rows={5} />;
  if (error) return <ErrorState message={error} onRetry={loadActions} />;

  const rowPad = density === 'compact' ? 'py-2.5' : 'py-3.5';

  return (
    <div className="space-y-6">
      <SyntheticNoticeBanner compact />

      {/* Summary Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <p className="text-xs text-slate-400">Tracked Interventions</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-50 tabular-nums">
            {summary.totalActions}
          </p>
        </div>
        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <p className="text-xs text-slate-400">In Progress</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-violet-300 tabular-nums">
            {summary.inProgress}
          </p>
        </div>
        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <p className="text-xs text-slate-400">Completed</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-cyan-300 tabular-nums">
            {summary.completed}
          </p>
        </div>
        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <p className="text-xs text-slate-400">Avg Est. Repeat Drop</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-100 tabular-nums">
            {summary.avgEstReductionPct}%
          </p>
        </div>
      </section>

      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#080E1E] p-1">
          {(['All', ...STATUS_OPTIONS] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-violet-600/30 text-slate-50 border border-violet-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-violet-500/50 bg-violet-600/25 px-4 py-2 text-xs font-semibold text-slate-50 transition-colors hover:bg-violet-600/40 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Plus className="h-4 w-4 text-cyan-300" aria-hidden="true" />
          Log Preventive Intervention
        </button>
      </div>

      {/* Actions Table */}
      {filteredActions.length === 0 ? (
        <EmptyState
          title="No preventive interventions match this filter"
          description="Switch status tabs or log a new preventive intervention linked to an identified root cause."
          actionLabel="Reset Filter"
          onAction={() => setStatusFilter('All')}
        />
      ) : (
        <div className="glass-surface overflow-hidden rounded-xl border border-slate-800/80 shadow-lg shadow-black/20">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#080E1E]/80 text-xs font-medium text-slate-400">
                  <th className="px-4 py-3">Intervention &amp; Root Cause</th>
                  <th className="px-4 py-3">Department · District</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Est. Reduction</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredActions.map((action) => (
                  <tr key={action.id} className="hover:bg-slate-800/25 transition-colors">
                    <td className={`px-4 ${rowPad} max-w-xs`}>
                      <p className="font-medium text-slate-100">{action.title}</p>
                      <p className="mt-0.5 text-xs text-slate-400 truncate">
                        Target: {action.targetRootCause}
                      </p>
                    </td>
                    <td className={`px-4 ${rowPad} text-xs text-slate-300`}>
                      <p>{action.department}</p>
                      <p className="text-slate-400">{action.targetDistrict}</p>
                    </td>
                    <td className={`px-4 ${rowPad} text-xs text-slate-300`}>{action.owner}</td>
                    <td className={`px-4 ${rowPad} font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap`}>
                      {action.dueDate}
                    </td>
                    <td className={`px-4 ${rowPad} text-right font-mono text-xs font-semibold text-cyan-300 tabular-nums`}>
                      -{action.estimatedRepeatReductionPct}%
                    </td>
                    <td className={`px-4 ${rowPad} w-36`}>
                      <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-300">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                            style={{ width: `${action.progressPct}%` }}
                          />
                        </div>
                        <span>{action.progressPct}%</span>
                      </div>
                    </td>
                    <td className={`px-4 ${rowPad}`}>
                      <label htmlFor={`status-${action.id}`} className="sr-only">
                        Update status for {action.title}
                      </label>
                      <select
                        id={`status-${action.id}`}
                        value={action.status}
                        onChange={(e) =>
                          void handleStatusChange(action.id, e.target.value as ActionStatus)
                        }
                        className="rounded-md border border-slate-700/80 bg-[#080E1E] px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Intervention Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Log preventive intervention"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#0B1224] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-50">
                  Log Preventive Intervention
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4 text-xs">
              {formError && (
                <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-rose-200">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="pa-title" className="block font-medium text-slate-300">
                  Intervention Title
                </label>
                <input
                  id="pa-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Replace 12 faulty sluice valves in Sector 4"
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pa-dept" className="block font-medium text-slate-300">
                    Department
                  </label>
                  <select
                    id="pa-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    <option value="Public Health Engineering">Public Health Engineering</option>
                    <option value="Energy & Power Distribution">Energy &amp; Power Distribution</option>
                    <option value="Revenue & Land Records">Revenue &amp; Land Records</option>
                    <option value="Urban Administration & Housing">Urban Administration &amp; Housing</option>
                    <option value="Public Works & Rural Roads">Public Works &amp; Rural Roads</option>
                    <option value="Social Justice & Welfare">Social Justice &amp; Welfare</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="pa-district" className="block font-medium text-slate-300">
                    Target District (Demo)
                  </label>
                  <select
                    id="pa-district"
                    value={targetDistrict}
                    onChange={(e) => setTargetDistrict(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    <option value="Indore (Demo)">Indore (Demo)</option>
                    <option value="Bhopal (Demo)">Bhopal (Demo)</option>
                    <option value="Ujjain (Demo)">Ujjain (Demo)</option>
                    <option value="Gwalior (Demo)">Gwalior (Demo)</option>
                    <option value="Jabalpur (Demo)">Jabalpur (Demo)</option>
                    <option value="Rewa (Demo)">Rewa (Demo)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="pa-root-cause" className="block font-medium text-slate-300">
                  Target Root Cause
                </label>
                <input
                  id="pa-root-cause"
                  type="text"
                  value={targetRootCause}
                  onChange={(e) => setTargetRootCause(e.target.value)}
                  placeholder="e.g. Unmetered tail-end pressure loss"
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="pa-owner" className="block font-medium text-slate-300">
                    Responsible Officer
                  </label>
                  <input
                    id="pa-owner"
                    type="text"
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    placeholder="e.g. V. Sharma"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="pa-due" className="block font-medium text-slate-300">
                    Target Due Date
                  </label>
                  <input
                    id="pa-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="pa-reduction" className="block font-medium text-slate-300">
                    Est. Repeat Drop %
                  </label>
                  <input
                    id="pa-reduction"
                    type="number"
                    min={5}
                    max={95}
                    value={estimatedReduction}
                    onChange={(e) => setEstimatedReduction(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#080E1E] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg border border-violet-500/50 bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Intervention'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
