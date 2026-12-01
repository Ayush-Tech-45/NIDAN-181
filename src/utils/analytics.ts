import type {
  ActionStatus,
  GeographicHotspot,
  GrievanceRecord,
  PreventiveAction,
  RecurringPattern,
  RiskTier,
  SeverityLevel,
} from '../types/nidan';

export interface GrievanceFilterParams {
  query: string;
  department: string;
  severity: SeverityLevel | 'All';
  recurringOnly: boolean;
}

export function computeRepeatRate(totalComplaints: number, recurringComplaints: number): number {
  if (totalComplaints <= 0 || recurringComplaints <= 0) {
    return 0;
  }
  const boundedRecurring = Math.min(recurringComplaints, totalComplaints);
  return Math.round((boundedRecurring / totalComplaints) * 1000) / 10;
}

export function filterGrievances(
  records: GrievanceRecord[],
  filters: GrievanceFilterParams
): GrievanceRecord[] {
  const normalizedQuery = filters.query.trim().toLowerCase();

  return records.filter((record) => {
    if (filters.department !== 'All' && record.department !== filters.department) {
      return false;
    }
    if (filters.severity !== 'All' && record.severity !== filters.severity) {
      return false;
    }
    if (filters.recurringOnly && record.recurrenceCount < 2) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const searchable = [
      record.referenceCode,
      record.title,
      record.description,
      record.department,
      record.category,
      record.district,
      record.zone,
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(normalizedQuery);
  });
}

export function filterHotspots(
  hotspots: GeographicHotspot[],
  riskTier: RiskTier | 'All',
  query: string
): GeographicHotspot[] {
  const normalizedQuery = query.trim().toLowerCase();
  return hotspots.filter((spot) => {
    if (riskTier !== 'All' && spot.riskTier !== riskTier) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      spot.district.toLowerCase().includes(normalizedQuery) ||
      spot.division.toLowerCase().includes(normalizedQuery) ||
      spot.topCategory.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function computePreventiveSummary(actions: PreventiveAction[]): {
  totalActions: number;
  inProgress: number;
  completed: number;
  planned: number;
  blocked: number;
  avgProgressPct: number;
  avgEstReductionPct: number;
} {
  if (actions.length === 0) {
    return {
      totalActions: 0,
      inProgress: 0,
      completed: 0,
      planned: 0,
      blocked: 0,
      avgProgressPct: 0,
      avgEstReductionPct: 0,
    };
  }

  const counts: Record<ActionStatus, number> = {
    Planned: 0,
    'In Progress': 0,
    Completed: 0,
    Blocked: 0,
  };

  let progressSum = 0;
  let reductionSum = 0;

  for (const action of actions) {
    counts[action.status] += 1;
    progressSum += action.progressPct;
    reductionSum += action.estimatedRepeatReductionPct;
  }

  return {
    totalActions: actions.length,
    inProgress: counts['In Progress'],
    completed: counts.Completed,
    planned: counts.Planned,
    blocked: counts.Blocked,
    avgProgressPct: Math.round(progressSum / actions.length),
    avgEstReductionPct: Math.round(reductionSum / actions.length),
  };
}

export function sortPatternsByImpact(patterns: RecurringPattern[]): RecurringPattern[] {
  return [...patterns].sort((a, b) => {
    const scoreA = a.complaintCount * (a.repeatRatePct / 100);
    const scoreB = b.complaintCount * (b.repeatRatePct / 100);
    return scoreB - scoreA;
  });
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return value.toLocaleString('en-IN');
}

function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildGrievanceCsv(records: GrievanceRecord[]): string {
  const headers = [
    'Reference Code',
    'Title',
    'Department',
    'Category',
    'District (Demo)',
    'Zone',
    'Reported Date',
    'Recurrence Count',
    'Severity',
    'Status',
    'Dataset Type',
  ];

  const rows = records.map((r) => [
    r.referenceCode,
    r.title,
    r.department,
    r.category,
    r.district,
    r.zone,
    r.reportedAt,
    r.recurrenceCount,
    r.severity,
    r.status,
    'Synthetic Demonstration Data',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
