import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Cpu,
  GitBranch,
  Layers,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { ClusterAnalysisSelector } from '../components/root-cause/ClusterAnalysisSelector';
import { RootCauseDetailView } from '../components/root-cause/RootCauseDetailView';
import { RootCauseExplorer } from '../components/root-cause/RootCauseExplorer';
import { ProvenanceTag } from '../components/root-cause/TransparencyBadges';
import { KpiCard } from '../components/ui/KpiCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/ui/StateViews';
import { SyntheticNoticeBanner } from '../components/ui/SyntheticNoticeBanner';
import { nidanApi } from '../services/api';
import type {
  ClusterRootCauseAnalysisResult,
  DatasetRootCauseReviewStore,
  HypothesisVerificationStatus,
  IngestedDataset,
  NavPageId,
  RecommendationReviewStatus,
  RootCauseExplorerFilter,
  VerificationDecision,
} from '../types/nidan';
import { processCsvText } from '../utils/csvProcessor';
import { analyzeDatasetPatterns, DEFAULT_PATTERN_CONFIG } from '../utils/patternEngine';
import {
  applyHypothesisVerification,
  applyRecommendationReview,
  buildClusterEvidenceInput,
  computeClusterEvidenceHash,
  computeRootCauseKpis,
  createEmptyReviewStore,
  rehydrateAnalysisWithEvidence,
  SYNTHETIC_ROOT_CAUSE_BANNER_TEXT,
} from '../utils/rootCauseHelpers';

interface RootCauseIntelligencePageProps {
  searchQuery: string;
  activeDataset: IngestedDataset | null;
  onDatasetIngested: (dataset: IngestedDataset) => void;
  onNavigate: (page: NavPageId) => void;
}

const PATTERN_VERIFICATION_KEY = 'nidan181_pattern_verifications_v2';
const ROOT_CAUSE_ANALYSES_KEY = 'nidan181_root_cause_analyses_v1';
const ROOT_CAUSE_REVIEWS_KEY = 'nidan181_root_cause_reviews_v1';

function loadPatternVerifications(): Record<string, Record<string, VerificationDecision>> {
  try {
    const raw = window.sessionStorage.getItem(PATTERN_VERIFICATION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadSavedAnalyses(): Record<string, Record<string, ClusterRootCauseAnalysisResult>> {
  try {
    const raw = window.sessionStorage.getItem(ROOT_CAUSE_ANALYSES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadSavedReviews(): Record<string, DatasetRootCauseReviewStore> {
  try {
    const raw = window.sessionStorage.getItem(ROOT_CAUSE_REVIEWS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function RootCauseIntelligencePage({
  searchQuery,
  activeDataset,
  onDatasetIngested,
  onNavigate,
}: RootCauseIntelligencePageProps) {
  const [engineInfo, setEngineInfo] = useState<{
    geminiConfigured: boolean;
    stageLabel: string;
    note: string;
    recommendedModel: string;
  } | null>(null);

  const [analysesByDataset, setAnalysesByDataset] = useState<
    Record<string, Record<string, ClusterRootCauseAnalysisResult>>
  >(loadSavedAnalyses);

  const [reviewsByDataset, setReviewsByDataset] = useState<
    Record<string, DatasetRootCauseReviewStore>
  >(loadSavedReviews);

  const [selectedClusterId, setSelectedClusterId] = useState<string>('');
  const [analyzingClusterId, setAnalyzingClusterId] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [inspectedTarget, setInspectedTarget] = useState<{
    clusterId: string;
    hypothesisId: string;
  } | null>(null);

  const [explorerFilter, setExplorerFilter] = useState<RootCauseExplorerFilter>({
    searchQuery: '',
    district: 'All',
    department: 'All',
    category: 'All',
    evidenceStrength: 'All',
  });

  const [loadingDemo, setLoadingDemo] = useState(false);
  const [loadDemoError, setLoadDemoError] = useState<string | null>(null);

  useEffect(() => {
    void nidanApi
      .getRootCauses()
      .then((res) => setEngineInfo(res.engine))
      .catch(() => {
        // Non-blocking status check
      });
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(ROOT_CAUSE_ANALYSES_KEY, JSON.stringify(analysesByDataset));
    } catch {
      // Ignore storage quota errors
    }
  }, [analysesByDataset]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(ROOT_CAUSE_REVIEWS_KEY, JSON.stringify(reviewsByDataset));
    } catch {
      // Ignore storage quota errors
    }
  }, [reviewsByDataset]);

  // Compute deterministic Pattern Detection clusters from the active dataset
  const patternAnalysis = useMemo(() => {
    if (!activeDataset) return null;
    return analyzeDatasetPatterns(activeDataset, DEFAULT_PATTERN_CONFIG);
  }, [activeDataset]);

  const phase3Verifications = useMemo(() => {
    if (!activeDataset) return {};
    const all = loadPatternVerifications();
    return all[activeDataset.id] ?? {};
  }, [activeDataset]);

  const clusters = patternAnalysis?.clusters ?? [];

  // Keep selectedClusterId valid when dataset changes
  useEffect(() => {
    setInspectedTarget(null);
    setAnalysisError(null);
    if (clusters.length > 0) {
      setSelectedClusterId((prev) =>
        clusters.some((c) => c.clusterId === prev) ? prev : clusters[0].clusterId
      );
    } else {
      setSelectedClusterId('');
    }
  }, [activeDataset?.id, clusters]);

  const selectedCluster = useMemo(
    () => clusters.find((c) => c.clusterId === selectedClusterId) ?? null,
    [clusters, selectedClusterId]
  );

  const selectedEvidence = useMemo(() => {
    if (!activeDataset || !selectedCluster) return null;
    return buildClusterEvidenceInput(
      selectedCluster,
      activeDataset,
      phase3Verifications[selectedCluster.clusterId] ?? 'pending'
    );
  }, [activeDataset, selectedCluster, phase3Verifications]);

  const currentDatasetAnalysesMap = useMemo(() => {
    if (!activeDataset) return {};
    return analysesByDataset[activeDataset.id] ?? {};
  }, [activeDataset, analysesByDataset]);

  const currentDatasetAnalysesList = useMemo(() => {
    const clusterOrder = new Map(clusters.map((c, idx) => [c.clusterId, idx]));
    return Object.values(currentDatasetAnalysesMap).sort((a, b) => {
      const ia = clusterOrder.get(a.clusterId) ?? 999;
      const ib = clusterOrder.get(b.clusterId) ?? 999;
      return ia - ib;
    });
  }, [currentDatasetAnalysesMap, clusters]);

  const currentReviewStore: DatasetRootCauseReviewStore = useMemo(() => {
    if (!activeDataset) return createEmptyReviewStore();
    return reviewsByDataset[activeDataset.id] ?? createEmptyReviewStore();
  }, [activeDataset, reviewsByDataset]);

  const kpis = useMemo(
    () => computeRootCauseKpis(currentDatasetAnalysesList, currentReviewStore),
    [currentDatasetAnalysesList, currentReviewStore]
  );

  const handleLoadSampleDataset = useCallback(async () => {
    setLoadingDemo(true);
    setLoadDemoError(null);
    try {
      const csvText = await nidanApi.fetchSampleCsvText();
      const byteSize = new Blob([csvText]).size;
      const dataset = processCsvText({
        rawCsv: csvText,
        fileName: 'nidan181_synthetic_demo_grievances.csv',
        fileSizeBytes: byteSize,
      });
      onDatasetIngested(dataset);
    } catch (err) {
      setLoadDemoError(
        err instanceof Error ? err.message : 'Unable to load synthetic demonstration CSV.'
      );
    } finally {
      setLoadingDemo(false);
    }
  }, [onDatasetIngested]);

  const handleAnalyzeCluster = async (forceRefresh = false) => {
    if (!activeDataset || !selectedEvidence) return;
    setAnalysisError(null);

    const existing = currentDatasetAnalysesMap[selectedEvidence.clusterId];
    const currentHash = computeClusterEvidenceHash(selectedEvidence);
    if (!forceRefresh && existing && existing.evidenceHash === currentHash) {
      setInspectedTarget({
        clusterId: existing.clusterId,
        hypothesisId: existing.hypotheses[0]?.hypothesisId ?? '',
      });
      return;
    }

    setAnalyzingClusterId(selectedEvidence.clusterId);
    try {
      const res = await nidanApi.analyzeClusterRootCause(selectedEvidence, { forceRefresh });
      setAnalysesByDataset((prev) => ({
        ...prev,
        [activeDataset.id]: {
          ...(prev[activeDataset.id] ?? {}),
          [res.analysis.clusterId]: res.analysis,
        },
      }));
      if (res.analysis.hypotheses[0]) {
        setInspectedTarget({
          clusterId: res.analysis.clusterId,
          hypothesisId: res.analysis.hypotheses[0].hypothesisId,
        });
      }
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'Unable to synthesize root-cause hypotheses for the selected cluster.'
      );
    } finally {
      setAnalyzingClusterId(null);
    }
  };

  const handleVerifyHypothesis = (params: {
    hypothesisId: string;
    status: HypothesisVerificationStatus;
    analystNotes?: string;
    actionLabel: string;
  }) => {
    if (!activeDataset) return;
    setReviewsByDataset((prev) => {
      const existing = prev[activeDataset.id] ?? createEmptyReviewStore();
      return {
        ...prev,
        [activeDataset.id]: applyHypothesisVerification(existing, params),
      };
    });
  };

  const handleReviewRecommendation = (params: {
    recommendationId: string;
    status: RecommendationReviewStatus;
    modifiedTitle?: string;
    modifiedDescription?: string;
    modifiedNextAction?: string;
    analystNotes?: string;
    actionLabel: string;
  }) => {
    if (!activeDataset) return;
    setReviewsByDataset((prev) => {
      const existing = prev[activeDataset.id] ?? createEmptyReviewStore();
      return {
        ...prev,
        [activeDataset.id]: applyRecommendationReview(existing, params),
      };
    });
  };

  const rawInspectedAnalysis = inspectedTarget
    ? currentDatasetAnalysesMap[inspectedTarget.clusterId] ?? null
    : null;

  const inspectedEvidence = useMemo(() => {
    if (!activeDataset || !rawInspectedAnalysis) return null;
    const matchedCluster = clusters.find((c) => c.clusterId === rawInspectedAnalysis.clusterId);
    if (!matchedCluster) return null;
    return buildClusterEvidenceInput(
      matchedCluster,
      activeDataset,
      phase3Verifications[matchedCluster.clusterId] ?? 'pending'
    );
  }, [activeDataset, rawInspectedAnalysis, clusters, phase3Verifications]);

  const inspectedAnalysis = useMemo(() => {
    if (!rawInspectedAnalysis) return null;
    return rehydrateAnalysisWithEvidence(rawInspectedAnalysis, inspectedEvidence);
  }, [rawInspectedAnalysis, inspectedEvidence]);

  if (loadingDemo) {
    return <LoadingSkeleton variant="cards" rows={4} />;
  }

  if (loadDemoError) {
    return <ErrorState message={loadDemoError} onRetry={handleLoadSampleDataset} />;
  }

  return (
    <div className="space-y-6">
      <SyntheticNoticeBanner compact note={SYNTHETIC_ROOT_CAUSE_BANNER_TEXT} />

      {/* AI Engine Status & Transparency Legend */}
      <section className="rounded-xl border border-violet-500/30 bg-gradient-to-r from-violet-950/35 via-[#0F172A] to-cyan-950/25 p-5 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-violet-500/35 bg-violet-500/15 text-violet-300">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-50">
                {engineInfo?.stageLabel ?? 'Phase 4 · Gemini AI Root Cause Engine'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300 max-w-3xl">
                {engineInfo?.note ??
                  'Server-side Gemini API synthesizes evidence-grounded hypotheses and preventive recommendations while separating observed records from AI interpretations.'}
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right font-mono text-xs">
            <span
              className={
                engineInfo?.geminiConfigured ? 'text-cyan-300 font-semibold' : 'text-amber-300 font-semibold'
              }
            >
              {engineInfo?.geminiConfigured
                ? `Gemini Ready (${engineInfo.recommendedModel})`
                : 'Gemini Key Pending in Secrets'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-3">
          <span className="text-[11px] font-medium text-slate-400 mr-1">
            AI Transparency Provenance:
          </span>
          <ProvenanceTag kind="observed" />
          <ProvenanceTag kind="deterministic" />
          <ProvenanceTag kind="gemini-hypothesis" />
          <ProvenanceTag kind="ai-recommendation" />
          <ProvenanceTag kind="human-verified" />
        </div>
      </section>

      {/* 6 Required Root Cause Intelligence KPI Cards */}
      <section
        aria-label="Root cause intelligence KPIs"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <KpiCard
          label="Total Clusters Analysed"
          value={kpis.totalClustersAnalysed}
          sublabel={`${clusters.length} cluster(s) ready from Pattern Detection`}
          tone="violet"
          icon={<Layers className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Root Cause Hypotheses Generated"
          value={kpis.rootCauseHypothesesGenerated}
          sublabel="Competing & primary hypotheses"
          tone="cyan"
          icon={<GitBranch className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="High-Evidence Findings"
          value={kpis.highEvidenceFindings}
          sublabel="Strong Evidence rating"
          tone="cyan"
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Findings Awaiting Verification"
          value={kpis.findingsAwaitingVerification}
          sublabel="Pending analyst accept / reject / investigate"
          tone="amber"
          icon={<ShieldAlert className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Preventive Recommendations"
          value={kpis.preventiveRecommendations}
          sublabel="Aligned to root-cause hypotheses"
          tone="violet"
          icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Pending Officer Reviews"
          value={kpis.pendingOfficerReviews}
          sublabel="Awaiting Approve / Modify / Reject"
          tone="rose"
          icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
        />
      </section>

      {/* Empty Dataset State */}
      {!activeDataset ? (
        <div className="space-y-4">
          <EmptyState
            title="No uploaded grievance dataset ready for Root Cause Intelligence"
            description="Upload a CSV file in Data Intelligence or load the 110-record synthetic demonstration CSV so Pattern Detection clusters can be synthesized by the AI Root Cause Engine."
            actionLabel="Load Synthetic Demo CSV (110 Rows)"
            onAction={handleLoadSampleDataset}
          />
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => onNavigate('data-intelligence')}
              className="rounded-lg border border-slate-700/80 bg-[#0B1224] px-4 py-2 text-xs font-medium text-slate-200 hover:border-violet-500/50"
            >
              Go to Data Intelligence Upload
            </button>
          </div>
        </div>
      ) : clusters.length === 0 ? (
        <EmptyState
          title="No recurring grievance clusters detected in this dataset"
          description="Root Cause Intelligence analyzes recurring clusters identified by Pattern Detection. Inspect Pattern Detection settings or upload a dataset with recurring complaints."
          actionLabel="Open Pattern Detection"
          onAction={() => onNavigate('pattern-detection')}
        />
      ) : inspectedAnalysis && inspectedTarget ? (
        <RootCauseDetailView
          analysis={inspectedAnalysis}
          evidence={inspectedEvidence}
          activeHypothesisId={inspectedTarget.hypothesisId}
          reviewStore={currentReviewStore}
          onSelectHypothesis={(hypothesisId) =>
            setInspectedTarget({ clusterId: inspectedAnalysis.clusterId, hypothesisId })
          }
          onBack={() => setInspectedTarget(null)}
          onVerifyHypothesis={handleVerifyHypothesis}
          onReviewRecommendation={handleReviewRecommendation}
        />
      ) : (
        <>
          <ClusterAnalysisSelector
            clusters={clusters}
            selectedClusterId={selectedClusterId}
            selectedEvidence={selectedEvidence}
            phase3Verifications={phase3Verifications}
            analysesByCluster={currentDatasetAnalysesMap}
            analyzingClusterId={analyzingClusterId}
            analysisError={analysisError}
            onSelectCluster={(id) => {
              setSelectedClusterId(id);
              setAnalysisError(null);
            }}
            onAnalyzeCluster={handleAnalyzeCluster}
            onOpenClusterDetail={(clusterId) => {
              const target = currentDatasetAnalysesMap[clusterId];
              if (target?.hypotheses[0]) {
                setInspectedTarget({
                  clusterId,
                  hypothesisId: target.hypotheses[0].hypothesisId,
                });
              }
            }}
          />

          <RootCauseExplorer
            analyses={currentDatasetAnalysesList}
            reviewStore={currentReviewStore}
            filter={explorerFilter}
            globalSearchQuery={searchQuery}
            onChangeFilter={setExplorerFilter}
            onInspectHypothesis={(clusterId, hypothesisId) =>
              setInspectedTarget({ clusterId, hypothesisId })
            }
          />
        </>
      )}
    </div>
  );
}
