import assert from 'node:assert/strict';
import test from 'node:test';
import { generateSyntheticSampleCsv } from '../../server/data/syntheticCsvGenerator';
import { processCsvText } from './csvProcessor';
import { analyzeDatasetPatterns } from './patternEngine';

test('analyzeDatasetPatterns processes 110-record synthetic dataset with duplicates, clusters, and Hindi preservation', () => {
  const csv = generateSyntheticSampleCsv();
  const dataset = processCsvText({
    rawCsv: csv,
    fileName: 'synthetic_demo_110.csv',
    fileSizeBytes: Buffer.byteLength(csv, 'utf8'),
  });

  const result = analyzeDatasetPatterns(dataset);

  assert.equal(result.totalRecordsAnalyzed, 110);
  assert.equal(result.validRecordsCount, 109); // row 105 is empty
  assert.equal(result.kpis.duplicateIdGroups, 3, 'Should detect all 3 duplicate complaint ID groups');
  assert.ok(result.kpis.recurringTextCandidateGroups >= 8, 'Repeated template texts across weeks should classify as Recurring Service Issue candidates');
  assert.ok(result.kpis.recurringIssueClusters >= 8, 'Should group complaints into distinct recurring service issue clusters');
  assert.ok(result.kpis.reopenedComplaintCount >= 20, 'Should count reopened complaints from actual rows');
  assert.ok(result.distributions.byCategory.length >= 7);
  assert.ok(result.distributions.byDepartment.length >= 7);
  assert.ok(result.distributions.byDistrict.length === 12);
  assert.ok(result.distributions.timeline.length > 5);
  assert.ok(result.repeatIntervals.averageDaysBetweenRepeats !== null);

  // Repeated water & road complaints across several weeks in 110-row demo CSV must be recurring issues, NOT potential duplicates
  const waterRecurring = result.recurringTextCandidates.find(
    (g) => g.original.category === 'Water Supply'
  );
  assert.ok(waterRecurring, 'Repeated Water Supply complaints should appear as Recurring Service Issue candidate');
  assert.equal(waterRecurring.matchType, 'Recurring Service Issue');
  assert.ok((waterRecurring.temporalSpanDays ?? 0) > 7, 'Water Supply repeats span multiple weeks');

  const roadRecurring = result.recurringTextCandidates.find(
    (g) => g.original.category === 'Road & Drainage'
  );
  assert.ok(roadRecurring, 'Repeated Road & Drainage complaints should appear as Recurring Service Issue candidate');
  assert.equal(roadRecurring.matchType, 'Recurring Service Issue');

  // Ensure no Water Supply or Road & Drainage multi-week repeats were misclassified as Potential Duplicate Submissions under 3-day window
  const falseWaterDup = result.duplicateGroups.some(
    (g) => g.matchType === 'Potential Duplicate Submission' && g.original.category === 'Water Supply'
  );
  const falseRoadDup = result.duplicateGroups.some(
    (g) => g.matchType === 'Potential Duplicate Submission' && g.original.category === 'Road & Drainage'
  );
  assert.equal(falseWaterDup, false);
  assert.equal(falseRoadDup, false);

  // Verify Hindi text preservation inside clusters and original ID integrity
  const hasHindiInCluster = result.clusters.some((c) =>
    c.complaints.some((comp) => /[\u0900-\u097F]/.test(comp.complaint_text))
  );
  assert.equal(hasHindiInCluster, true);
  assert.equal(dataset.rows[0].complaint_id, 'SYN-181-1001');
});

test('false-positive guard prevents merging unrelated departments or district-only matches', () => {
  const csv = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    'FP-1,Indore Ward 14 main pipeline leakage causing low water pressure,Water Supply,Public Health Engineering,Indore,Ward 14,2026-10-01,,Open,false,1',
    'FP-2,Indore Ward 14 drainage culvert blocked near water tank causing road potholes,Road & Drainage,Public Works & Rural Roads,Indore,Ward 14,2026-10-02,,Open,false,1',
    'FP-3,वार्ड 14 में मुख्य पाइपलाइन रिसाव के कारण पेयजल आपूर्ति कम दबाव से हो रही है,Water Supply,Public Health Engineering,Bhopal,Kolar,2026-10-05,,Reopened,true,3',
    'FP-4,वार्ड 14 में पेयजल पाइपलाइन रिसाव से पानी कम दबाव में आ रहा है,Water Supply,Public Health Engineering,Ujjain,Freeganj,2026-10-09,,Open,false,2',
  ].join('\n');

  const dataset = processCsvText({
    rawCsv: csv,
    fileName: 'guard_test.csv',
    fileSizeBytes: csv.length,
  });

  const guarded = analyzeDatasetPatterns(dataset, {
    semanticThresholdPct: 45,
    enforceDepartmentCategoryGuard: true,
  });

  // FP-1 and FP-2 have different departments & categories despite sharing "Indore Ward 14" and "water"
  for (const cluster of guarded.clusters) {
    const ids = cluster.complaints.map((c) => c.complaint_id);
    assert.ok(
      !(ids.includes('FP-1') && ids.includes('FP-2')),
      'Guarded clustering must not merge Water Supply (PHE) and Road & Drainage (PWD)'
    );
  }

  // FP-3 and FP-4 (Hindi water supply variants in different districts) should match semantically
  const hindiMatch = guarded.semanticPairs.some(
    (p) =>
      (p.sourceId === 'FP-3' && p.targetId === 'FP-4') ||
      (p.sourceId === 'FP-4' && p.targetId === 'FP-3')
  );
  assert.equal(hindiMatch, true, 'Hindi morphological variants should match via TF-IDF + char 3-gram');
});

test('emerging pattern detection computes real period-over-period growth and handles insufficient history', () => {
  const emergingCsv = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    'EM-1,Transformer fuse tripped in feeder 2,Power Outage,Energy,Sagar,Block A,2026-10-02,,Open,false,1',
    'EM-2,Transformer fuse tripped in feeder 2 again,Power Outage,Energy,Sagar,Block A,2026-10-20,,Open,false,2',
    'EM-3,Transformer fuse tripped on feeder 2 evening,Power Outage,Energy,Sagar,Block A,2026-10-22,,Reopened,true,3',
    'EM-4,Transformer fuse tripped on feeder 2 night,Power Outage,Energy,Sagar,Block A,2026-10-25,,Escalated,true,4',
    'EM-5,Transformer fuse tripped on feeder 2 peak load,Power Outage,Energy,Sagar,Block A,2026-10-28,,Open,false,2',
  ].join('\n');

  const emergingDs = processCsvText({
    rawCsv: emergingCsv,
    fileName: 'emerging.csv',
    fileSizeBytes: emergingCsv.length,
  });
  const emergingRes = analyzeDatasetPatterns(emergingDs, { semanticThresholdPct: 50 });

  assert.equal(emergingRes.emerging.hasSufficientHistory, true);
  assert.ok(emergingRes.emerging.patterns.length >= 1);
  assert.equal(emergingRes.emerging.patterns[0].previousCount, 1);
  assert.equal(emergingRes.emerging.patterns[0].recentCount, 4);
  assert.equal(emergingRes.emerging.patterns[0].percentageChange, 300);

  // Single-date CSV should honestly report insufficient history
  const singleDayCsv = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    'SD-1,Low water pressure in ward 2,Water Supply,PHE,Indore,Ward 2,2026-10-10,,Open,false,1',
    'SD-2,Low water pressure in ward 3,Water Supply,PHE,Indore,Ward 3,2026-10-10,,Open,false,1',
    'SD-3,Low water pressure in ward 4,Water Supply,PHE,Indore,Ward 4,2026-10-10,,Open,false,1',
    'SD-4,Low water pressure in ward 5,Water Supply,PHE,Indore,Ward 5,2026-10-10,,Open,false,1',
  ].join('\n');

  const singleDs = processCsvText({
    rawCsv: singleDayCsv,
    fileName: 'single_day.csv',
    fileSizeBytes: singleDayCsv.length,
  });
  const singleRes = analyzeDatasetPatterns(singleDs);
  assert.equal(singleRes.emerging.hasSufficientHistory, false);
  assert.ok(singleRes.emerging.insufficientReason);
});

test('patternEngine maintains fast performance on 2,000 grievance records', () => {
  const headers =
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count';
  const rows: string[] = [headers];
  const districts = ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain'];
  const templates = [
    ['Water Supply', 'Public Health Engineering', 'Low water pressure in ward pipeline due to sluice valve leak'],
    ['Power Outage', 'Energy & Power Distribution', 'Agricultural feeder 11kV tripping during evening hours'],
    ['Road & Drainage', 'Public Works & Rural Roads', 'Stormwater culvert blocked causing waterlogging on link road'],
    ['Solid Waste Management', 'Urban Administration', 'Market waste bin overflowing near bus stand'],
  ];

  for (let i = 1; i <= 2000; i += 1) {
    const [cat, dept, text] = templates[i % templates.length];
    const dist = districts[i % districts.length];
    const day = (i % 28) + 1;
    const month = i <= 1000 ? '10' : '11';
    rows.push(
      `PERF-${i},"${text} lot ${(i % 25) + 1}",${cat},${dept},${dist},Sector ${(i % 10) + 1},2026-${month}-${String(day).padStart(2, '0')},,Open,${i % 8 === 0},${(i % 3) + 1}`
    );
  }

  const csv = rows.join('\n');
  const ds = processCsvText({ rawCsv: csv, fileName: 'perf_2000.csv', fileSizeBytes: csv.length });
  const res = analyzeDatasetPatterns(ds);

  assert.equal(res.totalRecordsAnalyzed, 2000);
  assert.ok(res.processingTimeMs < 2000, `Expected <2000ms on 2,000 rows, got ${res.processingTimeMs}ms`);
  assert.ok(res.clusters.length >= 4);
});

test('cluster naming preserves canonical category and blocks unrelated concept labels', () => {
  const csv = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    'DR-1,Drainage blockage and stormwater waterlogging near market bin in Sector 5,Drainage,Municipal Engineering,Indore,Sector 5,2026-10-01,,Open,false,1',
    'DR-2,Severe drainage blockage causing waterlogging near Sector 5 market bin,Drainage,Municipal Engineering,Indore,Sector 5,2026-10-04,,Reopened,true,2',
    'PW-1,Power outage due to feeder tripping on Ring Road feeder line,Power Outage,Energy,Bhopal,Ring Road,2026-10-02,,Open,false,1',
    'PW-2,Repeated feeder tripping causing power outage along Ring Road feeder,Power Outage,Energy,Bhopal,Ring Road,2026-10-06,,Open,false,2',
  ].join('\n');

  const ds = processCsvText({ rawCsv: csv, fileName: 'category_guard.csv', fileSizeBytes: csv.length });
  const res = analyzeDatasetPatterns(ds, { semanticThresholdPct: 45 });

  const drainageCluster = res.clusters.find((c) => c.primaryCategory === 'Drainage');
  assert.ok(drainageCluster, 'Drainage cluster should be detected');
  assert.ok(
    drainageCluster.clusterName.startsWith('Drainage:'),
    `Expected Drainage cluster title to start with "Drainage:", got "${drainageCluster.clusterName}"`
  );
  assert.ok(
    !/solid waste/i.test(drainageCluster.clusterName),
    `Drainage cluster must never be labeled Solid Waste Collection: "${drainageCluster.clusterName}"`
  );

  const powerCluster = res.clusters.find((c) => c.primaryCategory === 'Power Outage');
  assert.ok(powerCluster, 'Power Outage cluster should be detected');
  assert.ok(
    powerCluster.clusterName.startsWith('Power Outage:'),
    `Expected Power Outage cluster title to start with "Power Outage:", got "${powerCluster.clusterName}"`
  );
  assert.ok(
    !/streetlight/i.test(powerCluster.clusterName),
    `Power Outage cluster must never receive Streetlight label: "${powerCluster.clusterName}"`
  );
});

test('bilingual keyword cleaning removes Hindi, Hinglish, and English filler words while keeping locations and service terms', () => {
  const csv = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    'KW-1,Sector 5 me drainage ki samasya hai aur waterlogging aa rahi hai,Drainage,Municipal,Indore,Sector 5,2026-10-01,,Open,false,1',
    'KW-2,Sector 5 ka drainage pipe block hai and waterlogging is increasing,Drainage,Municipal,Indore,Sector 5,2026-10-03,,Open,false,1',
    'KW-3,वार्ड 14 में पेयजल आपूर्ति ठीक से नहीं हो पा रही है,Water Supply,PHE,Bhopal,Ward 14,2026-10-01,,Open,false,1',
    'KW-4,वार्ड 14 में मुख्य पाइपलाइन से पेयजल आपूर्ति नहीं हो पा रही है,Water Supply,PHE,Bhopal,Ward 14,2026-10-04,,Open,false,1',
  ].join('\n');

  const ds = processCsvText({ rawCsv: csv, fileName: 'keywords.csv', fileSizeBytes: csv.length });
  const res = analyzeDatasetPatterns(ds, { semanticThresholdPct: 45 });

  const banned = new Set(['hai', 'hain', 'ka', 'ki', 'ke', 'aa', 'me', 'aur', 'the', 'is', 'are', 'and', 'पा', 'रही', 'हो', 'है', 'हैं', 'में', 'से']);
  for (const cluster of res.clusters) {
    for (const kw of cluster.commonKeywords) {
      assert.equal(banned.has(kw), false, `Filler keyword "${kw}" leaked into cluster ${cluster.clusterId}`);
    }
  }

  const drainageCluster = res.clusters.find((c) => c.primaryCategory === 'Drainage');
  assert.ok(drainageCluster);
  assert.ok(drainageCluster.commonKeywords.includes('sector'), 'Should preserve location term "sector"');
  assert.ok(drainageCluster.commonKeywords.includes('waterlogging'), 'Should preserve service term "waterlogging"');

  const waterCluster = res.clusters.find((c) => c.primaryCategory === 'Water Supply');
  assert.ok(waterCluster);
  assert.ok(waterCluster.commonKeywords.includes('पेयजल'), 'Should preserve Hindi service term "पेयजल"');
});

test('emerging priority scoring enforces minimum sample-size safeguards and explains rationale', () => {
  const rows = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    // Group A: 2 -> 3 (+50%) small sample -> must NOT be Critical (should be Low)
    'SA-1,Streetlight pole dark on Link Road,Street Lighting,Municipal,Sagar,Link Road,2026-10-01,,Open,false,1',
    'SA-2,Streetlight pole dark on Link Road,Street Lighting,Municipal,Sagar,Link Road,2026-10-03,,Open,false,1',
    'SA-3,Streetlight pole dark on Link Road,Street Lighting,Municipal,Sagar,Link Road,2026-10-20,,Open,false,1',
    'SA-4,Streetlight pole dark on Link Road,Street Lighting,Municipal,Sagar,Link Road,2026-10-22,,Open,false,1',
    'SA-5,Streetlight pole dark on Link Road,Street Lighting,Municipal,Sagar,Link Road,2026-10-24,,Open,false,1',
    // Group B: 0 -> 2 new small count -> Insufficient Data
    'SB-1,Clinic pediatric medicine stockout at Block B,Healthcare,Health,Rewa,Block B,2026-10-21,,Open,false,1',
    'SB-2,Clinic pediatric medicine stockout at Block B,Healthcare,Health,Rewa,Block B,2026-10-25,,Open,false,1',
    // Group C: 2 -> 9 (+350%, +7 absolute) with 4 reopened -> Critical
    'SC-1,Main water pipeline leakage causing low water pressure,Water Supply,PHE,Indore,Ward 9,2026-10-02,,Open,false,1',
    'SC-2,Main water pipeline leakage causing low water pressure,Water Supply,PHE,Indore,Ward 9,2026-10-04,,Open,false,1',
  ];
  for (let i = 3; i <= 11; i += 1) {
    const reopened = i <= 6 ? 'Reopened,true' : 'Open,false';
    rows.push(
      `SC-${i},Main water pipeline leakage causing low water pressure,Water Supply,PHE,Indore,Ward 9,2026-10-${18 + (i - 3)},,${reopened},3`
    );
  }

  const csv = rows.join('\n');
  const ds = processCsvText({ rawCsv: csv, fileName: 'priority_safeguard.csv', fileSizeBytes: csv.length });
  const res = analyzeDatasetPatterns(ds);

  const smallIncrease = res.emerging.patterns.find((p) => p.category === 'Street Lighting');
  assert.ok(smallIncrease, 'Small increase pattern should be listed');
  assert.equal(smallIncrease.previousCount, 2);
  assert.equal(smallIncrease.recentCount, 3);
  assert.equal(smallIncrease.priorityLevel, 'Low', '2 -> 3 (+50%) must not receive Critical or High priority');
  assert.ok(smallIncrease.priorityReason.length > 10);

  const zeroBaseline = res.emerging.patterns.find((p) => p.category === 'Healthcare');
  assert.ok(zeroBaseline, '0 -> 2 pattern should be tracked');
  assert.equal(zeroBaseline.priorityLevel, 'Insufficient Data');

  const highSurge = res.emerging.patterns.find((p) => p.category === 'Water Supply');
  assert.ok(highSurge, 'High surge water supply pattern should be tracked');
  assert.equal(highSurge.priorityLevel, 'Critical');
  assert.equal(highSurge.totalEvidenceCount, 11);
  assert.equal(highSurge.sampleComplaintIds.length, 5, 'Should cap representative sample IDs at 5');
});

test('evidence integrity holds across all clusters and emerging patterns on the 110-row synthetic CSV', () => {
  const csv = generateSyntheticSampleCsv();
  const ds = processCsvText({
    rawCsv: csv,
    fileName: 'synthetic_demo_110.csv',
    fileSizeBytes: Buffer.byteLength(csv, 'utf8'),
  });
  const res = analyzeDatasetPatterns(ds);

  const validIdSet = new Set(
    ds.rows
      .filter((r) => !r.isEmptyRow)
      .map((r) => r.complaint_id.trim() || `ROW-${r.rowIndex}`)
  );

  for (const cluster of res.clusters) {
    assert.equal(cluster.complaintCount, cluster.complaints.length);
    const actualReopened = cluster.complaints.filter((c) => c.is_reopened).length;
    assert.equal(cluster.reopenedCount, actualReopened);
    assert.ok(
      cluster.clusterName.startsWith(cluster.primaryCategory),
      `Cluster "${cluster.clusterName}" should begin with canonical category "${cluster.primaryCategory}"`
    );
    for (const c of cluster.complaints) {
      assert.equal(c.department, cluster.department, `Cluster ${cluster.clusterId} mixed departments`);
    }
    if (cluster.firstReportedDate !== 'No valid date' && cluster.latestReportedDate !== 'No valid date') {
      assert.ok(cluster.firstReportedDate <= cluster.latestReportedDate);
    }
  }

  if (res.emerging.hasSufficientHistory) {
    const [, prevEnd] = res.emerging.previousPeriodLabel.split(' to ');
    const [recStart] = res.emerging.recentPeriodLabel.split(' to ');
    assert.ok(prevEnd < recStart, `Period ranges must not overlap: ${prevEnd} vs ${recStart}`);

    for (const em of res.emerging.patterns) {
      assert.ok(em.priorityReason.length > 0);
      assert.ok(em.totalEvidenceCount >= em.sampleComplaintIds.length);
      for (const id of em.sampleComplaintIds) {
        assert.ok(validIdSet.has(id), `Evidence ID ${id} does not exist in dataset`);
      }
    }
  }
});

test('temporal proximity distinguishes Potential Duplicate Submission from Recurring Service Issue without assuming citizen identity', () => {
  const csv = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    // Same text, same location, 2 days apart -> Potential Duplicate under 3-day window
    'TD-1,Main valve leaking causing low water supply in Ward 8,Water Supply,PHE,Indore,Ward 8,2026-10-01,,Open,false,1',
    'TD-2,Main valve leaking causing low water supply in Ward 8,Water Supply,PHE,Indore,Ward 8,2026-10-03,,Open,false,1',
    // Same text, same location, 20 days later -> Recurring Service Issue across weeks
    'TD-3,Main valve leaking causing low water supply in Ward 8,Water Supply,PHE,Indore,Ward 8,2026-10-23,,Reopened,true,3',
    // Same text, different location on same day -> NOT duplicate submission, recurring service issue across locations
    'TD-4,Main valve leaking causing low water supply in Ward 8,Water Supply,PHE,Indore,Sector 2,2026-10-01,,Open,false,1',
  ].join('\n');

  const ds = processCsvText({ rawCsv: csv, fileName: 'temporal.csv', fileSizeBytes: csv.length });
  const res = analyzeDatasetPatterns(ds, { duplicateTemporalWindowDays: 3 });

  const potDup = res.duplicateGroups.find((g) => g.matchType === 'Potential Duplicate Submission');
  assert.ok(potDup, 'Close-date same-location pair must classify as Potential Duplicate Submission');
  assert.equal(potDup.duplicates.length, 1);
  assert.equal(potDup.duplicates[0].complaint_id, 'TD-2');
  assert.ok(/identity/i.test(potDup.explanation.verificationReason), 'Must state citizen identity cannot be verified');

  assert.equal(res.recurringTextCandidates.length, 1);
  const rec = res.recurringTextCandidates[0];
  assert.equal(rec.matchType, 'Recurring Service Issue');
  assert.equal(1 + rec.duplicates.length, 4);
  assert.equal(rec.temporalSpanDays, 22);
  assert.equal(rec.reopenedCount, 1);
  assert.ok(rec.reportingIntervalsDays.length === 3);
});

test('glossary-only cross-script matches are never inflated to 92% and are explicitly labeled Domain Concept Match – Requires Verification', () => {
  const csv = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    'GL-1,प्राथमिक स्वास्थ्य केंद्र में बच्चों की आवश्यक दवाइयों का स्टॉक समाप्त है,Healthcare Supply,Health,Ratlam,Ward 6,2026-10-05,,Open,false,1',
    'GL-2,Primary health clinic reporting stockout of essential pediatric antibiotics,Healthcare Supply,Health,Jabalpur,Adhartal,2026-10-12,,Reopened,true,2',
  ].join('\n');

  const ds = processCsvText({ rawCsv: csv, fileName: 'glossary_honesty.csv', fileSizeBytes: csv.length });
  const res = analyzeDatasetPatterns(ds);

  assert.equal(res.semanticPairs.length, 1);
  const pair = res.semanticPairs[0];
  assert.equal(pair.breakdown.wordTfIdfPct, 0);
  assert.equal(pair.breakdown.charNgramPct, 0);
  assert.ok(pair.breakdown.bilingualConceptPct > 0);
  assert.equal(pair.breakdown.isGlossaryOnly, true);
  assert.ok(pair.breakdown.overallPct <= 55, `Glossary-only score must remain calibrated <= 55%, got ${pair.breakdown.overallPct}%`);
  assert.equal(pair.breakdown.confidenceLevel, 'Low');
  assert.equal(pair.classification, 'Domain Concept Match – Requires Verification');
  assert.equal(pair.explanation.matchingBasis, 'Glossary-Based (Concept Only)');
  assert.equal(pair.requiresHumanVerification, true);
});

test('separated 10-concept bilingual taxonomy keeps Road Damage, Drainage Blockage, Solid Waste, and Transformer Issues distinct', () => {
  const csv = [
    'complaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    'TX-1,Deep asphalt potholes and road pavement washout on highway,Road Damage,PWD,Indore,Link Road,2026-10-01,,Open,false,1',
    'TX-2,सड़क पर गड्ढे और डामर उखड़ गया है,Road Damage,PWD,Indore,Link Road,2026-10-05,,Open,false,1',
    'TX-3,Choked stormwater culvert and blocked nala sewer,Drainage Blockage,Municipal,Indore,Link Road,2026-10-02,,Open,false,1',
    'TX-4,नाली और पुलिया चोक होने से सीवर बंद है,Drainage Blockage,Municipal,Indore,Link Road,2026-10-06,,Open,false,1',
    'TX-5,Burnt DTR transformer coil and fuse failure,Transformer Issues,Energy,Bhopal,Sector 4,2026-10-02,,Open,false,1',
    'TX-6,11kV agricultural feeder tripping causing evening blackout,Electricity Outages,Energy,Bhopal,Sector 4,2026-10-03,,Open,false,1',
  ].join('\n');

  const ds = processCsvText({ rawCsv: csv, fileName: 'taxonomy_sep.csv', fileSizeBytes: csv.length });
  const res = analyzeDatasetPatterns(ds, { enforceDepartmentCategoryGuard: false });

  // Road Damage (TX-1/2) vs Drainage Blockage (TX-3/4) must have 0% shared concept
  const crossRoadDrain = res.semanticPairs.find(
    (p) =>
      (p.sourceId === 'TX-1' && p.targetId === 'TX-3') ||
      (p.sourceId === 'TX-3' && p.targetId === 'TX-1')
  );
  assert.equal(crossRoadDrain, undefined, 'Road Damage and Drainage Blockage must remain separate');

  // Transformer Issues (TX-5) vs Electricity Outages (TX-6) must NOT trigger concept match
  const crossTransFeeder = res.semanticPairs.find(
    (p) =>
      (p.sourceId === 'TX-5' && p.targetId === 'TX-6') ||
      (p.sourceId === 'TX-6' && p.targetId === 'TX-5')
  );
  assert.equal(crossTransFeeder, undefined, 'Transformer Issues and Feeder Outages must remain separate');
});


