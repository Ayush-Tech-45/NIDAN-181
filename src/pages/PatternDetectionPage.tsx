import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  GitCompare,
  Layers,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { ClusterDetailDrawer } from '../components/pattern-detection/ClusterDetailDrawer';
import { ClusterExplorer } from '../components/pattern-detection/ClusterExplorer';
import { DuplicatesAndSimilarityPanel } from '../components/pattern-detection/DuplicatesAndSimilarityPanel';
import { EmergingAndRecurrencePanel } from '../components/pattern-detection/EmergingAndRecurrencePanel';
import { PatternAnalyticsCharts } from '../components/pattern-detection/PatternAnalyticsCharts';
import { PatternControlsBar } from '../components/pattern-detection/PatternControlsBar';
import { KpiCard } from '../components/ui/KpiCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/ui/StateViews';
import { SyntheticNoticeBanner } from '../components/ui/SyntheticNoticeBanner';
import { nidanApi } from '../services/api';
import type {
  DetectedCluster,
  IngestedDataset,
  NavPageId,
  PatternAnalysisConfig,
  VerificationDecision,
} from '../types/nidan';
import { processCsvText } from '../utils/csvProcessor';
import {
  analyzeDatasetPatterns,
  DEFAULT_PATTERN_CONFIG,
} from '../utils/patternEngine';

interface PatternDetectionPageProps {
  searchQuery: string;
  activeDataset: IngestedDataset | null;
  onDatasetIngested: (dataset: IngestedDataset) => void;
  onNavigate: (page: NavPageId) => void;
}

type PatternSubTab = 'overview' | 'clusters' | 'duplicates' | 'emerging';

const VERIFICATION_STORAGE_KEY = 'nidan181_pattern_verifications_v2';

function loadSavedVerifications(): Record<string, Record<string, VerificationDecision>> {
  try {
    const raw = window.sessionStorage.getItem(VERIFICATION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function PatternDetectionPage({
  searchQuery,
  activeDataset,
  onDatasetIngested,
  onNavigate,
}: PatternDetectionPageProps) {
  const [config, setConfig] = useState<PatternAnalysisConfig>(DEFAULT_PATTERN_CONFIG);
  const [activeTab, setActiveTab] = useState<PatternSubTab>('overview');
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [verificationsByDataset, setVerificationsByDataset] = useState<
    Record<string, Record<string, VerificationDecision>>
  >(loadSavedVerifications);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        VERIFICATION_STORAGE_KEY,
        JSON.stringify(verificationsByDataset)
      );
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [verificationsByDataset]);

  // Reset open drawer when dataset changes so stale cluster details never linger
  useEffect(() => {
    setSelectedClusterId(null);
  }, [activeDataset?.id]);

  const analysis = useMemo(() => {
    if (!activeDataset) return null;
    return analyzeDatasetPatterns(activeDataset, config);
  }, [activeDataset, config]);

  const currentVerifications = useMemo(() => {
    if (!activeDataset) return {};
    return verificationsByDataset[activeDataset.id] ?? {};
  }, [activeDataset, verificationsByDataset]);

  const handleSetVerification = (itemId: string, decision: VerificationDecision) => {
    if (!activeDataset) return;
    setVerificationsByDataset((prev) => ({
      ...prev,
      [activeDataset.id]: {
        ...(prev[activeDataset.id] ?? {}),
        [itemId]: decision,
      },
    }));
  };

  const handleLoadSampleDataset = async () => {
    setLoadingDemo(true);
    setLoadError(null);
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
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load synthetic demonstration CSV.'
      );
    } finally {
      setLoadingDemo(false);
    }
  };

  const selectedCluster: DetectedCluster | null = useMemo(() => {
    if (!analysis || !selectedClusterId) return null;
    return analysis.clusters.find((c) => c.clusterId === selectedClusterId) ?? null;
  }, [analysis, selectedClusterId]);

  if (loadingDemo) {
    return <LoadingSkeleton variant="cards" rows={4} />;
  }

  if (loadError) {
    return <ErrorState message={loadError} onRetry={handleLoadSampleDataset} />;
  }

  if (!activeDataset || !analysis) {
    return (
      <div className="space-y-6">
        <SyntheticNoticeBanner
          compact
          note="Pattern Detection operates strictly on your uploaded CSV dataset from Data Intelligence. No hardcoded pattern results are fabricated when no dataset is loaded."
        />
        <EmptyState
          title="No uploaded grievance dataset ready for Pattern Detection"
          description="Upload a CSV file in Data Intelligence or load the 110-record synthetic Madhya Pradesh demonstration CSV to detect exact duplicates, multilingual semantic similarity, clusters, and emerging patterns."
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
    );
  }

  const { kpis } = analysis;

  return (
    <div className="space-y-6">
      <SyntheticNoticeBanner
        compact
        note={
          activeDataset.isSyntheticDemo
            ? 'All pattern detections, clusters, and trends below are computed directly from the active synthetic CSV dataset and are not connected to live MP CM Helpline 181.'
            : `Pattern metrics, duplicate groups, and clusters are computed directly from "${activeDataset.fileName}" using deterministic multilingual NLP.`
        }
      />

      <PatternControlsBar
        analysis={analysis}
        config={config}
        onChangeConfig={setConfig}
        onUploadNewCsv={() => onNavigate('data-intelligence')}
      />

      {/* 6 Required Pattern Detection KPI Cards */}
      <section
        aria-label="Pattern detection KPIs"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <KpiCard
          label="Total Patterns Detected"
          value={kpis.totalPatternsDetected}
          sublabel={`${analysis.validRecordsCount} valid rows`}
          tone="violet"
          icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
          onClick={() => setActiveTab('overview')}
        />
        <KpiCard
          label="Potential Duplicate Groups"
          value={kpis.potentialDuplicateGroups + kpis.duplicateIdGroups}
          sublabel={`${kpis.potentialDuplicateGroups} <=${config.duplicateTemporalWindowDays}d · ${kpis.duplicateIdGroups} dup ID`}
          tone="rose"
          icon={<Copy className="h-5 w-5" aria-hidden="true" />}
          onClick={() => setActiveTab('duplicates')}
        />
        <KpiCard
          label="Related Semantic Pairs"
          value={kpis.semanticSimilarityGroups}
          sublabel={`${kpis.glossaryConceptMatchGroups} glossary-only`}
          tone="cyan"
          icon={<GitCompare className="h-5 w-5" aria-hidden="true" />}
          onClick={() => setActiveTab('duplicates')}
        />
        <KpiCard
          label="Recurring Service Issues"
          value={kpis.recurringIssueClusters}
          sublabel={`${kpis.recurringTextCandidateGroups} repeated-text groups`}
          tone="violet"
          icon={<Layers className="h-5 w-5" aria-hidden="true" />}
          onClick={() => setActiveTab('clusters')}
        />
        <KpiCard
          label="Emerging Issues"
          value={kpis.emergingIssuesCount}
          sublabel={
            analysis.emerging.hasSufficientHistory
              ? 'Period-over-period'
              : 'Insufficient dates'
          }
          tone="amber"
          icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
          onClick={() => setActiveTab('emerging')}
        />
        <KpiCard
          label="Reopened Complaint Count"
          value={kpis.reopenedComplaintCount}
          sublabel="Explicit reopened flag"
          tone="amber"
          icon={<RotateCcw className="h-5 w-5" aria-hidden="true" />}
          onClick={() => setActiveTab('emerging')}
        />
      </section>

      {/* Module Sub-Navigation Tabs */}
      <nav
        aria-label="Pattern detection workspace views"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/80 bg-[#080E1E] p-1.5"
      >
        {(
          [
            { id: 'overview', label: 'Overview & Analytics Charts' },
            { id: 'clusters', label: `Recurring Issues (${analysis.clusters.length})` },
            {
              id: 'duplicates',
              label: `Duplicates, Recurrence & Similarity (${
                analysis.duplicateGroups.length +
                analysis.recurringTextCandidates.length +
                analysis.semanticPairs.length
              })`,
            },
            {
              id: 'emerging',
              label: `Emerging & Recurrence (${analysis.emerging.patterns.length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'border border-violet-500/45 bg-violet-600/25 text-slate-50 shadow-sm'
                : 'border border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Active Workspace Tab */}
      {activeTab === 'overview' && <PatternAnalyticsCharts analysis={analysis} />}

      {activeTab === 'clusters' && (
        <ClusterExplorer
          clusters={analysis.clusters}
          globalSearchQuery={searchQuery}
          verifications={currentVerifications}
          onSetVerification={handleSetVerification}
          onSelectCluster={(cluster) => setSelectedClusterId(cluster.clusterId)}
        />
      )}

      {activeTab === 'duplicates' && (
        <DuplicatesAndSimilarityPanel
          duplicateGroups={analysis.duplicateGroups}
          recurringTextCandidates={analysis.recurringTextCandidates}
          semanticPairs={analysis.semanticPairs}
          globalSearchQuery={searchQuery}
          verifications={currentVerifications}
          onSetVerification={handleSetVerification}
        />
      )}

      {activeTab === 'emerging' && <EmergingAndRecurrencePanel analysis={analysis} />}

      {/* Cluster Detail Drawer */}
      <ClusterDetailDrawer
        cluster={selectedCluster}
        decision={selectedCluster ? (currentVerifications[selectedCluster.clusterId] ?? 'pending') : 'pending'}
        onSetVerification={handleSetVerification}
        onClose={() => setSelectedClusterId(null)}
      />
    </div>
  );
}
