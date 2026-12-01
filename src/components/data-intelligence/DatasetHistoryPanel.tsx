import { CheckCircle2, Clock, Trash2 } from 'lucide-react';
import type { DatasetHistoryEntry } from '../../types/nidan';

interface DatasetHistoryPanelProps {
  history: DatasetHistoryEntry[];
  activeDatasetId: string | null;
  onSelectDataset: (id: string) => void;
  onDeleteDataset: (id: string) => void;
}

export function DatasetHistoryPanel({
  history,
  activeDatasetId,
  onSelectDataset,
  onDeleteDataset,
}: DatasetHistoryPanelProps) {
  return (
    <section
      aria-label="Dataset ingestion history"
      className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-50">
            Session Dataset History
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Switch between uploaded CSV datasets preserved across your active session
          </p>
        </div>
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          {history.length} {history.length === 1 ? 'dataset' : 'datasets'}
        </span>
      </div>

      {history.length === 0 ? (
        <p className="mt-4 text-xs text-slate-400">
          No CSV files uploaded in this session yet. Upload a file or load the synthetic sample dataset above.
        </p>
      ) : (
        <div className="mt-4 divide-y divide-slate-800/70">
          {history.map((entry) => {
            const isActive = entry.id === activeDatasetId;
            const timeLabel = new Intl.DateTimeFormat('en-IN', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date(entry.uploadedAt));

            return (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100 truncate">
                      {entry.fileName}
                    </span>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Active
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-slate-400 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 font-sans">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {timeLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.totalRecords} rows</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.missingDataPct}% missing</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.duplicateIdCount} duplicate IDs</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onSelectDataset(entry.id)}
                      className="rounded-md border border-violet-500/40 bg-violet-600/20 px-3 py-1.5 text-xs font-medium text-violet-100 hover:bg-violet-600/35"
                    >
                      Load Dataset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteDataset(entry.id)}
                    aria-label={`Remove ${entry.fileName} from history`}
                    className="rounded-md border border-slate-800 bg-slate-900/70 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
