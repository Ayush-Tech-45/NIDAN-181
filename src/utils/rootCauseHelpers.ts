import type {
  AnalystAuditEntry,
  ClusterEvidenceComplaintInput,
  ClusterEvidenceInput,
  ClusterRootCauseAnalysisResult,
  DatasetRootCauseReviewStore,
  DetectedCluster,
  EvidenceClassification,
  EvidenceCoverageMetrics,
  EvidenceStrengthLevel,
  HypothesisConfidenceLevel,
  HypothesisRecordEvidence,
  HypothesisReviewState,
  HypothesisVerificationStatus,
  IngestedDataset,
  PreventiveRecommendation,
  RecommendationReviewState,
  RecommendationReviewStatus,
  RootCauseDashboardKpis,
  RootCauseExplorerFilter,
  RootCauseHypothesis,
  SeverityLevel,
  VerificationDecision,
} from '../types/nidan';

export const SYNTHETIC_ROOT_CAUSE_BANNER_TEXT =
  'Synthetic Demonstration Analysis – Not Based on Actual CM Helpline 181 Records.';

export const INSUFFICIENT_EVIDENCE_MESSAGE =
  'Insufficient evidence to determine the underlying cause.';

const VALID_EVIDENCE_STRENGTHS = new Set<EvidenceStrengthLevel>([
  'Strong Evidence',
  'Moderate Evidence',
  'Weak Evidence',
  'Insufficient Evidence',
]);

const VALID_CONFIDENCE_LEVELS = new Set<HypothesisConfidenceLevel>([
  'High Confidence',
  'Moderate Confidence',
  'Low Confidence',
  'Insufficient Data',
]);

const VALID_EVIDENCE_CLASSIFICATIONS = new Set<EvidenceClassification>([
  'Supporting Evidence',
  'Contradictory Evidence',
  'Neutral Evidence',
  'Insufficient Evidence',
]);

const VALID_PRIORITIES = new Set<SeverityLevel>(['Critical', 'High', 'Medium', 'Low']);

export function createEmptyReviewStore(): DatasetRootCauseReviewStore {
  return {
    hypotheses: {},
    recommendations: {},
    auditTrail: [],
  };
}

/**
 * Extracts a bounded, traceable evidence packet directly from Pattern Detection's DetectedCluster.
 * Preserves Hindi/English text, IDs, dates, intervals, reopened indicators, and Phase 3 decisions.
 */
export function buildClusterEvidenceInput(
  cluster: DetectedCluster,
  dataset: Pick<IngestedDataset, 'id' | 'fileName' | 'isSyntheticDemo'>,
  phase3VerificationDecision: VerificationDecision = 'pending'
): ClusterEvidenceInput {
  return {
    datasetId: dataset.id,
    datasetName: dataset.fileName,
    isSyntheticDemo: dataset.isSyntheticDemo,
    clusterId: cluster.clusterId,
    clusterName: cluster.clusterName,
    primaryCategory: cluster.primaryCategory,
    department: cluster.department,
    issueBasis: cluster.issueBasis,
    complaintCount: cluster.complaintCount,
    reopenedCount: cluster.reopenedCount,
    reopenRatePct: cluster.reopenRatePct,
    totalRepeatSignals: cluster.totalRepeatSignals,
    avgRepeatCount: cluster.avgRepeatCount,
    averageSimilarityPct: cluster.averageSimilarityPct,
    firstReportedDate: cluster.firstReportedDate,
    latestReportedDate: cluster.latestReportedDate,
    spanDays: cluster.spanDays,
    reportingIntervalsDays: [...cluster.reportingIntervalsDays],
    minIntervalDays: cluster.minIntervalDays,
    maxIntervalDays: cluster.maxIntervalDays,
    avgIntervalDays: cluster.avgIntervalDays,
    affectedDistricts: cluster.affectedDistricts.map((d) => ({ ...d })),
    affectedLocations: cluster.affectedLocations.map((l) => ({ ...l })),
    timeline: cluster.timeline.map((t) => ({ ...t })),
    commonKeywords: [...cluster.commonKeywords],
    matchedConcepts: [...cluster.matchedConcepts],
    evidenceSummary: cluster.evidenceSummary,
    patternExplanation: { ...cluster.explanation },
    phase3VerificationDecision,
    complaints: cluster.complaints.slice(0, 60).map((c) => ({
      rowIndex: c.rowIndex,
      complaint_id: c.complaint_id,
      complaint_text: c.complaint_text,
      category: c.category,
      department: c.department,
      district: c.district,
      location: c.location,
      submission_date: c.submission_date,
      resolution_date: c.resolution_date,
      status: c.status,
      is_reopened: c.is_reopened,
      repeat_count: c.repeat_count,
      detectedLanguage: c.detectedLanguage,
      similarityToClusterPct: c.similarityToClusterPct,
      matchTypeLabel: c.matchTypeLabel,
    })),
  };
}

/**
 * Deterministic 64-bit-like hex hash over cluster evidence so unchanged clusters reuse cached AI analysis.
 */
export function computeClusterEvidenceHash(input: ClusterEvidenceInput): string {
  const canonical = JSON.stringify({
    datasetId: input.datasetId,
    clusterId: input.clusterId,
    primaryCategory: input.primaryCategory,
    department: input.department,
    phase3VerificationDecision: input.phase3VerificationDecision,
    complaintCount: input.complaintCount,
    reopenedCount: input.reopenedCount,
    complaints: input.complaints.map((c) => [
      c.complaint_id,
      c.complaint_text,
      c.submission_date,
      c.district,
      c.location,
      c.is_reopened,
      c.repeat_count,
    ]),
  });

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const code = canonical.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function buildObservedFactsSummary(input: ClusterEvidenceInput): string[] {
  const topDistricts = input.affectedDistricts
    .slice(0, 3)
    .map((d) => `${d.name} (${d.count})`)
    .join(', ');
  const topLocations = input.affectedLocations
    .slice(0, 3)
    .map((l) => `${l.name} (${l.count})`)
    .join(', ');

  const facts: string[] = [
    `${input.complaintCount} related complaint records in canonical category "${input.primaryCategory}" under "${input.department}".`,
    `Observed reporting window: ${input.firstReportedDate || 'Unknown'} to ${input.latestReportedDate || 'Unknown'}${input.spanDays !== null ? ` (${input.spanDays} day span)` : ''}.`,
    `${input.reopenedCount} complaints (${input.reopenRatePct}%) have an explicit reopened indicator; cumulative repeat signals: ${input.totalRepeatSignals}.`,
  ];

  if (topDistricts) {
    facts.push(`Observed districts: ${topDistricts}.`);
  }
  if (topLocations) {
    facts.push(`Observed locations/wards: ${topLocations}.`);
  }
  return facts;
}

export function buildPatternDetectionSummary(input: ClusterEvidenceInput): string[] {
  const items: string[] = [
    `Grouping basis: ${input.issueBasis} with ${input.averageSimilarityPct}% mean similarity across records.`,
    `Pattern engine reasoning: ${input.patternExplanation.matchedBecause}`,
  ];
  if (input.avgIntervalDays !== null) {
    items.push(
      `Measured recurrence intervals: avg ${input.avgIntervalDays}d (min ${input.minIntervalDays ?? '—'}d, max ${input.maxIntervalDays ?? '—'}d).`
    );
  }
  if (input.commonKeywords.length > 0) {
    items.push(`Extracted bilingual terms: ${input.commonKeywords.slice(0, 8).join(', ')}.`);
  }
  items.push(
    `Phase 3 human verification decision: ${formatPhase3DecisionLabel(input.phase3VerificationDecision)}.`
  );
  return items;
}

export function formatPhase3DecisionLabel(decision: VerificationDecision): string {
  switch (decision) {
    case 'potential_duplicate':
      return 'Potential Duplicate Submission';
    case 'recurring_issue':
      return 'Confirmed Recurring Issue';
    case 'related_semantic':
      return 'Related Semantic Complaint';
    case 'irrelevant':
      return 'Marked Irrelevant / False Positive';
    case 'pending':
    default:
      return 'Pending Analyst Verification';
  }
}

function cleanStringArray(value: unknown, maxItems = 8): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

function mapConfidenceFromStrength(strength: EvidenceStrengthLevel): HypothesisConfidenceLevel {
  switch (strength) {
    case 'Strong Evidence':
      return 'High Confidence';
    case 'Moderate Evidence':
      return 'Moderate Confidence';
    case 'Weak Evidence':
      return 'Low Confidence';
    case 'Insufficient Evidence':
    default:
      return 'Insufficient Data';
  }
}

export interface RawGeminiEvidenceMapping {
  complaintId?: unknown;
  classification?: unknown;
  rationale?: unknown;
}

export interface RawGeminiRootCauseOutput {
  insufficientEvidence?: unknown;
  insufficientEvidenceReason?: unknown;
  hypotheses?: Array<{
    title?: unknown;
    isAlternative?: unknown;
    explanation?: unknown;
    supportingComplaintIds?: unknown;
    contradictoryComplaintIds?: unknown;
    insufficientComplaintIds?: unknown;
    evidenceNotes?: unknown;
    evidenceMappings?: unknown;
    supportingEvidence?: unknown;
    contradictoryOrMissingEvidence?: unknown;
    uncertaintyAndLimitations?: unknown;
    relevantDepartment?: unknown;
    affectedLocation?: unknown;
    affectedDistrict?: unknown;
    evidenceStrength?: unknown;
    confidenceIndicator?: unknown;
    confidenceRationale?: unknown;
    additionalVerificationRequirements?: unknown;
    distinctionFromObservedFacts?: unknown;
  }>;
  recommendations?: Array<{
    title?: unknown;
    description?: unknown;
    relatedHypothesisIndex?: unknown;
    relatedHypothesisTitle?: unknown;
    suggestedDepartment?: unknown;
    priority?: unknown;
    expectedOutcome?: unknown;
    requiredVerification?: unknown;
    suggestedNextAction?: unknown;
  }>;
}

const CLASSIFICATION_PRECEDENCE: Record<EvidenceClassification, number> = {
  'Contradictory Evidence': 4,
  'Supporting Evidence': 3,
  'Insufficient Evidence': 2,
  'Neutral Evidence': 1,
};

function isRecordInsufficientForEvaluation(record: ClusterEvidenceComplaintInput): string | null {
  const textLen = record.complaint_text.trim().length;
  const missingDate = !record.submission_date || record.submission_date.trim() === '';
  const missingLocation =
    (!record.location ||
      record.location.trim() === '' ||
      record.location.trim().toLowerCase() === 'unspecified') &&
    (!record.district ||
      record.district.trim() === '' ||
      record.district.trim().toLowerCase() === 'unknown');

  if (textLen < 16) {
    return 'Complaint text is too brief (< 16 characters) to evaluate causal attribution reliably.';
  }
  if (missingDate && missingLocation) {
    return 'Missing both submission date and location/district metadata, preventing temporal or spatial attribution.';
  }
  if (
    record.matchTypeLabel === 'Domain Concept Match (Verify)' &&
    record.similarityToClusterPct < 45 &&
    !record.is_reopened
  ) {
    return `Low cluster similarity (${record.similarityToClusterPct}%) based solely on concept glossary match without direct operational overlap.`;
  }
  return null;
}

export function computeEvidenceCoverageMetrics(
  recordEvidence: HypothesisRecordEvidence[],
  totalClusterRecords: number
): EvidenceCoverageMetrics {
  const recordsAnalyzed = recordEvidence.length;
  let supportingRecords = 0;
  let contradictoryRecords = 0;
  let neutralRecords = 0;
  let insufficientEvidenceRecords = 0;

  for (const rec of recordEvidence) {
    switch (rec.classification) {
      case 'Supporting Evidence':
        supportingRecords++;
        break;
      case 'Contradictory Evidence':
        contradictoryRecords++;
        break;
      case 'Neutral Evidence':
        neutralRecords++;
        break;
      case 'Insufficient Evidence':
        insufficientEvidenceRecords++;
        break;
    }
  }

  const effectiveClusterTotal = Math.max(totalClusterRecords, recordsAnalyzed);
  const unexaminedClusterRecords = Math.max(0, effectiveClusterTotal - recordsAnalyzed);
  const supportingPctOfAnalyzed =
    recordsAnalyzed > 0 ? Math.round((supportingRecords / recordsAnalyzed) * 100) : 0;
  const coveragePctOfCluster =
    effectiveClusterTotal > 0 ? Math.round((recordsAnalyzed / effectiveClusterTotal) * 100) : 0;

  return {
    totalClusterRecords: effectiveClusterTotal,
    recordsAnalyzed,
    supportingRecords,
    contradictoryRecords,
    neutralRecords,
    insufficientEvidenceRecords,
    unexaminedClusterRecords,
    supportingPctOfAnalyzed,
    coveragePctOfCluster,
  };
}

/**
 * Classifies every analyzed complaint record in the cluster into a mutually exclusive
 * category (`Supporting Evidence`, `Contradictory Evidence`, `Neutral Evidence`, or
 * `Insufficient Evidence`) with zero duplicate counting and strict validation against real records.
 */
export function classifyHypothesisRecordEvidence(params: {
  rawMappings: unknown;
  rawSupportingIds: string[];
  rawContradictoryIds?: string[];
  rawInsufficientIds?: string[];
  rawEvidenceNotes?: string[];
  input: ClusterEvidenceInput;
  isInsufficientHypothesis: boolean;
}): {
  recordEvidence: HypothesisRecordEvidence[];
  evidenceCoverage: EvidenceCoverageMetrics;
  verifiedSupportingIds: string[];
  unverifiedReferencesFiltered: string[];
} {
  const {
    rawMappings,
    rawSupportingIds,
    rawContradictoryIds = [],
    rawInsufficientIds = [],
    rawEvidenceNotes = [],
    input,
    isInsufficientHypothesis,
  } = params;
  const validComplaintIds = new Set(input.complaints.map((c) => c.complaint_id));
  const unverifiedSet = new Set<string>();

  for (const id of [...rawSupportingIds, ...rawContradictoryIds, ...rawInsufficientIds]) {
    if (!validComplaintIds.has(id)) {
      unverifiedSet.add(id);
    }
  }

  const notesById = new Map<string, string>();
  for (const line of rawEvidenceNotes) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const candidateId = line.slice(0, idx).trim();
    const text = line.slice(idx + 1).trim();
    if (validComplaintIds.has(candidateId) && text && !notesById.has(candidateId)) {
      notesById.set(candidateId, text);
    }
  }

  const mappedById = new Map<
    string,
    { classification: EvidenceClassification; rationale: string }
  >();

  const registerMapping = (
    complaintId: string,
    classification: EvidenceClassification,
    rationale: string
  ) => {
    const existing = mappedById.get(complaintId);
    if (
      !existing ||
      CLASSIFICATION_PRECEDENCE[classification] >
        CLASSIFICATION_PRECEDENCE[existing.classification]
    ) {
      mappedById.set(complaintId, {
        classification,
        rationale: rationale || existing?.rationale || '',
      });
    }
  };

  for (const id of rawContradictoryIds) {
    if (validComplaintIds.has(id)) {
      registerMapping(id, 'Contradictory Evidence', notesById.get(id) ?? '');
    }
  }
  for (const id of rawInsufficientIds) {
    if (validComplaintIds.has(id)) {
      registerMapping(id, 'Insufficient Evidence', notesById.get(id) ?? '');
    }
  }

  if (Array.isArray(rawMappings)) {
    for (const entry of rawMappings) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as RawGeminiEvidenceMapping;
      const complaintId = typeof obj.complaintId === 'string' ? obj.complaintId.trim() : '';
      if (!complaintId) continue;

      if (!validComplaintIds.has(complaintId)) {
        unverifiedSet.add(complaintId);
        continue;
      }

      const rawClass =
        typeof obj.classification === 'string' ? obj.classification.trim() : '';
      if (!VALID_EVIDENCE_CLASSIFICATIONS.has(rawClass as EvidenceClassification)) {
        continue;
      }
      const classification = rawClass as EvidenceClassification;
      const rationale = typeof obj.rationale === 'string' ? obj.rationale.trim() : '';
      registerMapping(complaintId, classification, rationale);
    }
  }

  const supportingIdSet = new Set(rawSupportingIds.filter((id) => validComplaintIds.has(id)));
  const recordEvidence: HypothesisRecordEvidence[] = [];
  const verifiedSupportingIdSet = new Set<string>();

  for (const c of input.complaints) {
    const sparsityReason = isRecordInsufficientForEvaluation(c);
    const aiMapped = mappedById.get(c.complaint_id);
    const explicitNote = notesById.get(c.complaint_id);

    let classification: EvidenceClassification;
    let rationale: string;

    if (isInsufficientHypothesis) {
      classification = 'Insufficient Evidence';
      rationale =
        aiMapped?.rationale ||
        explicitNote ||
        sparsityReason ||
        'Cluster records lack fault-specific operational diagnostics needed to attribute a concrete root cause.';
    } else if (aiMapped) {
      if (sparsityReason && aiMapped.classification === 'Supporting Evidence') {
        classification = 'Insufficient Evidence';
        rationale = `${sparsityReason} (Downgraded from AI citation to enforce traceability guardrails.)`;
      } else {
        classification = aiMapped.classification;
        rationale =
          aiMapped.rationale ||
          explicitNote ||
          (classification === 'Supporting Evidence'
            ? `Cited as supporting evidence for this hypothesis (${c.similarityToClusterPct}% cluster similarity).`
            : classification === 'Contradictory Evidence'
              ? 'Identified as presenting facts or status inconsistent with this hypothesis.'
              : classification === 'Insufficient Evidence'
                ? 'Available complaint fields do not establish or refute this hypothesis.'
                : 'Present in the cluster with consistent topic/category but neutral regarding this specific causal mechanism.');
      }
    } else if (sparsityReason) {
      classification = 'Insufficient Evidence';
      rationale = sparsityReason;
    } else if (supportingIdSet.has(c.complaint_id)) {
      classification = 'Supporting Evidence';
      rationale =
        explicitNote ||
        `Cited in hypothesis supporting record IDs (${c.similarityToClusterPct}% similarity${c.is_reopened ? ', reopened ticket' : ''}).`;
    } else {
      classification = 'Neutral Evidence';
      rationale =
        explicitNote ||
        `Part of cluster (${c.matchTypeLabel}, ${c.similarityToClusterPct}% similarity), but not directly cited as confirming or contradicting this specific hypothesis.`;
    }

    if (classification === 'Supporting Evidence') {
      verifiedSupportingIdSet.add(c.complaint_id);
    }

    recordEvidence.push({
      complaintId: c.complaint_id,
      rowIndex: c.rowIndex,
      classification,
      rationale,
      complaintDate: c.submission_date,
      location: c.location,
      district: c.district,
      department: c.department,
      category: c.category,
      complaintText: c.complaint_text,
      status: c.status,
      resolutionDate: c.resolution_date,
      isReopened: c.is_reopened,
      repeatCount: c.repeat_count,
      detectedLanguage: c.detectedLanguage,
      similarityToClusterPct: c.similarityToClusterPct,
      matchTypeLabel: c.matchTypeLabel,
    });
  }

  // Sort record evidence for crisp analyst inspection: Contradictory & Supporting first, then Neutral, then Insufficient
  const displayOrder: Record<EvidenceClassification, number> = {
    'Supporting Evidence': 1,
    'Contradictory Evidence': 2,
    'Neutral Evidence': 3,
    'Insufficient Evidence': 4,
  };
  recordEvidence.sort(
    (a, b) => displayOrder[a.classification] - displayOrder[b.classification] || a.rowIndex - b.rowIndex
  );

  const evidenceCoverage = computeEvidenceCoverageMetrics(recordEvidence, input.complaintCount);

  return {
    recordEvidence,
    evidenceCoverage,
    verifiedSupportingIds: Array.from(verifiedSupportingIdSet),
    unverifiedReferencesFiltered: Array.from(unverifiedSet),
  };
}

/**
 * Validates and sanitizes structured Gemini JSON output against the real cluster evidence packet.
 * Strictly strips any hallucinated complaint IDs not present in the cluster, classifies all
 * analyzed records without double-counting, and applies qualitative confidence guardrails.
 */
export function sanitizeRootCauseAnalysisResponse(
  raw: RawGeminiRootCauseOutput,
  input: ClusterEvidenceInput,
  modelUsed: string,
  analyzedAt: string,
  cached = false
): ClusterRootCauseAnalysisResult {
  const defaultDistrict = input.affectedDistricts[0]?.name ?? 'Multiple / Unspecified';
  const defaultLocation = input.affectedLocations[0]?.name ?? 'Multiple / Unspecified';
  const evidenceHash = computeClusterEvidenceHash(input);

  const rawHypotheses = Array.isArray(raw.hypotheses) ? raw.hypotheses : [];
  const hypotheses: RootCauseHypothesis[] = [];

  for (let i = 0; i < rawHypotheses.length && hypotheses.length < 5; i++) {
    const item = rawHypotheses[i];
    if (!item || typeof item !== 'object') continue;

    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';
    if (!title || !explanation) continue;

    const rawStrength =
      typeof item.evidenceStrength === 'string' &&
      VALID_EVIDENCE_STRENGTHS.has(item.evidenceStrength.trim() as EvidenceStrengthLevel)
        ? (item.evidenceStrength.trim() as EvidenceStrengthLevel)
        : 'Weak Evidence';

    const rawIds = cleanStringArray(item.supportingComplaintIds, 60);
    const rawContradictoryIds = cleanStringArray(item.contradictoryComplaintIds, 60);
    const rawInsufficientIds = cleanStringArray(item.insufficientComplaintIds, 60);
    const rawEvidenceNotes = cleanStringArray(item.evidenceNotes, 25);
    const isInsufficientItem =
      rawStrength === 'Insufficient Evidence' ||
      explanation.toLowerCase().includes('insufficient evidence');

    const {
      recordEvidence,
      evidenceCoverage,
      verifiedSupportingIds,
      unverifiedReferencesFiltered,
    } = classifyHypothesisRecordEvidence({
      rawMappings: item.evidenceMappings,
      rawSupportingIds: rawIds,
      rawContradictoryIds,
      rawInsufficientIds,
      rawEvidenceNotes,
      input,
      isInsufficientHypothesis: isInsufficientItem,
    });

    // Apply qualitative evidence strength & confidence calibration guardrails
    let effectiveStrength: EvidenceStrengthLevel = rawStrength;
    const calibrationNotes: string[] = [];

    if (isInsufficientItem || evidenceCoverage.supportingRecords === 0) {
      if (effectiveStrength === 'Strong Evidence') {
        effectiveStrength = 'Moderate Evidence';
        calibrationNotes.push(
          'Evidence strength adjusted from Strong Evidence because zero cluster records verified direct causal support.'
        );
      }
      if (evidenceCoverage.supportingRecords === 0 && isInsufficientItem) {
        effectiveStrength = 'Insufficient Evidence';
      }
    } else if (
      evidenceCoverage.supportingRecords < 2 &&
      effectiveStrength === 'Strong Evidence'
    ) {
      effectiveStrength = 'Moderate Evidence';
      calibrationNotes.push(
        'Evidence strength calibrated from Strong to Moderate because fewer than 2 distinct records directly support this hypothesis.'
      );
    }

    if (
      evidenceCoverage.contradictoryRecords > 0 &&
      evidenceCoverage.contradictoryRecords >= evidenceCoverage.supportingRecords &&
      effectiveStrength === 'Strong Evidence'
    ) {
      effectiveStrength = 'Moderate Evidence';
      calibrationNotes.push(
        `Evidence strength calibrated downward because contradictory records (${evidenceCoverage.contradictoryRecords}) match or exceed supporting records (${evidenceCoverage.supportingRecords}).`
      );
    }

    let rawConfidence: HypothesisConfidenceLevel =
      typeof item.confidenceIndicator === 'string' &&
      VALID_CONFIDENCE_LEVELS.has(item.confidenceIndicator.trim() as HypothesisConfidenceLevel)
        ? (item.confidenceIndicator.trim() as HypothesisConfidenceLevel)
        : mapConfidenceFromStrength(effectiveStrength);

    if (effectiveStrength === 'Insufficient Evidence') {
      rawConfidence = 'Insufficient Data';
    } else if (
      rawConfidence === 'High Confidence' &&
      (evidenceCoverage.supportingRecords < 2 ||
        evidenceCoverage.contradictoryRecords >= evidenceCoverage.supportingRecords)
    ) {
      rawConfidence = 'Moderate Confidence';
      calibrationNotes.push(
        'Confidence level calibrated to Moderate Confidence (qualitative indicator only, not a statistical probability).'
      );
    }

    const supportingEvidence = cleanStringArray(item.supportingEvidence, 6);
    const contradictoryOrMissing = cleanStringArray(item.contradictoryOrMissingEvidence, 6);
    if (unverifiedReferencesFiltered.length > 0) {
      contradictoryOrMissing.push(
        `Filtered out ${unverifiedReferencesFiltered.length} unverified complaint ID reference(s) not present in this cluster.`
      );
    }

    const uncertaintyAndLimitations = cleanStringArray(item.uncertaintyAndLimitations, 6);
    for (const note of calibrationNotes) {
      if (!uncertaintyAndLimitations.includes(note)) {
        uncertaintyAndLimitations.push(note);
      }
    }
    if (evidenceCoverage.unexaminedClusterRecords > 0) {
      uncertaintyAndLimitations.push(
        `${evidenceCoverage.unexaminedClusterRecords} additional record(s) in this cluster exceeded the ${evidenceCoverage.recordsAnalyzed}-record synthesis window.`
      );
    }
    if (uncertaintyAndLimitations.length === 0) {
      uncertaintyAndLimitations.push(
        'Confidence is a qualitative evidence assessment derived from grievance texts only—not a calibrated statistical probability. Field inspection logs are absent from the CSV.'
      );
    }

    const verificationReqs = cleanStringArray(item.additionalVerificationRequirements, 6);
    if (verificationReqs.length === 0) {
      verificationReqs.push(
        'Field verification by designated department engineer/analyst required before remediation.'
      );
    }

    hypotheses.push({
      hypothesisId: `HYP-${input.clusterId}-${hypotheses.length + 1}`,
      clusterId: input.clusterId,
      rank: hypotheses.length + 1,
      isAlternative: hypotheses.length > 0 || item.isAlternative === true,
      title,
      explanation:
        isInsufficientItem && !explanation.includes(INSUFFICIENT_EVIDENCE_MESSAGE)
          ? `${INSUFFICIENT_EVIDENCE_MESSAGE} ${explanation}`
          : explanation,
      supportingComplaintIds: verifiedSupportingIds,
      supportingEvidence:
        supportingEvidence.length > 0
          ? supportingEvidence
          : ['Grouped based on deterministic cluster similarity and temporal metadata.'],
      contradictoryOrMissingEvidence:
        contradictoryOrMissing.length > 0
          ? contradictoryOrMissing
          : [
              'Dataset does not include field inspection logs, work orders, or asset maintenance records.',
            ],
      uncertaintyAndLimitations,
      unverifiedReferencesFiltered,
      recordEvidence,
      evidenceCoverage,
      relevantDepartment:
        typeof item.relevantDepartment === 'string' && item.relevantDepartment.trim()
          ? item.relevantDepartment.trim()
          : input.department,
      affectedLocation:
        typeof item.affectedLocation === 'string' && item.affectedLocation.trim()
          ? item.affectedLocation.trim()
          : defaultLocation,
      affectedDistrict:
        typeof item.affectedDistrict === 'string' && item.affectedDistrict.trim()
          ? item.affectedDistrict.trim()
          : defaultDistrict,
      evidenceStrength: effectiveStrength,
      confidenceIndicator: rawConfidence,
      confidenceRationale:
        typeof item.confidenceRationale === 'string' && item.confidenceRationale.trim()
          ? item.confidenceRationale.trim()
          : `Qualitative rating based on ${evidenceCoverage.supportingRecords} supporting, ${evidenceCoverage.contradictoryRecords} contradictory, ${evidenceCoverage.neutralRecords} neutral, and ${evidenceCoverage.insufficientEvidenceRecords} insufficient record(s) out of ${evidenceCoverage.recordsAnalyzed} analyzed.`,
      additionalVerificationRequirements: verificationReqs,
      distinctionFromObservedFacts:
        typeof item.distinctionFromObservedFacts === 'string' &&
        item.distinctionFromObservedFacts.trim()
          ? item.distinctionFromObservedFacts.trim()
          : 'AI-generated analytical hypothesis inferred from complaint patterns; not an established field fact until verified by an officer.',
    });
  }

  const flaggedInsufficient =
    raw.insufficientEvidence === true ||
    hypotheses.length === 0 ||
    hypotheses.every((h) => h.evidenceStrength === 'Insufficient Evidence');

  if (hypotheses.length === 0) {
    const { recordEvidence, evidenceCoverage } = classifyHypothesisRecordEvidence({
      rawMappings: [],
      rawSupportingIds: [],
      input,
      isInsufficientHypothesis: true,
    });

    hypotheses.push({
      hypothesisId: `HYP-${input.clusterId}-1`,
      clusterId: input.clusterId,
      rank: 1,
      isAlternative: false,
      title: INSUFFICIENT_EVIDENCE_MESSAGE,
      explanation:
        typeof raw.insufficientEvidenceReason === 'string' && raw.insufficientEvidenceReason.trim()
          ? `${INSUFFICIENT_EVIDENCE_MESSAGE} ${raw.insufficientEvidenceReason.trim()}`
          : `${INSUFFICIENT_EVIDENCE_MESSAGE} Available grievance text and metadata do not isolate a specific operational cause without on-site inspection.`,
      supportingComplaintIds: [],
      supportingEvidence: [
        `${input.complaintCount} complaints grouped under ${input.primaryCategory} (${input.department}).`,
      ],
      contradictoryOrMissingEvidence: [
        'Missing field inspection reports, technical fault logs, and resolution notes in the uploaded CSV.',
      ],
      uncertaintyAndLimitations: [
        `All ${evidenceCoverage.recordsAnalyzed} analyzed complaint record(s) lack diagnostic details needed for root-cause attribution.`,
        'No speculative root cause was generated.',
      ],
      unverifiedReferencesFiltered: [],
      recordEvidence,
      evidenceCoverage,
      relevantDepartment: input.department,
      affectedLocation: defaultLocation,
      affectedDistrict: defaultDistrict,
      evidenceStrength: 'Insufficient Evidence',
      confidenceIndicator: 'Insufficient Data',
      confidenceRationale: 'Evidence in the selected cluster is insufficient for causal attribution.',
      additionalVerificationRequirements: [
        'Conduct preliminary field inspection and retrieve department closure remarks for listed complaint IDs.',
      ],
      distinctionFromObservedFacts:
        'Explicit uncertainty notice: neither the dataset nor AI synthesis can confirm a root cause without further records.',
    });
  }

  // Ensure rank 1 is marked primary (isAlternative = false) unless insufficient
  if (hypotheses.length > 0) {
    hypotheses[0].isAlternative = false;
  }

  const rawRecs = Array.isArray(raw.recommendations) ? raw.recommendations : [];
  const recommendations: PreventiveRecommendation[] = [];

  for (let i = 0; i < rawRecs.length && recommendations.length < 8; i++) {
    const rec = rawRecs[i];
    if (!rec || typeof rec !== 'object') continue;
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    const description = typeof rec.description === 'string' ? rec.description.trim() : '';
    if (!title || !description) continue;

    let linkedHypothesis = hypotheses[0];
    if (
      typeof rec.relatedHypothesisIndex === 'number' &&
      Number.isInteger(rec.relatedHypothesisIndex) &&
      rec.relatedHypothesisIndex >= 0 &&
      rec.relatedHypothesisIndex < hypotheses.length
    ) {
      linkedHypothesis = hypotheses[rec.relatedHypothesisIndex];
    } else if (typeof rec.relatedHypothesisTitle === 'string' && rec.relatedHypothesisTitle.trim()) {
      const needle = rec.relatedHypothesisTitle.trim().toLowerCase();
      const matched = hypotheses.find(
        (h) =>
          h.title.toLowerCase() === needle ||
          h.title.toLowerCase().includes(needle) ||
          needle.includes(h.title.toLowerCase())
      );
      if (matched) linkedHypothesis = matched;
    }

    const priority =
      typeof rec.priority === 'string' && VALID_PRIORITIES.has(rec.priority.trim() as SeverityLevel)
        ? (rec.priority.trim() as SeverityLevel)
        : 'Medium';

    recommendations.push({
      recommendationId: `REC-${input.clusterId}-${recommendations.length + 1}`,
      clusterId: input.clusterId,
      relatedHypothesisId: linkedHypothesis.hypothesisId,
      relatedHypothesisTitle: linkedHypothesis.title,
      title,
      description,
      suggestedDepartment:
        typeof rec.suggestedDepartment === 'string' && rec.suggestedDepartment.trim()
          ? rec.suggestedDepartment.trim()
          : linkedHypothesis.relevantDepartment,
      priority,
      expectedOutcome:
        typeof rec.expectedOutcome === 'string' && rec.expectedOutcome.trim()
          ? rec.expectedOutcome.trim()
          : 'Intended to address recurring service friction once verified and implemented; impact requires post-action monitoring.',
      requiredVerification:
        typeof rec.requiredVerification === 'string' && rec.requiredVerification.trim()
          ? rec.requiredVerification.trim()
          : 'Officer site inspection and department feasibility sign-off required prior to execution.',
      suggestedNextAction:
        typeof rec.suggestedNextAction === 'string' && rec.suggestedNextAction.trim()
          ? rec.suggestedNextAction.trim()
          : 'Assign cluster ticket IDs to concerned field unit for diagnostic verification.',
    });
  }

  return {
    analysisId: `RCA-${input.clusterId}-${evidenceHash.slice(0, 6)}`,
    datasetId: input.datasetId,
    clusterId: input.clusterId,
    clusterName: input.clusterName,
    category: input.primaryCategory,
    department: input.department,
    evidenceHash,
    analyzedAt,
    modelUsed,
    cached,
    insufficientEvidence: flaggedInsufficient,
    insufficientEvidenceMessage: flaggedInsufficient ? INSUFFICIENT_EVIDENCE_MESSAGE : null,
    observedFactsSummary: buildObservedFactsSummary(input),
    patternDetectionSummary: buildPatternDetectionSummary(input),
    aiSynthesisDisclaimer:
      'Gemini-generated hypotheses and preventive recommendations are analytical aids derived strictly from cluster evidence and require human officer verification before administrative action.',
    hypotheses,
    recommendations,
  };
}

/**
 * Ensures analyses loaded from prior sessionStorage state carry full Phase 4.2
 * recordEvidence and evidenceCoverage without mutating original records.
 */
export function rehydrateAnalysisWithEvidence(
  analysis: ClusterRootCauseAnalysisResult,
  evidence: ClusterEvidenceInput | null
): ClusterRootCauseAnalysisResult {
  if (!evidence) return analysis;
  let changed = false;

  const hydratedHypotheses = analysis.hypotheses.map((hyp) => {
    const hasCoverage =
      hyp.evidenceCoverage &&
      typeof hyp.evidenceCoverage.recordsAnalyzed === 'number' &&
      Array.isArray(hyp.recordEvidence) &&
      hyp.recordEvidence.length > 0;

    if (hasCoverage && Array.isArray(hyp.uncertaintyAndLimitations)) {
      return hyp;
    }

    changed = true;
    const isInsufficient = hyp.evidenceStrength === 'Insufficient Evidence';
    const {
      recordEvidence,
      evidenceCoverage,
      verifiedSupportingIds,
      unverifiedReferencesFiltered,
    } = classifyHypothesisRecordEvidence({
      rawMappings: Array.isArray(hyp.recordEvidence)
        ? hyp.recordEvidence.map((r) => ({
            complaintId: r.complaintId,
            classification: r.classification,
            rationale: r.rationale,
          }))
        : [],
      rawSupportingIds: hyp.supportingComplaintIds ?? [],
      input: evidence,
      isInsufficientHypothesis: isInsufficient,
    });

    return {
      ...hyp,
      supportingComplaintIds: verifiedSupportingIds,
      recordEvidence,
      evidenceCoverage,
      uncertaintyAndLimitations:
        Array.isArray(hyp.uncertaintyAndLimitations) && hyp.uncertaintyAndLimitations.length > 0
          ? hyp.uncertaintyAndLimitations
          : [
              'Confidence is a qualitative evidence indicator derived from cluster records—not a statistically validated probability.',
            ],
      unverifiedReferencesFiltered:
        Array.isArray(hyp.unverifiedReferencesFiltered)
          ? hyp.unverifiedReferencesFiltered
          : unverifiedReferencesFiltered,
    };
  });

  if (!changed) return analysis;
  return {
    ...analysis,
    hypotheses: hydratedHypotheses,
  };
}

/**
 * Calculates the 6 Phase 4 dashboard KPIs strictly from real analyzed results and review states.
 */
export function computeRootCauseKpis(
  analyses: ClusterRootCauseAnalysisResult[],
  reviewStore: DatasetRootCauseReviewStore
): RootCauseDashboardKpis {
  let rootCauseHypothesesGenerated = 0;
  let highEvidenceFindings = 0;
  let findingsAwaitingVerification = 0;
  let preventiveRecommendations = 0;
  let pendingOfficerReviews = 0;

  for (const analysis of analyses) {
    for (const hyp of analysis.hypotheses) {
      rootCauseHypothesesGenerated++;
      if (hyp.evidenceStrength === 'Strong Evidence') {
        highEvidenceFindings++;
      }
      const reviewStatus = reviewStore.hypotheses[hyp.hypothesisId]?.status ?? 'pending';
      if (reviewStatus === 'pending' || reviewStatus === 'investigate') {
        findingsAwaitingVerification++;
      }
    }

    for (const rec of analysis.recommendations) {
      preventiveRecommendations++;
      const recStatus = reviewStore.recommendations[rec.recommendationId]?.status ?? 'pending';
      if (recStatus === 'pending') {
        pendingOfficerReviews++;
      }
    }
  }

  return {
    totalClustersAnalysed: analyses.length,
    rootCauseHypothesesGenerated,
    highEvidenceFindings,
    findingsAwaitingVerification,
    preventiveRecommendations,
    pendingOfficerReviews,
  };
}

export interface RootCauseExplorerItem {
  analysis: ClusterRootCauseAnalysisResult;
  hypothesis: RootCauseHypothesis;
  alternativeHypotheses: RootCauseHypothesis[];
  linkedRecommendations: PreventiveRecommendation[];
  reviewState: HypothesisReviewState;
}

export function filterRootCauseItems(
  analyses: ClusterRootCauseAnalysisResult[],
  reviewStore: DatasetRootCauseReviewStore,
  filter: RootCauseExplorerFilter,
  globalSearchQuery: string
): RootCauseExplorerItem[] {
  const combinedQuery = `${globalSearchQuery} ${filter.searchQuery}`.trim().toLowerCase();
  const items: RootCauseExplorerItem[] = [];

  for (const analysis of analyses) {
    for (const hyp of analysis.hypotheses) {
      const reviewState: HypothesisReviewState = reviewStore.hypotheses[hyp.hypothesisId] ?? {
        hypothesisId: hyp.hypothesisId,
        status: 'pending',
        analystNotes: '',
        updatedAt: '',
      };

      const linkedRecs = analysis.recommendations.filter(
        (r) => r.relatedHypothesisId === hyp.hypothesisId
      );

      if (
        filter.district !== 'All' &&
        hyp.affectedDistrict.toLowerCase() !== filter.district.toLowerCase()
      ) {
        continue;
      }

      if (
        filter.department !== 'All' &&
        hyp.relevantDepartment.toLowerCase() !== filter.department.toLowerCase() &&
        analysis.department.toLowerCase() !== filter.department.toLowerCase()
      ) {
        continue;
      }

      if (
        filter.category !== 'All' &&
        analysis.category.toLowerCase() !== filter.category.toLowerCase()
      ) {
        continue;
      }

      if (
        filter.evidenceStrength !== 'All' &&
        hyp.evidenceStrength !== filter.evidenceStrength
      ) {
        continue;
      }

      if (combinedQuery) {
        const haystack = [
          hyp.hypothesisId,
          hyp.title,
          hyp.explanation,
          hyp.affectedDistrict,
          hyp.affectedLocation,
          hyp.relevantDepartment,
          analysis.clusterId,
          analysis.clusterName,
          analysis.category,
          ...hyp.supportingComplaintIds,
          ...linkedRecs.map((r) => `${r.title} ${r.description}`),
        ]
          .join(' ')
          .toLowerCase();

        const terms = combinedQuery.split(/\s+/).filter(Boolean);
        if (!terms.every((t) => haystack.includes(t))) {
          continue;
        }
      }

      items.push({
        analysis,
        hypothesis: hyp,
        alternativeHypotheses: analysis.hypotheses.filter(
          (other) => other.hypothesisId !== hyp.hypothesisId
        ),
        linkedRecommendations: linkedRecs,
        reviewState,
      });
    }
  }

  return items;
}

export function applyHypothesisVerification(
  store: DatasetRootCauseReviewStore,
  params: {
    hypothesisId: string;
    status: HypothesisVerificationStatus;
    analystNotes?: string;
    actionLabel: string;
    timestamp?: string;
  }
): DatasetRootCauseReviewStore {
  const timestamp = params.timestamp ?? new Date().toISOString();
  const prev = store.hypotheses[params.hypothesisId];
  const nextNotes =
    params.analystNotes !== undefined ? params.analystNotes : (prev?.analystNotes ?? '');

  const nextHypState: HypothesisReviewState = {
    hypothesisId: params.hypothesisId,
    status: params.status,
    analystNotes: nextNotes,
    updatedAt: timestamp,
  };

  const entry: AnalystAuditEntry = {
    entryId: `AUD-${Date.now()}-${store.auditTrail.length + 1}`,
    timestamp,
    targetType: 'hypothesis',
    targetId: params.hypothesisId,
    actionLabel: params.actionLabel,
    statusAfter: params.status,
    note: nextNotes.trim() || 'No analyst note added.',
  };

  return {
    ...store,
    hypotheses: {
      ...store.hypotheses,
      [params.hypothesisId]: nextHypState,
    },
    auditTrail: [entry, ...store.auditTrail],
  };
}

export function applyRecommendationReview(
  store: DatasetRootCauseReviewStore,
  params: {
    recommendationId: string;
    status: RecommendationReviewStatus;
    modifiedTitle?: string;
    modifiedDescription?: string;
    modifiedNextAction?: string;
    analystNotes?: string;
    actionLabel: string;
    timestamp?: string;
  }
): DatasetRootCauseReviewStore {
  const timestamp = params.timestamp ?? new Date().toISOString();
  const prev = store.recommendations[params.recommendationId];
  const nextNotes =
    params.analystNotes !== undefined ? params.analystNotes : (prev?.analystNotes ?? '');

  const nextRecState: RecommendationReviewState = {
    recommendationId: params.recommendationId,
    status: params.status,
    modifiedTitle: params.modifiedTitle ?? prev?.modifiedTitle,
    modifiedDescription: params.modifiedDescription ?? prev?.modifiedDescription,
    modifiedNextAction: params.modifiedNextAction ?? prev?.modifiedNextAction,
    analystNotes: nextNotes,
    updatedAt: timestamp,
  };

  const entry: AnalystAuditEntry = {
    entryId: `AUD-${Date.now()}-${store.auditTrail.length + 1}`,
    timestamp,
    targetType: 'recommendation',
    targetId: params.recommendationId,
    actionLabel: params.actionLabel,
    statusAfter: params.status,
    note: nextNotes.trim() || 'No analyst note added.',
    modifiedText:
      params.status === 'modified' && (params.modifiedTitle || params.modifiedDescription)
        ? `${params.modifiedTitle ?? ''}${params.modifiedDescription ? ` — ${params.modifiedDescription}` : ''}`.trim()
        : undefined,
  };

  return {
    ...store,
    recommendations: {
      ...store.recommendations,
      [params.recommendationId]: nextRecState,
    },
    auditTrail: [entry, ...store.auditTrail],
  };
}
