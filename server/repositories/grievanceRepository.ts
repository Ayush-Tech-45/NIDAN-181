import {
  computePreventiveSummary,
  filterGrievances,
  type GrievanceFilterParams,
} from '../../src/utils/analytics';
import type {
  ActionStatus,
  DashboardOverviewPayload,
  EmergingIssue,
  GeographicHotspot,
  GrievanceRecord,
  IntelligenceFinding,
  PatternVelocityPoint,
  PreventiveAction,
  RecurringPattern,
  ReportArtifact,
  RootCauseEntity,
} from '../../src/types/nidan';
import {
  SYNTHETIC_DATASET_DISCLAIMER,
  SYNTHETIC_DEPARTMENTS,
  SYNTHETIC_EMERGING_ISSUES,
  SYNTHETIC_FINDINGS,
  SYNTHETIC_GRIEVANCES,
  SYNTHETIC_HOTSPOTS,
  SYNTHETIC_MONTHLY_TRENDS,
  SYNTHETIC_PATTERNS,
  SYNTHETIC_PATTERN_VELOCITY,
  SYNTHETIC_PREVENTIVE_ACTIONS,
  SYNTHETIC_REPORTS,
  SYNTHETIC_ROOT_CAUSES,
} from '../data/syntheticDataset';

/**
 * Repository contract designed so a Firebase Firestore implementation
 * (e.g. FirebaseGrievanceRepository) can replace InMemorySyntheticRepository
 * without modifying Express routes or React views.
 */
export interface IGrievanceRepository {
  getOverview(): Promise<DashboardOverviewPayload>;
  getGrievances(filters?: Partial<GrievanceFilterParams>): Promise<GrievanceRecord[]>;
  getPatterns(): Promise<{ patterns: RecurringPattern[]; velocity: PatternVelocityPoint[] }>;
  getRootCauses(): Promise<RootCauseEntity[]>;
  getHotspots(): Promise<GeographicHotspot[]>;
  getPreventiveActions(): Promise<PreventiveAction[]>;
  createPreventiveAction(
    input: Omit<PreventiveAction, 'id'>
  ): Promise<PreventiveAction>;
  updatePreventiveAction(
    id: string,
    patch: Partial<Pick<PreventiveAction, 'status' | 'progressPct'>>
  ): Promise<PreventiveAction | null>;
  getReports(): Promise<{ reports: ReportArtifact[]; departments: typeof SYNTHETIC_DEPARTMENTS }>;
}

export interface FirebaseRepositoryBlueprint {
  collections: {
    grievances: string;
    patterns: string;
    rootCauses: string;
    hotspots: string;
    preventiveActions: string;
    reports: string;
  };
  configured: boolean;
}

export const FIREBASE_BLUEPRINT: FirebaseRepositoryBlueprint = {
  collections: {
    grievances: 'nidan_grievances_demo',
    patterns: 'nidan_recurring_patterns',
    rootCauses: 'nidan_root_causes',
    hotspots: 'nidan_geographic_hotspots',
    preventiveActions: 'nidan_preventive_actions',
    reports: 'nidan_intelligence_reports',
  },
  configured: Boolean(process.env.FIREBASE_PROJECT_ID),
};

export class InMemorySyntheticRepository implements IGrievanceRepository {
  private actions: PreventiveAction[] = SYNTHETIC_PREVENTIVE_ACTIONS.map((a) => ({ ...a }));
  private grievances: GrievanceRecord[] = SYNTHETIC_GRIEVANCES.map((g) => ({ ...g }));

  async getOverview(): Promise<DashboardOverviewPayload> {
    const totalGrievancesAnalysed = SYNTHETIC_DEPARTMENTS.reduce((sum, d) => sum + d.total, 0);
    const recurringComplaints = SYNTHETIC_DEPARTMENTS.reduce((sum, d) => sum + d.recurring, 0);
    const recurringSharePct = Math.round((recurringComplaints / totalGrievancesAnalysed) * 1000) / 10;
    const highRiskHotspots = SYNTHETIC_HOTSPOTS.filter(
      (h) => h.riskTier === 'Critical' || h.riskTier === 'High'
    ).length;
    const criticalDistrictsCount = SYNTHETIC_HOTSPOTS.filter(
      (h) => h.riskTier === 'Critical'
    ).length;

    return {
      kpis: {
        totalGrievancesAnalysed,
        totalGrievancesDeltaPct: -3.1,
        recurringComplaints,
        recurringSharePct,
        identifiedRootCauses: SYNTHETIC_ROOT_CAUSES.length,
        rootCausesNewThisMonth: 2,
        highRiskHotspots,
        criticalDistrictsCount,
      },
      trendsSeries: SYNTHETIC_MONTHLY_TRENDS,
      departmentAnalysis: SYNTHETIC_DEPARTMENTS,
      hotspots: SYNTHETIC_HOTSPOTS,
      emergingIssues: SYNTHETIC_EMERGING_ISSUES as EmergingIssue[],
      recentFindings: SYNTHETIC_FINDINGS as IntelligenceFinding[],
      preventiveSummary: computePreventiveSummary(this.actions),
      datasetMeta: {
        mode: 'synthetic-demo',
        label: 'Synthetic Demonstration Dataset',
        disclaimer: SYNTHETIC_DATASET_DISCLAIMER,
        recordSampleSize: this.grievances.length,
        lastRefreshed: new Date().toISOString(),
      },
    };
  }

  async getGrievances(filters?: Partial<GrievanceFilterParams>): Promise<GrievanceRecord[]> {
    return filterGrievances(this.grievances, {
      query: filters?.query ?? '',
      department: filters?.department ?? 'All',
      severity: filters?.severity ?? 'All',
      recurringOnly: Boolean(filters?.recurringOnly),
    });
  }

  async getPatterns(): Promise<{
    patterns: RecurringPattern[];
    velocity: PatternVelocityPoint[];
  }> {
    return {
      patterns: SYNTHETIC_PATTERNS,
      velocity: SYNTHETIC_PATTERN_VELOCITY,
    };
  }

  async getRootCauses(): Promise<RootCauseEntity[]> {
    return SYNTHETIC_ROOT_CAUSES;
  }

  async getHotspots(): Promise<GeographicHotspot[]> {
    return SYNTHETIC_HOTSPOTS;
  }

  async getPreventiveActions(): Promise<PreventiveAction[]> {
    return this.actions;
  }

  async createPreventiveAction(
    input: Omit<PreventiveAction, 'id'>
  ): Promise<PreventiveAction> {
    const newAction: PreventiveAction = {
      ...input,
      id: `pa-${Date.now()}`,
    };
    this.actions = [newAction, ...this.actions];
    return newAction;
  }

  async updatePreventiveAction(
    id: string,
    patch: Partial<Pick<PreventiveAction, 'status' | 'progressPct'>>
  ): Promise<PreventiveAction | null> {
    const index = this.actions.findIndex((a) => a.id === id);
    if (index === -1) {
      return null;
    }

    const current = this.actions[index];
    let nextStatus: ActionStatus = patch.status ?? current.status;
    let nextProgress =
      typeof patch.progressPct === 'number'
        ? Math.max(0, Math.min(100, Math.round(patch.progressPct)))
        : current.progressPct;

    if (patch.status === 'Completed' && patch.progressPct === undefined) {
      nextProgress = 100;
    } else if (nextProgress === 100 && patch.status === undefined) {
      nextStatus = 'Completed';
    }

    const updated: PreventiveAction = {
      ...current,
      status: nextStatus,
      progressPct: nextProgress,
    };
    this.actions[index] = updated;
    return updated;
  }

  async getReports(): Promise<{
    reports: ReportArtifact[];
    departments: typeof SYNTHETIC_DEPARTMENTS;
  }> {
    return {
      reports: SYNTHETIC_REPORTS,
      departments: SYNTHETIC_DEPARTMENTS,
    };
  }
}

export const grievanceRepository: IGrievanceRepository = new InMemorySyntheticRepository();
