import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Cpu,
  Layers,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type {
  ClusterEvidenceInput,
  ClusterRootCauseAnalysisResult,
  DetectedCluster,
  VerificationDecision,
} from '../../types/nidan';
import { formatPhase3DecisionLabel } from '../../utils/rootCauseHelpers';
import { ProvenanceTag } from './TransparencyBadges';

interface ClusterAnalysisSelectorProps {
  clusters: DetectedCluster[];
  selectedClusterId: string;
  selectedEvidence: ClusterEvidenceInput | null;
  phase3Verifications: Record<string, VerificationDecision>;
  analysesByCluster: Record<string, ClusterRootCauseAnalysisResult>;
  analyzingClusterId: string | null;
  analysisError: string | null;
  onSelectCluster: (clusterId: string) => void;
  onAnalyzeCluster: (forceRefresh?: boolean) => void;
  onOpenClusterDetail?: (clusterId: string) => void;
}

export function ClusterAnalysisSelector({
  clusters,
  selectedClusterId,
  selectedEvidence,
  phase3Verifications,
  analysesByCluster,
  analyzingClusterId,
  analysisError,
  onSelectCluster,
  onAnalyzeCluster,
  onOpenClusterDetail,
}: ClusterAnalysisSelectorProps) {
  const isAnalyzing = analyzingClusterId !== null;
  const existingAnalysis = selectedClusterId ? analysesByCluster[selectedClusterId] : undefined;

  return (
    <section
      aria-label="Cluster-based root cause analysis"
      className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20 space-y-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold text-slate-50">
              Cluster-Based AI Root Cause Synthesis
            </h2>
            <ProvenanceTag kind="deterministic" />
          </div>
          <p className="text-xs text-slate-400">
            Select a recurring complaint cluster detected in Pattern Detection. Gemini analyzes only
            the selected cluster&apos;s observed complaint records, dates, reopened indicators, and
            similarity evidence.
          </p>

          <div className="pt-1">
            <label
              htmlFor="cluster-selector-select"
              className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5"
            >
              Detected Recurring Cluster ({clusters.length} available)
            </label>
            <select
              id="cluster-selector-select"
              value={selectedClusterId}
              onChange={(e) => onSelectCluster(e.target.value)}
              disabled={isAnalyzing || clusters.length === 0}
              className="w-full rounded-lg border border-slate-700/80 bg-[#080E1E] px-3 py-2.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
            >
              {clusters.map((cluster) => {
                const analyzed = Boolean(analysesByCluster[cluster.clusterId]);
                return (
                  <option key={cluster.clusterId} value={cluster.clusterId}>
                    {cluster.clusterId} · {cluster.clusterName} ({cluster.complaintCount} records,{' '}
                    {cluster.reopenedCount} reopened) {analyzed ? '✓ Analyzed' : ''}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {existingAnalysis && (
            <button
              type="button"
              onClick={() => onOpenClusterDetail?.(selectedClusterId)}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2.5 text-xs font-medium text-cyan-100 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <CheckCircle2 className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              Inspect Analysis Results
            </button>
          )}

          <button
            type="button"
            onClick={() => onAnalyzeCluster(Boolean(existingAnalysis))}
            disabled={!selectedEvidence || isAnalyzing}
            className="inline-flex items-center gap-2 rounded-lg border border-violet-500/50 bg-violet-600/30 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-violet-600/45 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin text-cyan-300" aria-hidden="true" />
                Analyzing Cluster Evidence...
              </>
            ) : existingAnalysis ? (
              <>
                <RefreshCw className="h-4 w-4 text-violet-200" aria-hidden="true" />
                Re-analyze Cluster
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                Analyze Selected Cluster with Gemini AI
              </>
            )}
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isAnalyzing && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-violet-500/30 bg-violet-950/20 p-4 flex items-center gap-3 text-xs text-violet-100"
        >
          <Cpu className="h-5 w-5 shrink-0 animate-pulse text-cyan-300" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Synthesizing grounded root-cause hypotheses for {selectedClusterId}...
            </p>
            <p className="mt-0.5 text-slate-300">
              Sending only verified cluster complaint texts, dates, reopened flags, and similarity
              metadata to the server-side Gemini model.
            </p>
          </div>
        </div>
      )}

      {/* Error & Retry State */}
      {analysisError && !isAnalyzing && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-950/25 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-semibold text-rose-100">
                Root Cause Synthesis Did Not Complete
              </p>
              <p className="mt-1 text-rose-200/85 leading-relaxed">{analysisError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAnalyzeCluster(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-3.5 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry Analysis
          </button>
        </div>
      )}

      {/* Selected Cluster Observed Facts & Pattern Evidence Preview */}
      {selectedEvidence && (
        <div className="rounded-xl border border-slate-800/90 bg-[#080E1E] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="font-semibold text-cyan-300">{selectedEvidence.clusterId}</span>
                <span className="text-slate-600">·</span>
                <span className="text-violet-300">{selectedEvidence.primaryCategory}</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-300">{selectedEvidence.department}</span>
              </div>
              <h3 className="mt-1 font-display text-sm font-semibold text-slate-100">
                {selectedEvidence.clusterName}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ProvenanceTag kind="observed" />
              <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-200">
                Phase 3: {formatPhase3DecisionLabel(phase3Verifications[selectedEvidence.clusterId] ?? 'pending')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-lg border border-slate-800/80 bg-[#0B1224] p-3">
              <span className="text-slate-400 flex items-center gap-1">
                <Layers className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                Cluster Volume
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {selectedEvidence.complaintCount} records ({selectedEvidence.averageSimilarityPct}% sim)
              </p>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#0B1224] p-3">
              <span className="text-slate-400 flex items-center gap-1">
                <RotateCcw className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                Reopened &amp; Repeats
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                {selectedEvidence.reopenedCount} reopened · {selectedEvidence.totalRepeatSignals} repeats
              </p>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#0B1224] p-3">
              <span className="text-slate-400 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                Submission Window
              </span>
              <p className="mt-1 font-mono text-xs font-semibold text-slate-200 tabular-nums">
                {selectedEvidence.firstReportedDate || '—'} → {selectedEvidence.latestReportedDate || '—'}
              </p>
              <p className="text-[11px] text-slate-400 font-mono">
                Avg interval: {selectedEvidence.avgIntervalDays !== null ? `${selectedEvidence.avgIntervalDays}d` : '—'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#0B1224] p-3">
              <span className="text-slate-400 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                Primary Geography
              </span>
              <p className="mt-1 text-xs font-semibold text-slate-200 truncate">
                {selectedEvidence.affectedDistricts.slice(0, 2).map((d) => `${d.name} (${d.count})`).join(', ') || 'Unspecified'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {selectedEvidence.affectedLocations.slice(0, 2).map((l) => l.name).join(', ') || 'Multiple locations'}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Sample Observed Complaint Records in Cluster (Original Hindi / English Preserved)
            </p>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {selectedEvidence.complaints.slice(0, 4).map((c) => (
                <div
                  key={`${c.rowIndex}-${c.complaint_id}`}
                  className="rounded-lg border border-slate-800/80 bg-[#0B1224] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="text-cyan-300 font-semibold">{c.complaint_id}</span>
                    <span className="text-slate-400">
                      {c.district} · {c.submission_date || 'No date'}
                      {c.is_reopened ? ' · Reopened' : ''}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-200 leading-relaxed line-clamp-2">
                    {c.complaint_text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
