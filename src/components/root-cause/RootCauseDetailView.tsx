import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileText,
  GitBranch,
  History,
  HelpCircle,
  MapPin,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  ClusterEvidenceInput,
  ClusterRootCauseAnalysisResult,
  DatasetRootCauseReviewStore,
  HypothesisVerificationStatus,
  PreventiveRecommendation,
  RecommendationReviewStatus,
  RootCauseHypothesis,
} from '../../types/nidan';
import {
  classifyHypothesisRecordEvidence,
  formatPhase3DecisionLabel,
  INSUFFICIENT_EVIDENCE_MESSAGE,
} from '../../utils/rootCauseHelpers';
import { InteractiveEvidenceInspector } from './InteractiveEvidenceInspector';
import {
  EvidenceStrengthTag,
  HypothesisStatusTag,
  PriorityTag,
  ProvenanceTag,
  RecommendationStatusTag,
} from './TransparencyBadges';

interface RootCauseDetailViewProps {
  analysis: ClusterRootCauseAnalysisResult;
  evidence: ClusterEvidenceInput | null;
  activeHypothesisId: string;
  reviewStore: DatasetRootCauseReviewStore;
  onSelectHypothesis: (hypothesisId: string) => void;
  onBack: () => void;
  onVerifyHypothesis: (params: {
    hypothesisId: string;
    status: HypothesisVerificationStatus;
    analystNotes?: string;
    actionLabel: string;
  }) => void;
  onReviewRecommendation: (params: {
    recommendationId: string;
    status: RecommendationReviewStatus;
    modifiedTitle?: string;
    modifiedDescription?: string;
    modifiedNextAction?: string;
    analystNotes?: string;
    actionLabel: string;
  }) => void;
}

export function RootCauseDetailView({
  analysis,
  evidence,
  activeHypothesisId,
  reviewStore,
  onSelectHypothesis,
  onBack,
  onVerifyHypothesis,
  onReviewRecommendation,
}: RootCauseDetailViewProps) {
  const hypothesis: RootCauseHypothesis =
    analysis.hypotheses.find((h) => h.hypothesisId === activeHypothesisId) ??
    analysis.hypotheses[0];

  const reviewState = reviewStore.hypotheses[hypothesis.hypothesisId] ?? {
    hypothesisId: hypothesis.hypothesisId,
    status: 'pending' as HypothesisVerificationStatus,
    analystNotes: '',
    updatedAt: '',
  };

  const [noteDraft, setNoteDraft] = useState(reviewState.analystNotes);
  const [showAllClusterRecs, setShowAllClusterRecs] = useState(false);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [recTitleDraft, setRecTitleDraft] = useState('');
  const [recDescDraft, setRecDescDraft] = useState('');
  const [recActionDraft, setRecActionDraft] = useState('');
  const [recNoteDraft, setRecNoteDraft] = useState('');

  useEffect(() => {
    setNoteDraft(reviewState.analystNotes);
  }, [hypothesis.hypothesisId, reviewState.analystNotes]);

  const fallbackClassified =
    evidence && (!Array.isArray(hypothesis.recordEvidence) || hypothesis.recordEvidence.length === 0)
      ? classifyHypothesisRecordEvidence({
          rawMappings: [],
          rawSupportingIds: hypothesis.supportingComplaintIds ?? [],
          input: evidence,
          isInsufficientHypothesis: hypothesis.evidenceStrength === 'Insufficient Evidence',
        })
      : null;

  const recordEvidence = fallbackClassified
    ? fallbackClassified.recordEvidence
    : (hypothesis.recordEvidence ?? []);

  const evidenceCoverage = fallbackClassified
    ? fallbackClassified.evidenceCoverage
    : (hypothesis.evidenceCoverage ?? {
        totalClusterRecords: evidence?.complaintCount ?? recordEvidence.length,
        recordsAnalyzed: recordEvidence.length,
        supportingRecords: hypothesis.supportingComplaintIds.length,
        contradictoryRecords: 0,
        neutralRecords: Math.max(0, recordEvidence.length - hypothesis.supportingComplaintIds.length),
        insufficientEvidenceRecords: 0,
        unexaminedClusterRecords: 0,
        supportingPctOfAnalyzed: 0,
        coveragePctOfCluster: 100,
      });

  const uncertaintyAndLimitations =
    Array.isArray(hypothesis.uncertaintyAndLimitations) &&
    hypothesis.uncertaintyAndLimitations.length > 0
      ? hypothesis.uncertaintyAndLimitations
      : [
          'Confidence is a qualitative evidence indicator derived from complaint records—not a statistically validated probability.',
        ];

  const linkedRecs = analysis.recommendations.filter(
    (r) => r.relatedHypothesisId === hypothesis.hypothesisId
  );
  const visibleRecs = showAllClusterRecs ? analysis.recommendations : linkedRecs;

  const relevantAuditEntries = reviewStore.auditTrail.filter(
    (entry) =>
      entry.targetId === hypothesis.hypothesisId ||
      analysis.recommendations.some((r) => r.recommendationId === entry.targetId)
  );

  const openModifyRec = (rec: PreventiveRecommendation) => {
    const existing = reviewStore.recommendations[rec.recommendationId];
    setEditingRecId(rec.recommendationId);
    setRecTitleDraft(existing?.modifiedTitle ?? rec.title);
    setRecDescDraft(existing?.modifiedDescription ?? rec.description);
    setRecActionDraft(existing?.modifiedNextAction ?? rec.suggestedNextAction);
    setRecNoteDraft(existing?.analystNotes ?? '');
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#0B1224] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-violet-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Root Cause Explorer
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <ProvenanceTag kind="gemini-hypothesis" />
          <HypothesisStatusTag status={reviewState.status} />
        </div>
      </div>

      {/* Section A: Issue Overview */}
      <section
        aria-label="Section A: Issue Overview"
        className="glass-surface rounded-xl border border-slate-800/80 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
              Section A · Issue Overview · {analysis.clusterId} · {hypothesis.hypothesisId}
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-slate-50">
              {hypothesis.title}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Cluster: <span className="text-slate-200">{analysis.clusterName}</span> · Category:{' '}
              <span className="text-violet-300">{analysis.category}</span> · Department:{' '}
              <span className="text-slate-200">{hypothesis.relevantDepartment}</span>
            </p>
          </div>
          <div className="text-right text-[11px] font-mono text-slate-400">
            <p>Model: {analysis.modelUsed}</p>
            <p>Analyzed: {new Date(analysis.analyzedAt).toLocaleString()}</p>
            {analysis.cached && <p className="text-cyan-300">Served from cluster cache</p>}
          </div>
        </div>

        {analysis.insufficientEvidence && (
          <div
            role="status"
            className="rounded-lg border border-rose-500/40 bg-rose-950/25 p-3.5 flex items-start gap-2.5 text-xs text-rose-100"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {analysis.insufficientEvidenceMessage ?? INSUFFICIENT_EVIDENCE_MESSAGE}
              </p>
              <p className="mt-0.5 text-rose-200/80">
                Available records in this cluster do not allow confident causal attribution without
                supplementary department inspection logs.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-3">
            <span className="text-slate-400">Primary Geography</span>
            <p className="mt-1 font-semibold text-slate-100">
              {hypothesis.affectedDistrict} · {hypothesis.affectedLocation}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-3">
            <span className="text-slate-400">Phase 3 Pattern Decision</span>
            <p className="mt-1 font-semibold text-cyan-200">
              {evidence
                ? formatPhase3DecisionLabel(evidence.phase3VerificationDecision)
                : 'Cluster Verified'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-3">
            <span className="text-slate-400">Evidence Strength</span>
            <div className="mt-1">
              <EvidenceStrengthTag strength={hypothesis.evidenceStrength} />
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-3">
            <span className="text-slate-400">Supporting Records Mapped</span>
            <p className="mt-1 font-mono font-semibold text-violet-300 tabular-nums">
              {evidenceCoverage.supportingRecords} of {evidenceCoverage.recordsAnalyzed} analyzed (
              {evidenceCoverage.totalClusterRecords} in cluster)
            </p>
          </div>
        </div>
      </section>

      {/* Section E + G: Root Cause Explanation & Evidence Strength */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section
          aria-label="Section E: Root Cause Explanation"
          className="xl:col-span-7 glass-surface rounded-xl border border-slate-800/80 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
              Section E · Fact vs AI Separation &amp; Causal Explanation
            </p>
            <ProvenanceTag kind="gemini-hypothesis" />
          </div>

          {/* 4-Tier Fact vs AI Boundary Strip */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-slate-700/90 bg-[#080E1E] p-3 space-y-1">
              <ProvenanceTag kind="observed" />
              <p className="text-[11px] text-slate-300 leading-relaxed">
                CSV complaint texts, dates, locations, departments, categories, and reopened flags.
              </p>
            </div>
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 p-3 space-y-1">
              <ProvenanceTag kind="deterministic" />
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Algorithmic cluster grouping, similarity scores, and interval metrics from Phase 3.
              </p>
            </div>
            <div className="rounded-lg border border-violet-500/35 bg-violet-950/20 p-3 space-y-1">
              <ProvenanceTag kind="gemini-hypothesis" />
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Plausible root-cause inference &amp; per-record evidence classification (not a proven fact).
              </p>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-3 space-y-1">
              <ProvenanceTag kind="human-verified" />
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Current officer verification:{' '}
                <strong className="text-emerald-200 uppercase">{reviewState.status}</strong>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-100">Observed Dataset Facts</h3>
                <ProvenanceTag kind="observed" />
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                {analysis.observedFactsSummary.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-100">
                  Deterministic Pattern Findings
                </h3>
                <ProvenanceTag kind="deterministic" />
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                {analysis.patternDetectionSummary.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-violet-500/30 bg-violet-950/20 p-4 space-y-3 text-xs">
            <h3 className="font-display text-sm font-semibold text-violet-100">
              Gemini-Generated Causal Hypothesis
            </h3>
            <p className="leading-relaxed text-slate-200">{hypothesis.explanation}</p>
            <p className="rounded border border-violet-500/25 bg-[#080E1E]/80 p-2.5 text-[11px] text-slate-300">
              <strong className="text-cyan-300">Fact vs Interpretation Boundary: </strong>
              {hypothesis.distinctionFromObservedFacts}
            </p>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 pt-1">
              <div>
                <p className="font-semibold text-cyan-200 mb-1">
                  Supporting Evidence Highlights ({evidenceCoverage.supportingRecords})
                </p>
                <ul className="space-y-1 text-slate-300 list-disc pl-4">
                  {hypothesis.supportingEvidence.map((ev, idx) => (
                    <li key={idx}>{ev}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-amber-200 mb-1">
                  Contradictory / Missing Information ({evidenceCoverage.contradictoryRecords} contra)
                </p>
                <ul className="space-y-1 text-slate-300 list-disc pl-4">
                  {hypothesis.contradictoryOrMissingEvidence.map((gap, idx) => (
                    <li key={idx}>{gap}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Section G: Evidence Strength, Confidence Transparency & Uncertainty */}
        <section
          aria-label="Section G: Evidence Strength & Confidence Transparency"
          className="xl:col-span-5 glass-surface rounded-xl border border-slate-800/80 p-5 space-y-4"
        >
          <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
            Section G · Evidence Strength, Confidence &amp; Limitations
          </p>

          <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <EvidenceStrengthTag strength={hypothesis.evidenceStrength} />
              <span className="rounded border border-violet-500/35 bg-violet-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-violet-100">
                {hypothesis.confidenceIndicator}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-400">
              Qualitative evidence assessment — not a calibrated statistical probability.
            </p>
            <div className="border-t border-slate-800/80 pt-2">
              <p className="text-[11px] font-semibold text-cyan-200 mb-1">Confidence Reasoning</p>
              <p className="text-xs leading-relaxed text-slate-200">
                {hypothesis.confidenceRationale}
              </p>
            </div>
            <div className="grid grid-cols-4 gap-1.5 pt-1 text-center font-mono text-[11px] tabular-nums">
              <div className="rounded border border-cyan-500/30 bg-cyan-950/15 py-1.5">
                <span className="block text-[10px] text-cyan-300">Support</span>
                <strong className="text-cyan-100">{evidenceCoverage.supportingRecords}</strong>
              </div>
              <div className="rounded border border-rose-500/30 bg-rose-950/15 py-1.5">
                <span className="block text-[10px] text-rose-300">Contra</span>
                <strong className="text-rose-100">{evidenceCoverage.contradictoryRecords}</strong>
              </div>
              <div className="rounded border border-slate-700 bg-slate-900 py-1.5">
                <span className="block text-[10px] text-slate-400">Neutral</span>
                <strong className="text-slate-200">{evidenceCoverage.neutralRecords}</strong>
              </div>
              <div className="rounded border border-amber-500/30 bg-amber-950/15 py-1.5">
                <span className="block text-[10px] text-amber-300">Insuff.</span>
                <strong className="text-amber-100">
                  {evidenceCoverage.insufficientEvidenceRecords}
                </strong>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-amber-200">
              Limitations &amp; Uncertainty
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {uncertaintyAndLimitations.map((lim, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-amber-500/25 bg-amber-950/10 p-2.5 flex items-start gap-2"
                >
                  <ShieldAlert
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300"
                    aria-hidden="true"
                  />
                  <span>{lim}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-100">
              Additional Verification Requirements
            </h3>
            <ul className="space-y-2 text-xs text-slate-300">
              {hypothesis.additionalVerificationRequirements.map((req, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-slate-800 bg-[#080E1E] p-2.5 flex items-start gap-2"
                >
                  <ClipboardCheck
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400"
                    aria-hidden="true"
                  />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Section F: Alternative Hypotheses Comparison */}
      <section
        aria-label="Section F: Alternative Hypotheses"
        className="glass-surface rounded-xl border border-slate-800/80 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
              Section F · Alternative Hypotheses Comparison ({analysis.hypotheses.length})
            </p>
            <h3 className="mt-0.5 font-display text-sm font-semibold text-slate-100">
              Compare Plausible Explanations Generated for {analysis.clusterId}
            </h3>
          </div>
          <GitBranch className="h-4 w-4 text-violet-400" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {analysis.hypotheses.map((alt) => {
            const isSelected = alt.hypothesisId === hypothesis.hypothesisId;
            const altStatus = reviewStore.hypotheses[alt.hypothesisId]?.status ?? 'pending';
            return (
              <div
                key={alt.hypothesisId}
                className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                  isSelected
                    ? 'border-cyan-400/60 bg-cyan-950/20'
                    : 'border-slate-800 bg-[#080E1E]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-violet-300">
                    {alt.isAlternative ? `Alternative #${alt.rank}` : 'Primary Hypothesis'}
                  </span>
                  <span className="text-slate-400">{alt.hypothesisId}</span>
                </div>
                <h4 className="font-display text-sm font-semibold text-slate-100">{alt.title}</h4>
                <p className="text-xs text-slate-300 line-clamp-3">{alt.explanation}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <EvidenceStrengthTag strength={alt.evidenceStrength} />
                  <HypothesisStatusTag status={altStatus} />
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectHypothesis(alt.hypothesisId)}
                    disabled={isSelected}
                    className={`w-full rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 cursor-default'
                        : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-violet-500/50'
                    }`}
                  >
                    {isSelected ? 'Currently Viewing' : 'Compare & Inspect Hypothesis'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section B: Interactive Evidence-to-Hypothesis Inspector */}
      <InteractiveEvidenceInspector
        hypothesisId={hypothesis.hypothesisId}
        clusterId={analysis.clusterId}
        datasetName={evidence?.datasetName}
        recordEvidence={recordEvidence}
        evidenceCoverage={evidenceCoverage}
      />

      {/* Section C + D: Recurrence Timeline & Geographic Context */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section
          aria-label="Section C: Recurrence Timeline"
          className="glass-surface rounded-xl border border-slate-800/80 p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
              Section C · Recurrence Timeline
            </p>
            <Calendar className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          {evidence ? (
            <>
              <p className="text-xs text-slate-300 font-mono">
                Window: {evidence.firstReportedDate || '—'} → {evidence.latestReportedDate || '—'} (
                {evidence.spanDays ?? '—'}d span · Avg interval {evidence.avgIntervalDays ?? '—'}d)
              </p>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {evidence.timeline.map((pt) => (
                  <div
                    key={pt.date}
                    className="flex items-center justify-between rounded border border-slate-800/80 bg-[#080E1E] px-3 py-2 font-mono text-xs tabular-nums"
                  >
                    <span className="text-slate-200">{pt.date}</span>
                    <span className="text-slate-400">
                      <strong className="text-slate-100">{pt.count}</strong> filed
                      {pt.reopenedCount > 0 && (
                        <span className="ml-2 text-amber-300">({pt.reopenedCount} reopened)</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400">
              Timeline data requires active cluster context.
            </p>
          )}
        </section>

        <section
          aria-label="Section D: Geographic Context"
          className="glass-surface rounded-xl border border-slate-800/80 p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
              Section D · Geographic Context
            </p>
            <MapPin className="h-4 w-4 text-violet-400" aria-hidden="true" />
          </div>
          {evidence ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="space-y-2">
                <p className="font-semibold text-slate-200">Affected Districts</p>
                {evidence.affectedDistricts.map((d) => (
                  <div
                    key={d.name}
                    className="flex items-center justify-between rounded border border-slate-800 bg-[#080E1E] px-2.5 py-1.5"
                  >
                    <span className="text-slate-200">{d.name}</span>
                    <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                      {d.count} ({d.reopenedCount} reop)
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <p className="font-semibold text-slate-200">Affected Locations / Wards</p>
                {evidence.affectedLocations.slice(0, 6).map((l) => (
                  <div
                    key={l.name}
                    className="flex items-center justify-between rounded border border-slate-800 bg-[#080E1E] px-2.5 py-1.5"
                  >
                    <span className="text-slate-200 truncate mr-2">{l.name}</span>
                    <span className="font-mono text-[11px] text-violet-300 tabular-nums shrink-0">
                      {l.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Primary geography: {hypothesis.affectedDistrict} · {hypothesis.affectedLocation}
            </p>
          )}
        </section>
      </div>

      {/* Section H: Preventive Recommendations */}
      <section
        aria-label="Section H: Preventive Recommendations"
        className="glass-surface rounded-xl border border-slate-800/80 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
              Section H · Preventive Recommendations ({visibleRecs.length})
            </p>
            <h3 className="mt-0.5 font-display text-sm font-semibold text-slate-100">
              Suggested Preventive Actions Requiring Officer Approval
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <ProvenanceTag kind="ai-recommendation" />
            {analysis.recommendations.length > linkedRecs.length && (
              <button
                type="button"
                onClick={() => setShowAllClusterRecs((v) => !v)}
                className="rounded border border-slate-700 bg-[#080E1E] px-2.5 py-1 text-[11px] text-slate-300 hover:border-violet-500/50"
              >
                {showAllClusterRecs
                  ? `Show Linked Only (${linkedRecs.length})`
                  : `Show All Cluster Recs (${analysis.recommendations.length})`}
              </button>
            )}
          </div>
        </div>

        {visibleRecs.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-4 text-xs text-slate-400">
            No preventive recommendations were generated directly for this hypothesis. Check
            alternative hypotheses or verify additional field evidence first.
          </div>
        ) : (
          <div className="space-y-3">
            {visibleRecs.map((rec) => {
              const recState = reviewStore.recommendations[rec.recommendationId];
              const status: RecommendationReviewStatus = recState?.status ?? 'pending';
              const displayTitle = recState?.modifiedTitle ?? rec.title;
              const displayDesc = recState?.modifiedDescription ?? rec.description;
              const displayNextAction = recState?.modifiedNextAction ?? rec.suggestedNextAction;
              const isEditing = editingRecId === rec.recommendationId;

              return (
                <div
                  key={rec.recommendationId}
                  className="rounded-xl border border-slate-800 bg-[#080E1E] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className="text-cyan-300">{rec.recommendationId}</span>
                        <PriorityTag priority={rec.priority} />
                        <RecommendationStatusTag status={status} />
                      </div>
                      <h4 className="font-display text-sm font-semibold text-slate-100">
                        {displayTitle}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Linked Hypothesis: <span className="text-violet-300">{rec.relatedHypothesisTitle}</span> ·
                        Suggested Dept: <span className="text-slate-200">{rec.suggestedDepartment}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onReviewRecommendation({
                            recommendationId: rec.recommendationId,
                            status: 'approved',
                            actionLabel: 'Approve Recommendation',
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          status === 'approved'
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-500/50'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve
                      </button>

                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingRecId(null) : openModifyRec(rec))}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          status === 'modified' || isEditing
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/50'
                        }`}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Modify
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onReviewRecommendation({
                            recommendationId: rec.recommendationId,
                            status: 'rejected',
                            actionLabel: 'Reject Recommendation',
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          status === 'rejected'
                            ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-rose-500/50'
                        }`}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Reject
                      </button>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">{displayDesc}</p>

                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 text-xs">
                    <div className="rounded border border-slate-800/90 bg-[#0B1224] p-2.5">
                      <span className="font-semibold text-cyan-300 block mb-0.5">
                        Prospective Expected Outcome
                      </span>
                      <span className="text-slate-300">{rec.expectedOutcome}</span>
                    </div>
                    <div className="rounded border border-slate-800/90 bg-[#0B1224] p-2.5">
                      <span className="font-semibold text-amber-300 block mb-0.5">
                        Required Verification
                      </span>
                      <span className="text-slate-300">{rec.requiredVerification}</span>
                    </div>
                    <div className="rounded border border-slate-800/90 bg-[#0B1224] p-2.5">
                      <span className="font-semibold text-violet-300 block mb-0.5">
                        Suggested Next Action
                      </span>
                      <span className="text-slate-300">{displayNextAction}</span>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="rounded-lg border border-cyan-500/35 bg-cyan-950/15 p-3.5 space-y-3 text-xs">
                      <p className="font-semibold text-cyan-200">
                        Modify Preventive Recommendation ({rec.recommendationId})
                      </p>
                      <div className="space-y-2">
                        <label className="block">
                          <span className="text-slate-300">Modified Title</span>
                          <input
                            type="text"
                            value={recTitleDraft}
                            onChange={(e) => setRecTitleDraft(e.target.value)}
                            className="mt-1 w-full rounded border border-slate-700 bg-[#080E1E] px-3 py-1.5 text-slate-100"
                          />
                        </label>
                        <label className="block">
                          <span className="text-slate-300">Modified Description</span>
                          <textarea
                            rows={2}
                            value={recDescDraft}
                            onChange={(e) => setRecDescDraft(e.target.value)}
                            className="mt-1 w-full rounded border border-slate-700 bg-[#080E1E] px-3 py-1.5 text-slate-100"
                          />
                        </label>
                        <label className="block">
                          <span className="text-slate-300">Modified Next Action &amp; Officer Note</span>
                          <input
                            type="text"
                            value={recActionDraft}
                            onChange={(e) => setRecActionDraft(e.target.value)}
                            placeholder="Next action..."
                            className="mt-1 w-full rounded border border-slate-700 bg-[#080E1E] px-3 py-1.5 text-slate-100"
                          />
                        </label>
                        <input
                          type="text"
                          value={recNoteDraft}
                          onChange={(e) => setRecNoteDraft(e.target.value)}
                          placeholder="Reason for modification (stored in audit trail)..."
                          className="w-full rounded border border-slate-700 bg-[#080E1E] px-3 py-1.5 text-slate-100"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onReviewRecommendation({
                              recommendationId: rec.recommendationId,
                              status: 'modified',
                              modifiedTitle: recTitleDraft.trim() || rec.title,
                              modifiedDescription: recDescDraft.trim() || rec.description,
                              modifiedNextAction: recActionDraft.trim() || rec.suggestedNextAction,
                              analystNotes: recNoteDraft.trim(),
                              actionLabel: 'Modify Recommendation',
                            });
                            setEditingRecId(null);
                          }}
                          className="rounded-lg border border-cyan-500/50 bg-cyan-500/25 px-3 py-1.5 font-semibold text-cyan-100 hover:bg-cyan-500/35"
                        >
                          Save Modified Recommendation
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRecId(null)}
                          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section I: Analyst Verification History & Human-in-the-Loop Controls */}
      <section
        aria-label="Section I: Analyst Verification History"
        className="glass-surface rounded-xl border border-slate-800/80 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
              Section I · Analyst Verification History
            </p>
            <h3 className="mt-0.5 font-display text-sm font-semibold text-slate-100">
              Human Verification Decision &amp; Immutable Audit Trail (Stored Separately from CSV)
            </h3>
          </div>
          <ProvenanceTag kind="human-verified" />
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#080E1E] p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onVerifyHypothesis({
                  hypothesisId: hypothesis.hypothesisId,
                  status: 'accepted',
                  analystNotes: noteDraft,
                  actionLabel: 'Accept Hypothesis',
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                reviewState.status === 'accepted'
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-500/50'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              Accept Hypothesis
            </button>

            <button
              type="button"
              onClick={() =>
                onVerifyHypothesis({
                  hypothesisId: hypothesis.hypothesisId,
                  status: 'investigate',
                  analystNotes: noteDraft,
                  actionLabel: 'Request Further Investigation',
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                reviewState.status === 'investigate'
                  ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-500/50'
              }`}
            >
              <HelpCircle className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Request Further Investigation
            </button>

            <button
              type="button"
              onClick={() =>
                onVerifyHypothesis({
                  hypothesisId: hypothesis.hypothesisId,
                  status: 'rejected',
                  analystNotes: noteDraft,
                  actionLabel: 'Reject Hypothesis',
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                reviewState.status === 'rejected'
                  ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-rose-500/50'
              }`}
            >
              <XCircle className="h-4 w-4 text-rose-300" aria-hidden="true" />
              Reject Hypothesis
            </button>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="analyst-verification-notes"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
            >
              <FileText className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              Analyst Verification Notes
            </label>
            <textarea
              id="analyst-verification-notes"
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Document field verification observations, departmental confirmation, or reasons for rejection..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#0B1224] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                Verification decisions never alter original grievance CSV rows and never trigger
                automatic administrative penalties.
              </p>
              <button
                type="button"
                onClick={() =>
                  onVerifyHypothesis({
                    hypothesisId: hypothesis.hypothesisId,
                    status: reviewState.status,
                    analystNotes: noteDraft,
                    actionLabel: 'Add Analyst Notes',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/45 bg-violet-600/25 px-3 py-1.5 text-xs font-medium text-violet-100 hover:bg-violet-600/40"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Save Analyst Notes
              </button>
            </div>
          </div>
        </div>

        {/* Audit Log */}
        <div className="space-y-2">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <History className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            Verification Audit Log ({relevantAuditEntries.length})
          </h4>
          {relevantAuditEntries.length === 0 ? (
            <p className="text-xs text-slate-400">
              No analyst verification actions recorded yet for this hypothesis or its recommendations.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {relevantAuditEntries.map((entry) => (
                <div
                  key={entry.entryId}
                  className="rounded-lg border border-slate-800/80 bg-[#080E1E] px-3 py-2.5 text-xs flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="font-semibold text-cyan-300">{entry.actionLabel}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-violet-300">{entry.targetId}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300 uppercase">{entry.statusAfter}</span>
                    </div>
                    <p className="mt-0.5 text-slate-300">{entry.note}</p>
                    {entry.modifiedText && (
                      <p className="mt-0.5 text-[11px] text-cyan-200">
                        Modified content: {entry.modifiedText}
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
