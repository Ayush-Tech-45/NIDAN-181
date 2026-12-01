import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSyntheticSampleCsv } from '../../server/data/syntheticCsvGenerator';
import { processCsvText } from './csvProcessor';
import { analyzeDatasetPatterns } from './patternEngine';
import {
  applyHypothesisVerification,
  applyRecommendationReview,
  buildClusterEvidenceInput,
  computeClusterEvidenceHash,
  computeRootCauseKpis,
  createEmptyReviewStore,
  filterRootCauseItems,
  INSUFFICIENT_EVIDENCE_MESSAGE,
  sanitizeRootCauseAnalysisResponse,
} from './rootCauseHelpers';

const sampleCsv = generateSyntheticSampleCsv();
const dataset = processCsvText({
  rawCsv: sampleCsv,
  fileName: 'nidan181_synthetic_demo_grievances.csv',
  fileSizeBytes: Buffer.byteLength(sampleCsv, 'utf8'),
});
const patterns = analyzeDatasetPatterns(dataset);

test('buildClusterEvidenceInput extracts traceable cluster evidence and Phase 3 verification decision', () => {
  assert.ok(patterns.clusters.length > 0, 'Expected deterministic clusters from synthetic CSV');
  const firstCluster = patterns.clusters[0];
  const evidence = buildClusterEvidenceInput(firstCluster, dataset, 'recurring_issue');

  assert.equal(evidence.clusterId, firstCluster.clusterId);
  assert.equal(evidence.primaryCategory, firstCluster.primaryCategory);
  assert.equal(evidence.department, firstCluster.department);
  assert.equal(evidence.phase3VerificationDecision, 'recurring_issue');
  assert.equal(evidence.complaints.length, Math.min(60, firstCluster.complaints.length));
  assert.equal(
    computeClusterEvidenceHash(evidence),
    computeClusterEvidenceHash(buildClusterEvidenceInput(firstCluster, dataset, 'recurring_issue'))
  );
});

test('sanitizeRootCauseAnalysisResponse strips hallucinated complaint IDs and preserves verified ones', () => {
  const cluster = patterns.clusters[0];
  const evidence = buildClusterEvidenceInput(cluster, dataset, 'recurring_issue');
  const validId1 = evidence.complaints[0].complaint_id;
  const validId2 = evidence.complaints[1]?.complaint_id ?? validId1;

  const result = sanitizeRootCauseAnalysisResponse(
    {
      insufficientEvidence: false,
      hypotheses: [
        {
          title: 'Repeated feeder tripping during peak evening load',
          isAlternative: false,
          explanation: 'Multiple complaints cite voltage fluctuation and outage in the same ward.',
          supportingComplaintIds: [validId1, 'FAKE-999999', validId2],
          supportingEvidence: ['Repeated reports across multiple dates.'],
          contradictoryOrMissingEvidence: ['No substation maintenance log in CSV.'],
          relevantDepartment: evidence.department,
          affectedLocation: evidence.affectedLocations[0]?.name ?? 'Ward 12',
          affectedDistrict: evidence.affectedDistricts[0]?.name ?? 'Bhopal',
          evidenceStrength: 'Strong Evidence',
          confidenceIndicator: 'High Confidence',
          additionalVerificationRequirements: ['Inspect transformer load log.'],
        },
        {
          title: 'Localized service cable damage',
          isAlternative: true,
          explanation: 'Alternative localized cable fault possibility.',
          supportingComplaintIds: [validId2],
          evidenceStrength: 'Moderate Evidence',
        },
      ],
      recommendations: [
        {
          title: 'Schedule feeder load balancing inspection',
          description: 'Conduct peak-hour load audit on the affected feeder.',
          relatedHypothesisIndex: 0,
          suggestedDepartment: evidence.department,
          priority: 'High',
          expectedOutcome: 'May help prevent recurring evening outages once verified.',
          requiredVerification: 'Substation engineer sign-off.',
          suggestedNextAction: 'Dispatch line inspection team.',
        },
      ],
    },
    evidence,
    'gemini-4-hydrogen',
    '2026-11-30T10:00:00.000Z'
  );

  assert.equal(result.hypotheses.length, 2);
  assert.deepEqual(result.hypotheses[0].supportingComplaintIds, [validId1, validId2]);
  assert.ok(
    result.hypotheses[0].contradictoryOrMissingEvidence.some((m) =>
      m.includes('unverified complaint ID')
    )
  );
  assert.equal(result.hypotheses[0].isAlternative, false);
  assert.equal(result.hypotheses[1].isAlternative, true);
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.recommendations[0].relatedHypothesisId, result.hypotheses[0].hypothesisId);
});

test('sanitizeRootCauseAnalysisResponse enforces explicit insufficient evidence message when evidence is lacking', () => {
  const cluster = patterns.clusters[0];
  const evidence = buildClusterEvidenceInput(cluster, dataset, 'pending');

  const result = sanitizeRootCauseAnalysisResponse(
    {
      insufficientEvidence: true,
      insufficientEvidenceReason: 'Descriptions are too vague to isolate a technical fault.',
      hypotheses: [],
      recommendations: [],
    },
    evidence,
    'gemini-4-hydrogen',
    '2026-11-30T10:00:00.000Z'
  );

  assert.equal(result.insufficientEvidence, true);
  assert.equal(result.insufficientEvidenceMessage, INSUFFICIENT_EVIDENCE_MESSAGE);
  assert.equal(result.hypotheses.length, 1);
  assert.equal(result.hypotheses[0].evidenceStrength, 'Insufficient Evidence');
  assert.ok(result.hypotheses[0].title.includes(INSUFFICIENT_EVIDENCE_MESSAGE));
});

test('computeRootCauseKpis, filterRootCauseItems, and analyst review workflows update counts and audit trail accurately', () => {
  const cluster = patterns.clusters[0];
  const evidence = buildClusterEvidenceInput(cluster, dataset, 'recurring_issue');
  const validId = evidence.complaints[0].complaint_id;

  const analysis = sanitizeRootCauseAnalysisResponse(
    {
      insufficientEvidence: false,
      hypotheses: [
        {
          title: 'Primary systemic bottleneck hypothesis',
          explanation: 'Supported by repeated complaints and reopened flags.',
          supportingComplaintIds: [validId],
          evidenceStrength: 'Strong Evidence',
          affectedDistrict: evidence.affectedDistricts[0]?.name ?? 'Bhopal',
          relevantDepartment: evidence.department,
        },
        {
          title: 'Alternative seasonal demand surge',
          explanation: 'Competing hypothesis pending field audit.',
          supportingComplaintIds: [validId],
          evidenceStrength: 'Moderate Evidence',
          affectedDistrict: evidence.affectedDistricts[0]?.name ?? 'Bhopal',
          relevantDepartment: evidence.department,
        },
      ],
      recommendations: [
        {
          title: 'Deploy preventive inspection checklist',
          description: 'Audit root infrastructure prior to peak hours.',
          relatedHypothesisIndex: 0,
          priority: 'High',
        },
      ],
    },
    evidence,
    'gemini-4-hydrogen',
    '2026-11-30T10:00:00.000Z'
  );

  let store = createEmptyReviewStore();
  const initialKpis = computeRootCauseKpis([analysis], store);
  assert.equal(initialKpis.totalClustersAnalysed, 1);
  assert.equal(initialKpis.rootCauseHypothesesGenerated, 2);
  assert.equal(initialKpis.highEvidenceFindings, 1);
  assert.equal(initialKpis.findingsAwaitingVerification, 2);
  assert.equal(initialKpis.preventiveRecommendations, 1);
  assert.equal(initialKpis.pendingOfficerReviews, 1);

  // Accept primary hypothesis and modify recommendation
  store = applyHypothesisVerification(store, {
    hypothesisId: analysis.hypotheses[0].hypothesisId,
    status: 'accepted',
    analystNotes: 'Verified with field engineer dispatch register.',
    actionLabel: 'Accept Hypothesis',
    timestamp: '2026-11-30T10:05:00.000Z',
  });

  store = applyRecommendationReview(store, {
    recommendationId: analysis.recommendations[0].recommendationId,
    status: 'modified',
    modifiedTitle: 'Deploy bi-weekly preventive inspection checklist',
    analystNotes: 'Adjusted cadence to bi-weekly.',
    actionLabel: 'Modify Recommendation',
    timestamp: '2026-11-30T10:06:00.000Z',
  });

  const updatedKpis = computeRootCauseKpis([analysis], store);
  assert.equal(updatedKpis.findingsAwaitingVerification, 1);
  assert.equal(updatedKpis.pendingOfficerReviews, 0);
  assert.equal(store.auditTrail.length, 2);
  assert.equal(store.auditTrail[0].statusAfter, 'modified');

  // Filter explorer by evidence strength
  const strongOnly = filterRootCauseItems(
    [analysis],
    store,
    {
      searchQuery: '',
      district: 'All',
      department: 'All',
      category: 'All',
      evidenceStrength: 'Strong Evidence',
    },
    ''
  );
  assert.equal(strongOnly.length, 1);
  assert.equal(strongOnly[0].hypothesis.hypothesisId, analysis.hypotheses[0].hypothesisId);
  assert.equal(strongOnly[0].reviewState.status, 'accepted');
  assert.equal(strongOnly[0].alternativeHypotheses.length, 1);
});
