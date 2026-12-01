import type {
  ActionStatus,
  ClusterEvidenceInput,
  ClusterRootCauseAnalysisResult,
  DashboardOverviewPayload,
  DepartmentStat,
  GeographicHotspot,
  GrievanceRecord,
  PatternVelocityPoint,
  PreventiveAction,
  RecurringPattern,
  ReportArtifact,
  RootCauseEntity,
  SystemStatusPayload,
} from '../types/nidan';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // keep default error message
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const nidanApi = {
  getOverview: () => requestJson<DashboardOverviewPayload>('/api/overview'),

  getGrievances: (params?: {
    q?: string;
    department?: string;
    severity?: string;
    recurringOnly?: boolean;
  }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (params?.department && params.department !== 'All') {
      search.set('department', params.department);
    }
    if (params?.severity && params.severity !== 'All') {
      search.set('severity', params.severity);
    }
    if (params?.recurringOnly) {
      search.set('recurringOnly', 'true');
    }
    const qs = search.toString();
    return requestJson<{
      records: GrievanceRecord[];
      datasetMode: string;
      disclaimer: string;
    }>(`/api/grievances${qs ? `?${qs}` : ''}`);
  },

  getPatterns: () =>
    requestJson<{
      patterns: RecurringPattern[];
      velocity: PatternVelocityPoint[];
    }>('/api/patterns'),

  getRootCauses: () =>
    requestJson<{
      rootCauses: RootCauseEntity[];
      engine: {
        geminiConfigured: boolean;
        stageLabel: string;
        note: string;
        recommendedModel: string;
      };
    }>('/api/root-causes'),

  analyzeClusterRootCause: async (
    evidence: ClusterEvidenceInput,
    options?: { forceRefresh?: boolean }
  ) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 75000);
    try {
      return await requestJson<{ analysis: ClusterRootCauseAnalysisResult }>(
        '/api/root-cause/analyze',
        {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({
            evidence,
            forceRefresh: Boolean(options?.forceRefresh),
          }),
        }
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(
          'Root-cause synthesis request timed out. Please check network connectivity and retry.'
        );
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
    }
  },

  getHotspots: () => requestJson<{ hotspots: GeographicHotspot[] }>('/api/hotspots'),

  getActions: () => requestJson<{ actions: PreventiveAction[] }>('/api/actions'),

  createAction: (payload: {
    title: string;
    department: string;
    targetRootCause: string;
    targetDistrict: string;
    owner: string;
    dueDate: string;
    estimatedRepeatReductionPct: number;
  }) =>
    requestJson<{ action: PreventiveAction }>('/api/actions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAction: (
    id: string,
    patch: { status?: ActionStatus; progressPct?: number }
  ) =>
    requestJson<{ action: PreventiveAction }>(`/api/actions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  getReports: () =>
    requestJson<{
      reports: ReportArtifact[];
      departments: DepartmentStat[];
    }>('/api/reports'),

  getNotifications: () =>
    requestJson<{ notifications: import('../types/nidan').SystemNotification[] }>(
      '/api/notifications'
    ),

  getSystemStatus: () => requestJson<SystemStatusPayload>('/api/settings/status'),

  fetchSampleCsvText: async (): Promise<string> => {
    const response = await fetch('/api/data-intelligence/sample-csv');
    if (!response.ok) {
      throw new Error(`Unable to fetch synthetic sample CSV (${response.status})`);
    }
    return await response.text();
  },
};
