export type NavPageId =
  | 'overview'
  | 'data-intelligence'
  | 'pattern-detection'
  | 'root-cause'
  | 'geographic'
  | 'preventive-actions'
  | 'reports'
  | 'settings';

export type SeverityLevel = 'Critical' | 'High' | 'Medium' | 'Low';
export type ActionStatus = 'Planned' | 'In Progress' | 'Completed' | 'Blocked';
export type RiskTier = 'Critical' | 'High' | 'Moderate' | 'Low';
export type ViewDensity = 'comfortable' | 'compact';

export interface GrievanceRecord {
  id: string;
  referenceCode: string;
  title: string;
  description: string;
  department: string;
  category: string;
  district: string;
  zone: string;
  reportedAt: string;
  recurrenceCount: number;
  severity: SeverityLevel;
  status: 'Open' | 'Escalated' | 'Resolved' | 'Preventive Action Linked';
  clusterId: string;
  rootCauseId: string;
  isSyntheticDemo: true;
}

export interface RecurringPattern {
  id: string;
  title: string;
  department: string;
  complaintCount: number;
  repeatRatePct: number;
  avgResolutionDays: number;
  trendDeltaPct: number;
  primaryDistricts: string[];
  sampleKeywords: string[];
  status: 'Escalating' | 'Persistent' | 'Stabilizing';
}

export interface RootCauseEntity {
  id: string;
  title: string;
  department: string;
  category: string;
  affectedComplaints: number;
  repeatPreventablePct: number;
  systemicFactor: string;
  impactedZones: string[];
  recommendedIntervention: string;
  verificationSource: 'Synthetic Baseline Rule' | 'Pending Stage-2 Gemini Synthesis';
}

export interface GeographicHotspot {
  id: string;
  district: string;
  division: string;
  totalComplaints: number;
  recurringComplaints: number;
  repeatRatePct: number;
  riskTier: RiskTier;
  topCategory: string;
  coords: { x: number; y: number };
  populationIndex: number;
}

export interface PreventiveAction {
  id: string;
  title: string;
  department: string;
  targetRootCause: string;
  targetDistrict: string;
  owner: string;
  dueDate: string;
  status: ActionStatus;
  progressPct: number;
  estimatedRepeatReductionPct: number;
}

export interface IntelligenceFinding {
  id: string;
  title: string;
  summary: string;
  department: string;
  district: string;
  discoveredAt: string;
  severity: SeverityLevel;
  findingBasis: 'Synthetic Frequency Baseline' | 'Repeat Cluster Correlation' | 'Geographic Density Signal';
}

export interface EmergingIssue {
  id: string;
  topic: string;
  department: string;
  district: string;
  growthPct: number;
  recentCount: number;
  timeframe: string;
}

export interface MonthlyTrendPoint {
  month: string;
  totalGrievances: number;
  recurringComplaints: number;
  preventedRepeats: number;
}

export interface DepartmentStat {
  department: string;
  shortName: string;
  total: number;
  recurring: number;
  resolved: number;
  repeatRatePct: number;
}

export interface PatternVelocityPoint {
  week: string;
  waterSupply: number;
  powerOutage: number;
  roadRepair: number;
  welfareDelay: number;
}

export interface ReportArtifact {
  id: string;
  title: string;
  period: string;
  departmentScope: string;
  generatedAt: string;
  recordCount: number;
  summary: string;
  keyTakeaway: string;
}

export interface SystemNotification {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  targetPage: NavPageId;
  unread: boolean;
}

export interface DashboardOverviewPayload {
  kpis: {
    totalGrievancesAnalysed: number;
    totalGrievancesDeltaPct: number;
    recurringComplaints: number;
    recurringSharePct: number;
    identifiedRootCauses: number;
    rootCausesNewThisMonth: number;
    highRiskHotspots: number;
    criticalDistrictsCount: number;
  };
  trendsSeries: MonthlyTrendPoint[];
  departmentAnalysis: DepartmentStat[];
  hotspots: GeographicHotspot[];
  emergingIssues: EmergingIssue[];
  recentFindings: IntelligenceFinding[];
  preventiveSummary: {
    totalActions: number;
    inProgress: number;
    completed: number;
    planned: number;
    blocked: number;
    avgProgressPct: number;
    avgEstReductionPct: number;
  };
  datasetMeta: {
    mode: 'synthetic-demo';
    label: string;
    disclaimer: string;
    recordSampleSize: number;
    lastRefreshed: string;
  };
}

export interface SystemStatusPayload {
  datasetMode: 'synthetic-demo';
  datasetLabel: string;
  disclaimer: string;
  geminiConfigured: boolean;
  intelligenceEngineStage: string;
  intelligenceEngineNote: string;
  repositoryAdapter: {
    active: 'InMemorySyntheticRepository';
    firebaseReadyInterface: 'IGrievanceRepository';
    firebaseConfigured: boolean;
  };
}

export type DetectedLanguage = 'Hindi' | 'English' | 'Mixed (Hindi/English)' | 'Unknown';

export type CanonicalColumnName =
  | 'complaint_id'
  | 'complaint_text'
  | 'category'
  | 'department'
  | 'district'
  | 'location'
  | 'submission_date'
  | 'resolution_date'
  | 'status'
  | 'is_reopened'
  | 'repeat_count';

export interface CanonicalGrievanceRow {
  rowIndex: number;
  complaint_id: string;
  complaint_text: string;
  category: string;
  department: string;
  district: string;
  location: string;
  submission_date: string;
  resolution_date: string;
  status: string;
  is_reopened: boolean | null;
  is_reopened_raw: string;
  repeat_count: number | null;
  repeat_count_raw: string;
  detectedLanguage: DetectedLanguage;
  issues: string[];
  isDuplicateId: boolean;
  isEmptyRow: boolean;
}

export interface ColumnValidationReport {
  presentColumns: CanonicalColumnName[];
  missingRequiredColumns: CanonicalColumnName[];
  missingOptionalColumns: CanonicalColumnName[];
  extraColumns: string[];
  isSchemaValid: boolean;
  messages: string[];
}

export interface CleaningOperationSummary {
  whitespaceNormalizedFields: number;
  emptyRowsDetected: number;
  duplicateIdCount: number;
  duplicateIds: string[];
  invalidDateCount: number;
  missingFieldStats: Record<CanonicalColumnName, number>;
  totalMissingCells: number;
  totalCellsEvaluated: number;
}

export interface DatasetAnalyticsSummary {
  totalComplaints: number;
  validRecordCount: number;
  uniqueDistricts: number;
  districtList: string[];
  departmentsRepresented: number;
  departmentList: string[];
  openComplaints: number;
  closedComplaints: number;
  reopenedComplaints: number;
  missingDataPct: number;
  languageBreakdown: {
    hindi: number;
    english: number;
    mixed: number;
    unknown: number;
  };
}

export interface IngestedDataset {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  encodingDetected: 'UTF-8' | 'UTF-8 BOM';
  uploadedAt: string;
  isSyntheticDemo: boolean;
  rows: CanonicalGrievanceRow[];
  validation: ColumnValidationReport;
  cleaning: CleaningOperationSummary;
  analytics: DatasetAnalyticsSummary;
}

export interface DatasetHistoryEntry {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  uploadedAt: string;
  totalRecords: number;
  missingDataPct: number;
  duplicateIdCount: number;
  isSchemaValid: boolean;
  isSyntheticDemo: boolean;
}

// --- Phase 3: Pattern Detection Intelligence Engine ---

export type VerificationDecision =
  | 'pending'
  | 'potential_duplicate'
  | 'recurring_issue'
  | 'related_semantic'
  | 'irrelevant';

export type DuplicateMatchType =
  | 'Potential Duplicate Submission'
  | 'Recurring Service Issue'
  | 'Duplicate Complaint ID';

export interface RelationshipExplanation {
  matchedBecause: string;
  algorithmContribution: string;
  matchingBasis:
    | 'Text-Based'
    | 'Hybrid (Text + Domain Glossary)'
    | 'Glossary-Based (Concept Only)'
    | 'Identifier Match';
  temporalCondition: string;
  geographicCondition: string;
  verificationReason: string;
}

export interface DuplicateComplaintItem {
  rowIndex: number;
  complaint_id: string;
  complaint_text: string;
  department: string;
  category: string;
  district: string;
  location: string;
  submission_date: string;
  status: string;
  is_reopened: boolean;
  repeat_count: number;
  similarityPct: number;
  matchReason: string;
}

export interface DuplicateGroup {
  groupId: string;
  matchType: DuplicateMatchType;
  original: DuplicateComplaintItem;
  duplicates: DuplicateComplaintItem[];
  averageSimilarityPct: number;
  temporalSpanDays: number | null;
  firstReportedDate: string;
  latestReportedDate: string;
  reportingIntervalsDays: number[];
  affectedLocations: string[];
  reopenedCount: number;
  totalRepeatSignals: number;
  locationConsistent: boolean;
  metadataConsistent: boolean;
  classificationReason: string;
  matchingEvidence: string;
  explanation: RelationshipExplanation;
  requiresHumanVerification: boolean;
}

export type SemanticMatchClassification =
  | 'Related Semantic Complaint'
  | 'Domain Concept Match – Requires Verification';

export type SimilarityConfidenceLevel = 'High' | 'Medium' | 'Low';

export interface SimilarityScoreBreakdown {
  overallPct: number;
  wordTfIdfPct: number;
  charNgramPct: number;
  bilingualConceptPct: number;
  confidenceLevel: SimilarityConfidenceLevel;
  confidenceNote: string;
  isGlossaryOnly: boolean;
  matchedTerms: string[];
  matchedConcepts: string[];
  evidenceSummary: string;
}

export interface SemanticSimilarityPair {
  pairId: string;
  classification: SemanticMatchClassification;
  sourceRowIndex: number;
  sourceId: string;
  sourceText: string;
  sourceLanguage: DetectedLanguage;
  sourceDepartment: string;
  sourceCategory: string;
  sourceDistrict: string;
  sourceLocation: string;
  sourceDate: string;
  targetRowIndex: number;
  targetId: string;
  targetText: string;
  targetLanguage: DetectedLanguage;
  targetDepartment: string;
  targetCategory: string;
  targetDistrict: string;
  targetLocation: string;
  targetDate: string;
  breakdown: SimilarityScoreBreakdown;
  explanation: RelationshipExplanation;
  requiresHumanVerification: boolean;
  verificationReason: string;
}

export interface ClusterAssociatedComplaint {
  rowIndex: number;
  complaint_id: string;
  complaint_text: string;
  category: string;
  department: string;
  district: string;
  location: string;
  submission_date: string;
  resolution_date: string;
  status: string;
  is_reopened: boolean;
  repeat_count: number;
  detectedLanguage: DetectedLanguage;
  similarityToClusterPct: number;
  matchTypeLabel:
    | 'Exact Text Match'
    | 'Near-Exact Match'
    | 'Semantic Match'
    | 'Domain Concept Match (Verify)'
    | 'Anchor Record';
}

export interface ClusterGeoBreakdownItem {
  name: string;
  count: number;
  reopenedCount: number;
}

export interface ClusterTimelinePoint {
  date: string;
  count: number;
  reopenedCount: number;
}

export interface DetectedCluster {
  clusterId: string;
  classification: 'Recurring Service Issue';
  issueBasis: 'Repeated Text Across Dates' | 'Repeated Real-World Service Issue';
  clusterName: string;
  primaryCategory: string;
  department: string;
  complaintCount: number;
  affectedDistricts: ClusterGeoBreakdownItem[];
  affectedLocations: ClusterGeoBreakdownItem[];
  firstReportedDate: string;
  latestReportedDate: string;
  spanDays: number | null;
  reportingIntervalsDays: number[];
  minIntervalDays: number | null;
  maxIntervalDays: number | null;
  reopenedCount: number;
  reopenRatePct: number;
  totalRepeatSignals: number;
  avgRepeatCount: number;
  avgIntervalDays: number | null;
  averageSimilarityPct: number;
  commonKeywords: string[];
  matchedConcepts: string[];
  evidenceSummary: string;
  explanation: RelationshipExplanation;
  requiresHumanVerification: boolean;
  verificationNote: string;
  timeline: ClusterTimelinePoint[];
  complaints: ClusterAssociatedComplaint[];
}

export interface RecurrenceBucketItem {
  name: string;
  totalComplaints: number;
  recurringComplaints: number;
  reopenedComplaints: number;
  clusterAppearances: number;
  repeatSharePct: number;
}

export interface TimelineRecurrencePoint {
  date: string;
  total: number;
  clustered: number;
  reopened: number;
  exactDuplicates: number;
}

export interface ClusterSizeBucket {
  bucket: string;
  clusterCount: number;
  complaintCount: number;
}

export type EmergingPriorityLevel =
  | 'Critical'
  | 'High'
  | 'Medium'
  | 'Low'
  | 'Insufficient Data';

export interface EmergingPatternItem {
  id: string;
  issueName: string;
  department: string;
  category: string;
  affectedDistrictLocation: string;
  recentCount: number;
  previousCount: number;
  absoluteIncrease: number;
  reopenedRecentCount: number;
  percentageChange: number | null;
  changeLabel: string;
  priorityLevel: EmergingPriorityLevel;
  priorityReason: string;
  supportingEvidence: string;
  sampleComplaintIds: string[];
  totalEvidenceCount: number;
}

export interface EmergingPatternAnalysis {
  hasSufficientHistory: boolean;
  insufficientReason: string | null;
  previousPeriodLabel: string;
  recentPeriodLabel: string;
  datedRecordCount: number;
  distinctDateCount: number;
  patterns: EmergingPatternItem[];
}

export interface PatternAnalysisConfig {
  semanticThresholdPct: number; // e.g., 55
  nearDuplicateThresholdPct: number; // e.g., 90
  duplicateTemporalWindowDays: number; // e.g., 3
  enforceDepartmentCategoryGuard: boolean;
}

export interface PatternAnalysisResult {
  datasetId: string;
  datasetName: string;
  analyzedAt: string;
  processingTimeMs: number;
  totalRecordsAnalyzed: number;
  validRecordsCount: number;
  config: PatternAnalysisConfig;
  kpis: {
    totalPatternsDetected: number;
    potentialDuplicateGroups: number;
    duplicateIdGroups: number;
    recurringTextCandidateGroups: number;
    semanticSimilarityGroups: number;
    glossaryConceptMatchGroups: number;
    recurringIssueClusters: number;
    emergingIssuesCount: number;
    reopenedComplaintCount: number;
  };
  conceptDistinction: {
    potentialDuplicateRows: number;
    recurringTextCandidateRows: number;
    semanticPairCount: number;
    glossaryConceptPairCount: number;
    reopenedComplaints: number;
    recurringServiceClusterRows: number;
  };
  duplicateGroups: DuplicateGroup[];
  recurringTextCandidates: DuplicateGroup[];
  semanticPairs: SemanticSimilarityPair[];
  clusters: DetectedCluster[];
  distributions: {
    byCategory: RecurrenceBucketItem[];
    byDepartment: RecurrenceBucketItem[];
    byDistrict: RecurrenceBucketItem[];
    byLocation: RecurrenceBucketItem[];
    timeline: TimelineRecurrencePoint[];
    clusterSizes: ClusterSizeBucket[];
  };
  repeatIntervals: {
    clustersWithIntervals: number;
    averageDaysBetweenRepeats: number | null;
    medianDaysBetweenRepeats: number | null;
    shortestIntervalDays: number | null;
  };
  emerging: EmergingPatternAnalysis;
}

// --- Phase 4: AI Root Cause Intelligence Engine ---

export type EvidenceStrengthLevel =
  | 'Strong Evidence'
  | 'Moderate Evidence'
  | 'Weak Evidence'
  | 'Insufficient Evidence';

export type HypothesisConfidenceLevel =
  | 'High Confidence'
  | 'Moderate Confidence'
  | 'Low Confidence'
  | 'Insufficient Data';

export type HypothesisVerificationStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'investigate';

export type RecommendationReviewStatus =
  | 'pending'
  | 'approved'
  | 'modified'
  | 'rejected';

export interface ClusterEvidenceComplaintInput {
  rowIndex: number;
  complaint_id: string;
  complaint_text: string;
  category: string;
  department: string;
  district: string;
  location: string;
  submission_date: string;
  resolution_date: string;
  status: string;
  is_reopened: boolean;
  repeat_count: number;
  detectedLanguage: DetectedLanguage;
  similarityToClusterPct: number;
  matchTypeLabel: ClusterAssociatedComplaint['matchTypeLabel'];
}

export interface ClusterEvidenceInput {
  datasetId: string;
  datasetName: string;
  isSyntheticDemo: boolean;
  clusterId: string;
  clusterName: string;
  primaryCategory: string;
  department: string;
  issueBasis: DetectedCluster['issueBasis'];
  complaintCount: number;
  reopenedCount: number;
  reopenRatePct: number;
  totalRepeatSignals: number;
  avgRepeatCount: number;
  averageSimilarityPct: number;
  firstReportedDate: string;
  latestReportedDate: string;
  spanDays: number | null;
  reportingIntervalsDays: number[];
  minIntervalDays: number | null;
  maxIntervalDays: number | null;
  avgIntervalDays: number | null;
  affectedDistricts: ClusterGeoBreakdownItem[];
  affectedLocations: ClusterGeoBreakdownItem[];
  timeline: ClusterTimelinePoint[];
  commonKeywords: string[];
  matchedConcepts: string[];
  evidenceSummary: string;
  patternExplanation: RelationshipExplanation;
  phase3VerificationDecision: VerificationDecision;
  complaints: ClusterEvidenceComplaintInput[];
}

export type EvidenceClassification =
  | 'Supporting Evidence'
  | 'Contradictory Evidence'
  | 'Neutral Evidence'
  | 'Insufficient Evidence';

export interface HypothesisRecordEvidence {
  complaintId: string;
  rowIndex: number;
  classification: EvidenceClassification;
  rationale: string;
  complaintDate: string;
  location: string;
  district: string;
  department: string;
  category: string;
  complaintText: string;
  status: string;
  resolutionDate: string;
  isReopened: boolean;
  repeatCount: number;
  detectedLanguage: DetectedLanguage;
  similarityToClusterPct: number;
  matchTypeLabel: ClusterAssociatedComplaint['matchTypeLabel'];
}

export interface EvidenceCoverageMetrics {
  totalClusterRecords: number;
  recordsAnalyzed: number;
  supportingRecords: number;
  contradictoryRecords: number;
  neutralRecords: number;
  insufficientEvidenceRecords: number;
  unexaminedClusterRecords: number;
  supportingPctOfAnalyzed: number;
  coveragePctOfCluster: number;
}

export interface RootCauseHypothesis {
  hypothesisId: string;
  clusterId: string;
  rank: number;
  isAlternative: boolean;
  title: string;
  explanation: string;
  supportingComplaintIds: string[];
  supportingEvidence: string[];
  contradictoryOrMissingEvidence: string[];
  uncertaintyAndLimitations: string[];
  unverifiedReferencesFiltered: string[];
  recordEvidence: HypothesisRecordEvidence[];
  evidenceCoverage: EvidenceCoverageMetrics;
  relevantDepartment: string;
  affectedLocation: string;
  affectedDistrict: string;
  evidenceStrength: EvidenceStrengthLevel;
  confidenceIndicator: HypothesisConfidenceLevel;
  confidenceRationale: string;
  additionalVerificationRequirements: string[];
  distinctionFromObservedFacts: string;
}

export interface PreventiveRecommendation {
  recommendationId: string;
  clusterId: string;
  relatedHypothesisId: string;
  relatedHypothesisTitle: string;
  title: string;
  description: string;
  suggestedDepartment: string;
  priority: SeverityLevel;
  expectedOutcome: string;
  requiredVerification: string;
  suggestedNextAction: string;
}

export interface ClusterRootCauseAnalysisResult {
  analysisId: string;
  datasetId: string;
  clusterId: string;
  clusterName: string;
  category: string;
  department: string;
  evidenceHash: string;
  analyzedAt: string;
  modelUsed: string;
  cached: boolean;
  insufficientEvidence: boolean;
  insufficientEvidenceMessage: string | null;
  observedFactsSummary: string[];
  patternDetectionSummary: string[];
  aiSynthesisDisclaimer: string;
  hypotheses: RootCauseHypothesis[];
  recommendations: PreventiveRecommendation[];
}

export interface AnalystAuditEntry {
  entryId: string;
  timestamp: string;
  targetType: 'hypothesis' | 'recommendation';
  targetId: string;
  actionLabel: string;
  statusAfter: HypothesisVerificationStatus | RecommendationReviewStatus;
  note: string;
  modifiedText?: string;
}

export interface HypothesisReviewState {
  hypothesisId: string;
  status: HypothesisVerificationStatus;
  analystNotes: string;
  updatedAt: string;
}

export interface RecommendationReviewState {
  recommendationId: string;
  status: RecommendationReviewStatus;
  modifiedTitle?: string;
  modifiedDescription?: string;
  modifiedNextAction?: string;
  analystNotes: string;
  updatedAt: string;
}

export interface DatasetRootCauseReviewStore {
  hypotheses: Record<string, HypothesisReviewState>;
  recommendations: Record<string, RecommendationReviewState>;
  auditTrail: AnalystAuditEntry[];
}

export interface RootCauseDashboardKpis {
  totalClustersAnalysed: number;
  rootCauseHypothesesGenerated: number;
  highEvidenceFindings: number;
  findingsAwaitingVerification: number;
  preventiveRecommendations: number;
  pendingOfficerReviews: number;
}

export interface RootCauseExplorerFilter {
  searchQuery: string;
  district: string;
  department: string;
  category: string;
  evidenceStrength: EvidenceStrengthLevel | 'All';
}
