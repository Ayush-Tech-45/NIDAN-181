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
  const validId2 = evidence.complaints[1]?.complaint_id ?? validId;

  const analysis = sanitizeRootCauseAnalysisResponse(
    {
      insufficientEvidence: false,
      hypotheses: [
        {
          title: 'Primary systemic bottleneck hypothesis',
          explanation: 'Supported by repeated complaints and reopened flags.',
          supportingComplaintIds: [validId, validId2],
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

test('Phase 4.2 classifies all cluster records without duplicate counting and preserves source metadata', () => {
  const cluster = patterns.clusters[0];
  const evidence = buildClusterEvidenceInput(cluster, dataset, 'recurring_issue');
  const id0 = evidence.complaints[0].complaint_id;
  const id1 = evidence.complaints[1]?.complaint_id ?? id0;
  const id2 = evidence.complaints[2]?.complaint_id ?? id0;

  const result = sanitizeRootCauseAnalysisResponse(
    {
      insufficientEvidence: false,
      hypotheses: [
        {
          title: 'Evening feeder overload causes recurring transformer trips',
          isAlternative: false,
          explanation: 'Peak agricultural load trips feeder switches between 19:00 and 22:00.',
          supportingComplaintIds: [id0, id1, 'FAKE-NONEXISTENT-1'],
          // Intentionally submit a duplicate entry for id1 and a fabricated ID to test deduplication & filtering
          evidenceMappings: [
            {
              complaintId: id0,
              classification: 'Supporting Evidence',
              rationale: 'Explicitly reports evening feeder tripping and pump outage.',
            },
            {
              complaintId: id1,
              classification: 'Supporting Evidence',
              rationale: 'Matches peak hour tripping pattern.',
            },
            {
              complaintId: id1,
              classification: 'Neutral Evidence',
              rationale: 'Duplicate entry that must not double-count id1.',
            },
            {
              complaintId: id2,
              classification: 'Contradictory Evidence',
              rationale: 'Tests contradictory evidence tracking for hypothesis balance.',
            },
            {
              complaintId: 'FAKE-NONEXISTENT-2',
              classification: 'Supporting Evidence',
              rationale: 'Hallucinated ID that must be filtered out.',
            },
          ],
          relevantDepartment: evidence.department,
          affectedDistrict: evidence.affectedDistricts[0]?.name ?? 'Bhopal',
          affectedLocation: evidence.affectedLocations[0]?.name ?? 'Ward 1',
          evidenceStrength: 'Strong Evidence',
          confidenceIndicator: 'High Confidence',
          confidenceRationale: 'Supported by multiple dated records with reopened flags.',
          uncertaintyAndLimitations: ['Substation feeder telemetry is not included in CSV.'],
        },
      ],
      recommendations: [],
    },
    evidence,
    'gemini-4-hydrogen',
    '2026-12-01T02:10:00.000Z'
  );

  const hyp = result.hypotheses[0];
  const cov = hyp.evidenceCoverage;
  const evidenceIds = new Set(evidence.complaints.map((c) => c.complaint_id));

  // Every cited complaint ID must exist in the selected cluster
  for (const cited of hyp.supportingComplaintIds) {
    assert.ok(evidenceIds.has(cited), `Cited ID ${cited} must exist in cluster`);
  }
  assert.ok(!hyp.supportingComplaintIds.includes('FAKE-NONEXISTENT-1'));
  assert.ok(!hyp.supportingComplaintIds.includes('FAKE-NONEXISTENT-2'));
  assert.deepEqual(
    [...hyp.unverifiedReferencesFiltered].sort(),
    ['FAKE-NONEXISTENT-1', 'FAKE-NONEXISTENT-2']
  );

  // Zero duplicate counting across classifications and exact sum match
  assert.equal(cov.totalClusterRecords, evidence.complaintCount);
  assert.equal(cov.recordsAnalyzed, evidence.complaints.length);
  assert.equal(
    cov.supportingRecords +
      cov.contradictoryRecords +
      cov.neutralRecords +
      cov.insufficientEvidenceRecords,
    cov.recordsAnalyzed
  );
  assert.equal(hyp.recordEvidence.length, cov.recordsAnalyzed);
  assert.equal(cov.supportingRecords, 2);
  assert.equal(cov.contradictoryRecords, 1);

  // Verify original metadata fields preserved on mapped evidence cards
  const mappedFirst = hyp.recordEvidence.find((r) => r.complaintId === id0);
  assert.ok(mappedFirst);
  assert.equal(mappedFirst.department, evidence.complaints[0].department);
  assert.equal(mappedFirst.category, evidence.complaints[0].category);
  assert.equal(mappedFirst.complaintDate, evidence.complaints[0].submission_date);
  assert.equal(mappedFirst.location, evidence.complaints[0].location);
  assert.equal(mappedFirst.complaintText, evidence.complaints[0].complaint_text);
});

test('Phase 4.2 calibrates overconfident hypotheses downward and enforces sparse/insufficient safeguards', () => {
  const cluster = patterns.clusters[0];
  const baseEvidence = buildClusterEvidenceInput(cluster, dataset, 'pending');
  // Create a copy with a sparse record (<16 chars text) to test Insufficient Evidence safeguard
  const modifiedEvidence = {
    ...baseEvidence,
    complaints: baseEvidence.complaints.map((c, idx) =>
      idx === 0
        ? { ...c, complaint_text: 'Issue', submission_date: '', location: 'Unspecified' }
        : c
    ),
  };

  // Even if Gemini claims High Confidence / Strong Evidence citing only the sparse record, downgrade must occur
  const result = sanitizeRootCauseAnalysisResponse(
    {
      insufficientEvidence: false,
      hypotheses: [
        {
          title: 'Speculative mechanical failure',
          isAlternative: false,
          explanation: 'Claimed based on a single brief complaint.',
          supportingComplaintIds: [modifiedEvidence.complaints[0].complaint_id],
          evidenceStrength: 'Strong Evidence',
          confidenceIndicator: 'High Confidence',
        },
      ],
      recommendations: [],
    },
    modifiedEvidence,
    'gemini-4-hydrogen',
    '2026-12-01T02:10:00.000Z'
  );

  const hyp = result.hypotheses[0];
  assert.equal(hyp.evidenceCoverage.supportingRecords, 0);
  assert.ok(hyp.evidenceCoverage.insufficientEvidenceRecords >= 1);
  assert.notEqual(hyp.evidenceStrength, 'Strong Evidence');
  assert.notEqual(hyp.confidenceIndicator, 'High Confidence');
  assert.ok(hyp.uncertaintyAndLimitations.length > 0);
});

test('Phase 4.2 classifies flat Gemini evidence schema arrays (supporting, contradictory, insufficient, notes) cleanly without double counting', () => {
  const cluster = patterns.clusters[0];
  const evidence = buildClusterEvidenceInput(cluster, dataset, 'recurring_issue');
  const id0 = evidence.complaints[0].complaint_id;
  const id1 = evidence.complaints[1]?.complaint_id ?? id0;
  const id2 = evidence.complaints[2]?.complaint_id ?? id0;

  const result = sanitizeRootCauseAnalysisResponse(
    {
      insufficientEvidence: false,
      hypotheses: [
        {
          title: 'Repeated peak-hour feeder tripping in cluster zone',
          isAlternative: false,
          explanation: 'Peak demand triggers recurrent transformer shutdowns across dates.',
          supportingComplaintIds: [id0, id1, 'HALLUCINATED-FLAT-1'],
          contradictoryComplaintIds: [id1, 'HALLUCINATED-FLAT-2'],
          insufficientComplaintIds: [id2],
          evidenceNotes: [
            `${id0}: Directly describes recurring evening power cuts.`,
            `${id1}: Conflicting meter reading timestamp needs verification.`,
            `${id2}: Missing transformer node reference in text.`,
            `HALLUCINATED-FLAT-1: Must be ignored.`,
          ],
          relevantDepartment: evidence.department,
          affectedDistrict: evidence.affectedDistricts[0]?.name ?? 'Bhopal',
          affectedLocation: evidence.affectedLocations[0]?.name ?? 'Ward 1',
          evidenceStrength: 'Moderate Evidence',
          confidenceIndicator: 'Moderate Confidence',
          confidenceRationale: 'Mix of supporting and contradictory records across dates.',
          uncertaintyAndLimitations: ['Requires substation log verification.'],
        },
      ],
      recommendations: [],
    },
    evidence,
    'gemini-4-hydrogen',
    '2026-12-01T02:15:00.000Z'
  );

  const hyp = result.hypotheses[0];
  const cov = hyp.evidenceCoverage;

  assert.equal(cov.supportingRecords + cov.contradictoryRecords + cov.neutralRecords + cov.insufficientEvidenceRecords, cov.recordsAnalyzed);
  // id1 appeared in both supporting and contradictory -> Contradictory wins once, zero double counting
  const rec0 = hyp.recordEvidence.find((r) => r.complaintId === id0);
  const rec1 = hyp.recordEvidence.find((r) => r.complaintId === id1);
  const rec2 = hyp.recordEvidence.find((r) => r.complaintId === id2);
  assert.equal(rec0?.classification, 'Supporting Evidence');
  assert.equal(rec0?.rationale, 'Directly describes recurring evening power cuts.');
  assert.equal(rec1?.classification, 'Contradictory Evidence');
  assert.equal(rec1?.rationale, 'Conflicting meter reading timestamp needs verification.');
  assert.equal(rec2?.classification, 'Insufficient Evidence');
  assert.equal(rec2?.rationale, 'Missing transformer node reference in text.');
  assert.deepEqual([...hyp.unverifiedReferencesFiltered].sort(), ['HALLUCINATED-FLAT-1', 'HALLUCINATED-FLAT-2']);
});

