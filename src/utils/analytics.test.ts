import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGrievanceCsv,
  computePreventiveSummary,
  computeRepeatRate,
  filterGrievances,
  filterHotspots,
  formatCompactNumber,
  sortPatternsByImpact,
} from './analytics';
import type {
  GeographicHotspot,
  GrievanceRecord,
  PreventiveAction,
  RecurringPattern,
} from '../types/nidan';

const sampleGrievances: GrievanceRecord[] = [
  {
    id: 'g-1',
    referenceCode: 'DEMO-181-001',
    title: 'Recurring low water pressure in Ward 14',
    description: 'Pipeline valve leakage causing 3rd repeat grievance in 45 days.',
    department: 'Public Health Engineering',
    category: 'Water Supply',
    district: 'Indore (Demo)',
    zone: 'Zone West-A',
    reportedAt: '2026-11-18',
    recurrenceCount: 4,
    severity: 'Critical',
    status: 'Preventive Action Linked',
    clusterId: 'pat-1',
    rootCauseId: 'rc-1',
    isSyntheticDemo: true,
  },
  {
    id: 'g-2',
    referenceCode: 'DEMO-181-002',
    title: 'Single-instance streetlight outage near bus depot',
    description: 'Pole luminaire tripped after storm.',
    department: 'Urban Administration',
    category: 'Street Lighting',
    district: 'Bhopal (Demo)',
    zone: 'Zone Central-B',
    reportedAt: '2026-11-24',
    recurrenceCount: 1,
    severity: 'Low',
    status: 'Resolved',
    clusterId: 'pat-2',
    rootCauseId: 'rc-2',
    isSyntheticDemo: true,
  },
];

test('computeRepeatRate calculates rounded percentage and handles zero safely', () => {
  assert.equal(computeRepeatRate(1000, 342), 34.2);
  assert.equal(computeRepeatRate(0, 10), 0);
  assert.equal(computeRepeatRate(50, 80), 100);
});

test('filterGrievances filters by query, department, severity, and recurrence threshold', () => {
  const byQuery = filterGrievances(sampleGrievances, {
    query: 'valve',
    department: 'All',
    severity: 'All',
    recurringOnly: false,
  });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].id, 'g-1');

  const recurringOnly = filterGrievances(sampleGrievances, {
    query: '',
    department: 'All',
    severity: 'All',
    recurringOnly: true,
  });
  assert.equal(recurringOnly.length, 1);
  assert.equal(recurringOnly[0].referenceCode, 'DEMO-181-001');

  const emptyMatch = filterGrievances(sampleGrievances, {
    query: 'nonexistent-topic',
    department: 'All',
    severity: 'All',
    recurringOnly: false,
  });
  assert.equal(emptyMatch.length, 0);
});

test('computePreventiveSummary aggregates statuses and averages cleanly', () => {
  const actions: PreventiveAction[] = [
    {
      id: 'a-1',
      title: 'Valve replacement',
      department: 'Public Health Engineering',
      targetRootCause: 'Aging trunk mains',
      targetDistrict: 'Indore (Demo)',
      owner: 'Exec. Engineer',
      dueDate: '2026-12-15',
      status: 'In Progress',
      progressPct: 60,
      estimatedRepeatReductionPct: 40,
    },
    {
      id: 'a-2',
      title: 'Feeder load balancing',
      department: 'Energy & Power',
      targetRootCause: 'Overloaded rural transformers',
      targetDistrict: 'Ujjain (Demo)',
      owner: 'Grid Lead',
      dueDate: '2026-12-01',
      status: 'Completed',
      progressPct: 100,
      estimatedRepeatReductionPct: 50,
    },
  ];

  const summary = computePreventiveSummary(actions);
  assert.equal(summary.totalActions, 2);
  assert.equal(summary.inProgress, 1);
  assert.equal(summary.completed, 1);
  assert.equal(summary.avgProgressPct, 80);
  assert.equal(summary.avgEstReductionPct, 45);
  assert.equal(computePreventiveSummary([]).totalActions, 0);
});

test('filterHotspots and sortPatternsByImpact order and filter correctly', () => {
  const hotspots: GeographicHotspot[] = [
    {
      id: 'h-1',
      district: 'Indore (Demo)',
      division: 'West Division',
      totalComplaints: 1200,
      recurringComplaints: 480,
      repeatRatePct: 40,
      riskTier: 'Critical',
      topCategory: 'Water Supply',
      coords: { x: 25, y: 60 },
      populationIndex: 92,
    },
    {
      id: 'h-2',
      district: 'Rewa (Demo)',
      division: 'East Division',
      totalComplaints: 420,
      recurringComplaints: 80,
      repeatRatePct: 19,
      riskTier: 'Moderate',
      topCategory: 'Land Records',
      coords: { x: 80, y: 35 },
      populationIndex: 55,
    },
  ];

  assert.equal(filterHotspots(hotspots, 'Critical', '').length, 1);
  assert.equal(filterHotspots(hotspots, 'All', 'Land').length, 1);

  const patterns: RecurringPattern[] = [
    {
      id: 'p-1',
      title: 'Pattern Low',
      department: 'Revenue',
      complaintCount: 100,
      repeatRatePct: 20,
      avgResolutionDays: 12,
      trendDeltaPct: 5,
      primaryDistricts: ['Rewa (Demo)'],
      sampleKeywords: ['mutation'],
      status: 'Persistent',
    },
    {
      id: 'p-2',
      title: 'Pattern High',
      department: 'Energy',
      complaintCount: 500,
      repeatRatePct: 50,
      avgResolutionDays: 8,
      trendDeltaPct: 18,
      primaryDistricts: ['Indore (Demo)'],
      sampleKeywords: ['voltage'],
      status: 'Escalating',
    },
  ];

  const sorted = sortPatternsByImpact(patterns);
  assert.equal(sorted[0].id, 'p-2');
});

test('formatCompactNumber and buildGrievanceCsv produce expected outputs', () => {
  assert.equal(formatCompactNumber(14820), '14.8K');
  assert.equal(formatCompactNumber(840), '840');

  const csv = buildGrievanceCsv(sampleGrievances);
  assert.ok(csv.includes('Reference Code,Title,Department'));
  assert.ok(csv.includes('DEMO-181-001'));
  assert.ok(csv.includes('Synthetic Demonstration Data'));
});
