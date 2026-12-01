import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileText,
  FolderOpen,
  Languages,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import type { IngestedDataset } from '../../types/nidan';

interface DatasetSummaryCardsProps {
  dataset: IngestedDataset;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DatasetSummaryCards({ dataset }: DatasetSummaryCardsProps) {
  const { analytics } = dataset;

  const formattedTime = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dataset.uploadedAt));

  return (
    <section aria-label="Dataset summary and analytics" className="space-y-4">
      {/* Dataset File Metadata Strip */}
      <div className="glass-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 px-5 py-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-300">
          <FileText className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
          <span className="font-semibold text-slate-50">{dataset.fileName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatBytes(dataset.fileSizeBytes)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-cyan-300">{dataset.encodingDetected}</span>
          <span aria-hidden="true">·</span>
          <span>Ingested {formattedTime}</span>
          {dataset.isSyntheticDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-violet-300 font-medium">Synthetic Demonstration Data</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 text-slate-300">
          <Languages className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
          <span className="font-mono tabular-nums">
            Hindi: {analytics.languageBreakdown.hindi} · English: {analytics.languageBreakdown.english} · Mixed:{' '}
            {analytics.languageBreakdown.mixed}
          </span>
        </div>
      </div>

      {/* 6 Dataset Analytics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Complaints</span>
            <FileText className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-50 tabular-nums">
            {analytics.totalComplaints.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {analytics.validRecordCount} non-empty rows
          </p>
        </div>

        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Unique Districts</span>
            <MapPin className="h-4 w-4 text-violet-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-50 tabular-nums">
            {analytics.uniqueDistricts}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 truncate">
            {analytics.districtList.slice(0, 3).join(', ') || 'None detected'}
          </p>
        </div>

        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Departments</span>
            <Building2 className="h-4 w-4 text-violet-300" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-50 tabular-nums">
            {analytics.departmentsRepresented}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 truncate">
            Represented in CSV
          </p>
        </div>

        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Open Complaints</span>
            <FolderOpen className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-amber-300 tabular-nums">
            {analytics.openComplaints.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Active / Escalated / Reopened
          </p>
        </div>

        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Closed Complaints</span>
            <CheckCircle2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-cyan-300 tabular-nums">
            {analytics.closedComplaints.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {analytics.reopenedComplaints} reopened flagged
          </p>
        </div>

        <div className="glass-surface rounded-xl border border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Missing Data</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-50 tabular-nums">
            {analytics.missingDataPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            <RotateCcw className="inline h-3 w-3 mr-1 text-violet-300" aria-hidden="true" />
            {analytics.reopenedComplaints} reopened total
          </p>
        </div>
      </div>
    </section>
  );
}
