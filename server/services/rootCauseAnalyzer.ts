import { ThinkingLevel, Type } from '@google/genai';
import type {
  ClusterAssociatedComplaint,
  ClusterEvidenceComplaintInput,
  ClusterEvidenceInput,
  ClusterRootCauseAnalysisResult,
  DetectedLanguage,
} from '../../src/types/nidan';
import {
  computeClusterEvidenceHash,
  INSUFFICIENT_EVIDENCE_MESSAGE,
  type RawGeminiRootCauseOutput,
  sanitizeRootCauseAnalysisResponse,
} from '../../src/utils/rootCauseHelpers';
import {
  createServerGeminiClient,
  FALLBACK_GEMINI_MODEL,
  ROOT_CAUSE_GEMINI_MODEL,
} from './geminiClient';

export class RootCauseApiError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(message: string, status: number, code: string, retryable = false) {
    super(message);
    this.name = 'RootCauseApiError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

const MAX_CACHE_ENTRIES = 60;
const analysisCache = new Map<string, ClusterRootCauseAnalysisResult>();

function setBoundedCache(key: string, value: ClusterRootCauseAnalysisResult): void {
  if (analysisCache.has(key)) {
    analysisCache.delete(key);
  } else if (analysisCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = analysisCache.keys().next().value;
    if (oldestKey) analysisCache.delete(oldestKey);
  }
  analysisCache.set(key, value);
}

function asBoundedString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

export function validateClusterEvidencePayload(raw: unknown): ClusterEvidenceInput {
  if (!raw || typeof raw !== 'object') {
    throw new RootCauseApiError(
      'Invalid request body: expected cluster evidence payload.',
      400,
      'INVALID_PAYLOAD',
      false
    );
  }

  const obj = raw as Record<string, unknown>;
  const clusterId = asBoundedString(obj.clusterId, 64);
  const clusterName = asBoundedString(obj.clusterName, 240);
  const primaryCategory = asBoundedString(obj.primaryCategory, 120);
  const department = asBoundedString(obj.department, 140);
  const datasetId = asBoundedString(obj.datasetId, 120, 'active-dataset');
  const datasetName = asBoundedString(obj.datasetName, 200, 'Uploaded CSV');

  if (!clusterId || !clusterName || !primaryCategory || !department) {
    throw new RootCauseApiError(
      'Missing required cluster metadata (clusterId, clusterName, primaryCategory, department).',
      400,
      'MISSING_CLUSTER_METADATA',
      false
    );
  }

  if (!Array.isArray(obj.complaints) || obj.complaints.length === 0) {
    throw new RootCauseApiError(
      'Cluster evidence must include at least one associated complaint record.',
      400,
      'EMPTY_CLUSTER_COMPLAINTS',
      false
    );
  }

  const complaints: ClusterEvidenceComplaintInput[] = obj.complaints.slice(0, 60).map((item, idx) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const complaintId = asBoundedString(rec.complaint_id, 80);
    const complaintText = asBoundedString(rec.complaint_text, 1200);
    if (!complaintId || !complaintText) {
      throw new RootCauseApiError(
        `Invalid complaint record at index ${idx}: complaint_id and complaint_text are required.`,
        400,
        'INVALID_COMPLAINT_RECORD',
        false
      );
    }

    const detectedLanguage: DetectedLanguage =
      rec.detectedLanguage === 'Hindi' ||
      rec.detectedLanguage === 'English' ||
      rec.detectedLanguage === 'Mixed (Hindi/English)'
        ? rec.detectedLanguage
        : 'Unknown';

    const matchTypeLabel: ClusterAssociatedComplaint['matchTypeLabel'] =
      rec.matchTypeLabel === 'Exact Text Match' ||
      rec.matchTypeLabel === 'Near-Exact Match' ||
      rec.matchTypeLabel === 'Semantic Match' ||
      rec.matchTypeLabel === 'Domain Concept Match (Verify)' ||
      rec.matchTypeLabel === 'Anchor Record'
        ? rec.matchTypeLabel
        : 'Anchor Record';

    return {
      rowIndex: typeof rec.rowIndex === 'number' && Number.isFinite(rec.rowIndex) ? rec.rowIndex : idx + 1,
      complaint_id: complaintId,
      complaint_text: complaintText,
      category: asBoundedString(rec.category, 120, primaryCategory),
      department: asBoundedString(rec.department, 140, department),
      district: asBoundedString(rec.district, 120, 'Unknown'),
      location: asBoundedString(rec.location, 160, 'Unspecified'),
      submission_date: asBoundedString(rec.submission_date, 40),
      resolution_date: asBoundedString(rec.resolution_date, 40),
      status: asBoundedString(rec.status, 60, 'Unknown'),
      is_reopened: Boolean(rec.is_reopened),
      repeat_count:
        typeof rec.repeat_count === 'number' && Number.isFinite(rec.repeat_count)
          ? Math.max(0, Math.min(1000, Math.round(rec.repeat_count)))
          : 0,
      detectedLanguage,
      similarityToClusterPct:
        typeof rec.similarityToClusterPct === 'number' && Number.isFinite(rec.similarityToClusterPct)
          ? Math.max(0, Math.min(100, Math.round(rec.similarityToClusterPct)))
          : 0,
      matchTypeLabel,
    };
  });

  const sanitizeGeoList = (list: unknown) =>
    Array.isArray(list)
      ? list.slice(0, 20).map((g) => {
          const item = (g && typeof g === 'object' ? g : {}) as Record<string, unknown>;
          return {
            name: asBoundedString(item.name, 120, 'Unspecified'),
            count: typeof item.count === 'number' && Number.isFinite(item.count) ? item.count : 0,
            reopenedCount:
              typeof item.reopenedCount === 'number' && Number.isFinite(item.reopenedCount)
                ? item.reopenedCount
                : 0,
          };
        })
      : [];

  const sanitizeTimeline = (list: unknown) =>
    Array.isArray(list)
      ? list.slice(0, 60).map((t) => {
          const item = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
          return {
            date: asBoundedString(item.date, 40),
            count: typeof item.count === 'number' && Number.isFinite(item.count) ? item.count : 0,
            reopenedCount:
              typeof item.reopenedCount === 'number' && Number.isFinite(item.reopenedCount)
                ? item.reopenedCount
                : 0,
          };
        })
      : [];

  const exp =
    obj.patternExplanation && typeof obj.patternExplanation === 'object'
      ? (obj.patternExplanation as Record<string, unknown>)
      : {};

  return {
    datasetId,
    datasetName,
    isSyntheticDemo: Boolean(obj.isSyntheticDemo),
    clusterId,
    clusterName,
    primaryCategory,
    department,
    issueBasis:
      obj.issueBasis === 'Repeated Text Across Dates'
        ? 'Repeated Text Across Dates'
        : 'Repeated Real-World Service Issue',
    complaintCount:
      typeof obj.complaintCount === 'number' && Number.isFinite(obj.complaintCount)
        ? obj.complaintCount
        : complaints.length,
    reopenedCount:
      typeof obj.reopenedCount === 'number' && Number.isFinite(obj.reopenedCount)
        ? obj.reopenedCount
        : complaints.filter((c) => c.is_reopened).length,
    reopenRatePct:
      typeof obj.reopenRatePct === 'number' && Number.isFinite(obj.reopenRatePct)
        ? obj.reopenRatePct
        : 0,
    totalRepeatSignals:
      typeof obj.totalRepeatSignals === 'number' && Number.isFinite(obj.totalRepeatSignals)
        ? obj.totalRepeatSignals
        : 0,
    avgRepeatCount:
      typeof obj.avgRepeatCount === 'number' && Number.isFinite(obj.avgRepeatCount)
        ? obj.avgRepeatCount
        : 0,
    averageSimilarityPct:
      typeof obj.averageSimilarityPct === 'number' && Number.isFinite(obj.averageSimilarityPct)
        ? obj.averageSimilarityPct
        : 0,
    firstReportedDate: asBoundedString(obj.firstReportedDate, 40),
    latestReportedDate: asBoundedString(obj.latestReportedDate, 40),
    spanDays: typeof obj.spanDays === 'number' && Number.isFinite(obj.spanDays) ? obj.spanDays : null,
    reportingIntervalsDays: Array.isArray(obj.reportingIntervalsDays)
      ? obj.reportingIntervalsDays
          .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
          .slice(0, 40)
      : [],
    minIntervalDays:
      typeof obj.minIntervalDays === 'number' && Number.isFinite(obj.minIntervalDays)
        ? obj.minIntervalDays
        : null,
    maxIntervalDays:
      typeof obj.maxIntervalDays === 'number' && Number.isFinite(obj.maxIntervalDays)
        ? obj.maxIntervalDays
        : null,
    avgIntervalDays:
      typeof obj.avgIntervalDays === 'number' && Number.isFinite(obj.avgIntervalDays)
        ? obj.avgIntervalDays
        : null,
    affectedDistricts: sanitizeGeoList(obj.affectedDistricts),
    affectedLocations: sanitizeGeoList(obj.affectedLocations),
    timeline: sanitizeTimeline(obj.timeline),
    commonKeywords: Array.isArray(obj.commonKeywords)
      ? obj.commonKeywords.map((k) => asBoundedString(k, 80)).filter(Boolean).slice(0, 20)
      : [],
    matchedConcepts: Array.isArray(obj.matchedConcepts)
      ? obj.matchedConcepts.map((k) => asBoundedString(k, 100)).filter(Boolean).slice(0, 20)
      : [],
    evidenceSummary: asBoundedString(obj.evidenceSummary, 600),
    patternExplanation: {
      matchedBecause: asBoundedString(exp.matchedBecause, 400),
      algorithmContribution: asBoundedString(exp.algorithmContribution, 400),
      matchingBasis:
        exp.matchingBasis === 'Text-Based' ||
        exp.matchingBasis === 'Hybrid (Text + Domain Glossary)' ||
        exp.matchingBasis === 'Glossary-Based (Concept Only)' ||
        exp.matchingBasis === 'Identifier Match'
          ? exp.matchingBasis
          : 'Hybrid (Text + Domain Glossary)',
      temporalCondition: asBoundedString(exp.temporalCondition, 300),
      geographicCondition: asBoundedString(exp.geographicCondition, 300),
      verificationReason: asBoundedString(exp.verificationReason, 300),
    },
    phase3VerificationDecision:
      obj.phase3VerificationDecision === 'potential_duplicate' ||
      obj.phase3VerificationDecision === 'recurring_issue' ||
      obj.phase3VerificationDecision === 'related_semantic' ||
      obj.phase3VerificationDecision === 'irrelevant'
        ? obj.phase3VerificationDecision
        : 'pending',
    complaints,
  };
}

const ROOT_CAUSE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    insufficientEvidence: {
      type: Type.BOOLEAN,
      description:
        'Set to true only if the cluster complaint texts and metadata are too vague or sparse to propose any grounded hypothesis.',
    },
    insufficientEvidenceReason: {
      type: Type.STRING,
      description:
        'If insufficientEvidence is true, explain why the evidence is insufficient.',
    },
    hypotheses: {
      type: Type.ARRAY,
      description:
        '1 to 2 concise, plausible root-cause hypotheses strictly grounded in the cluster evidence (add a 2nd alternative hypothesis when evidence is genuinely ambiguous).',
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Concise, specific root-cause hypothesis title framed as a hypothesis, not a confirmed fact.',
          },
          isAlternative: {
            type: Type.BOOLEAN,
            description: 'False for the primary leading hypothesis; true for competing alternative hypotheses.',
          },
          explanation: {
            type: Type.STRING,
            description: 'Detailed explanation citing only observed cluster patterns, bilingual terms, dates, locations, and reopened signals.',
          },
          supportingComplaintIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact complaint_id values from observedComplaints that directly support this hypothesis.',
          },
          contradictoryComplaintIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact complaint_id values from observedComplaints that conflict with, weaken, or show a different issue than this hypothesis.',
          },
          insufficientComplaintIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact complaint_id values from observedComplaints lacking enough detail to evaluate this hypothesis.',
          },
          evidenceNotes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 6 concise traceability notes formatted strictly as "COMPLAINT_ID: brief reason why this record supports, contradicts, or is insufficient for the hypothesis."',
          },
          supportingEvidence: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Concrete observed evidence items from the cluster (counts, intervals, locations, reopened records).',
          },
          contradictoryOrMissingEvidence: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Missing operational data, contradictory records, or caveats preventing full confirmation.',
          },
          uncertaintyAndLimitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              'Explicit limitations, ambiguity, sample gaps, and uncertainty notes explaining why qualitative confidence cannot be treated as statistical certainty.',
          },
          relevantDepartment: {
            type: Type.STRING,
            description: 'Relevant public department from the cluster metadata.',
          },
          affectedDistrict: {
            type: Type.STRING,
            description: 'Primary affected district observed in the cluster.',
          },
          affectedLocation: {
            type: Type.STRING,
            description: 'Primary affected ward/location observed in the cluster.',
          },
          evidenceStrength: {
            type: Type.STRING,
            description: 'Must be exactly one of: Strong Evidence, Moderate Evidence, Weak Evidence, Insufficient Evidence.',
          },
          confidenceIndicator: {
            type: Type.STRING,
            description: 'Must be exactly one of: High Confidence, Moderate Confidence, Low Confidence, Insufficient Data.',
          },
          confidenceRationale: {
            type: Type.STRING,
            description: 'Qualitative reasoning behind the confidence level referencing supporting vs contradictory evidence and data gaps (never claim statistical probability).',
          },
          additionalVerificationRequirements: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Specific field inspections, records, or officer checks needed to verify or refute this hypothesis.',
          },
          distinctionFromObservedFacts: {
            type: Type.STRING,
            description: 'Explicit statement clarifying what is an observed dataset fact versus what is an AI-inferred hypothesis.',
          },
        },
        required: [
          'title',
          'isAlternative',
          'explanation',
          'supportingComplaintIds',
          'contradictoryComplaintIds',
          'insufficientComplaintIds',
          'evidenceNotes',
          'supportingEvidence',
          'contradictoryOrMissingEvidence',
          'uncertaintyAndLimitations',
          'relevantDepartment',
          'affectedDistrict',
          'affectedLocation',
          'evidenceStrength',
          'confidenceIndicator',
          'confidenceRationale',
          'additionalVerificationRequirements',
        ],
      },
    },
    recommendations: {
      type: Type.ARRAY,
      description: 'Actionable preventive recommendations linked to the generated hypotheses.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Actionable preventive recommendation title.' },
          description: { type: Type.STRING, description: 'Detailed preventive action aligned to the root-cause hypothesis.' },
          relatedHypothesisIndex: {
            type: Type.INTEGER,
            description: '0-based index into the hypotheses array above.',
          },
          relatedHypothesisTitle: { type: Type.STRING, description: 'Title of the linked hypothesis.' },
          suggestedDepartment: { type: Type.STRING, description: 'Department responsible for verification and execution.' },
          priority: {
            type: Type.STRING,
            description: 'Must be exactly one of: Critical, High, Medium, Low.',
          },
          expectedOutcome: {
            type: Type.STRING,
            description: 'Prospective expected outcome (never claim an intervention has already reduced complaints).',
          },
          requiredVerification: {
            type: Type.STRING,
            description: 'Pre-execution technical or administrative verification required.',
          },
          suggestedNextAction: {
            type: Type.STRING,
            description: 'Concrete immediate next step for the analyst or department officer.',
          },
        },
        required: [
          'title',
          'description',
          'relatedHypothesisIndex',
          'suggestedDepartment',
          'priority',
          'expectedOutcome',
          'requiredVerification',
          'suggestedNextAction',
        ],
      },
    },
  },
  required: ['insufficientEvidence', 'hypotheses', 'recommendations'],
};

const SYSTEM_INSTRUCTION = `You are the NIDAN 181 AI Root Cause Intelligence analyst assisting Indian public service grievance analysts.

STRICT EVIDENCE & TRACEABILITY RULES:
1. Analyze ONLY the supplied grievance cluster records and deterministic pattern detection evidence.
2. NEVER fabricate missing details, complaint IDs, work orders, contractor names, officer negligence, citizen identities, or unverified infrastructure failures not supported by the complaint texts or metadata.
3. Clearly separate observed dataset facts from AI-generated interpretations. Frame every root cause as a plausible hypothesis requiring human verification—never as a confirmed fact.
4. For EACH hypothesis, classify relevant complaint_id values from observedComplaints into supportingComplaintIds, contradictoryComplaintIds, and insufficientComplaintIds (any unmapped records become Neutral Evidence automatically) — and include up to 10 concise "COMPLAINT_ID: 1-sentence reason" entries in evidenceNotes. Never cite fabricated IDs or put the same ID in multiple arrays.
5. Do NOT present qualitative confidence as a calibrated statistical probability. Always state limitations, uncertainty, and missing operational records in uncertaintyAndLimitations and confidenceRationale.
6. When evidence allows multiple explanations, provide 2 competing hypotheses (mark the leading one isAlternative: false, competing one isAlternative: true).
7. If the evidence is genuinely too vague or sparse to support a plausible cause, set insufficientEvidence: true and explicitly state "${INSUFFICIENT_EVIDENCE_MESSAGE}".
8. Frame preventive recommendations prospectively; NEVER claim a recommendation has already reduced complaints. Keep responses concise, structured, and grounded in Hindi/English grievance context.`;

function buildClusterPrompt(input: ClusterEvidenceInput): string {
  return JSON.stringify(
    {
      clusterContext: {
        clusterId: input.clusterId,
        clusterName: input.clusterName,
        canonicalCategory: input.primaryCategory,
        department: input.department,
        issueBasis: input.issueBasis,
        phase3AnalystDecision: input.phase3VerificationDecision,
        complaintCount: input.complaintCount,
        recordsIncludedInPrompt: input.complaints.length,
        reopenedCount: input.reopenedCount,
        reopenRatePct: input.reopenRatePct,
        totalRepeatSignals: input.totalRepeatSignals,
        averageSimilarityPct: input.averageSimilarityPct,
        firstReportedDate: input.firstReportedDate,
        latestReportedDate: input.latestReportedDate,
        spanDays: input.spanDays,
        reportingIntervalsDays: input.reportingIntervalsDays.slice(0, 15),
        minIntervalDays: input.minIntervalDays,
        maxIntervalDays: input.maxIntervalDays,
        avgIntervalDays: input.avgIntervalDays,
        affectedDistricts: input.affectedDistricts.slice(0, 10),
        affectedLocations: input.affectedLocations.slice(0, 10),
        commonKeywords: input.commonKeywords.slice(0, 12),
        matchedConcepts: input.matchedConcepts.slice(0, 10),
        patternSummary: input.evidenceSummary,
      },
      observedComplaints: input.complaints.map((c) => ({
        complaint_id: c.complaint_id,
        complaint_text: c.complaint_text,
        category: c.category,
        department: c.department,
        language: c.detectedLanguage,
        district: c.district,
        location: c.location,
        submission_date: c.submission_date,
        resolution_date: c.resolution_date,
        status: c.status,
        is_reopened: c.is_reopened,
        repeat_count: c.repeat_count,
        similarityPct: c.similarityToClusterPct,
      })),
    }
  );
}

function classifyGeminiError(err: unknown): RootCauseApiError {
  if (err instanceof RootCauseApiError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  const statusProp =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
      ? (err as { status: number }).status
      : undefined;

  if (
    statusProp === 400 &&
    (lower.includes('api_key_invalid') || lower.includes('api key not valid'))
  ) {
    return new RootCauseApiError(
      'The configured Gemini API key appears invalid. Verify the key in Settings > Secrets.',
      400,
      'API_KEY_INVALID',
      false
    );
  }

  if (statusProp === 403 || lower.includes('permission_denied')) {
    return new RootCauseApiError(
      'Gemini API access was denied for the current key. Check your key permissions in Settings > Secrets.',
      403,
      'PERMISSION_DENIED',
      false
    );
  }

  if (statusProp === 429 || lower.includes('resource_exhausted') || lower.includes('rate limit')) {
    return new RootCauseApiError(
      'Gemini API rate limit or quota exceeded (429). Wait briefly before retrying, or upgrade your API key quota in Settings > Secrets.',
      429,
      'RESOURCE_EXHAUSTED',
      true
    );
  }

  if (statusProp === 404 || lower.includes('not_found')) {
    return new RootCauseApiError(
      `Configured Gemini model "${ROOT_CAUSE_GEMINI_MODEL}" returned not found (404).`,
      502,
      'MODEL_NOT_FOUND',
      false
    );
  }

  if (statusProp && statusProp >= 500) {
    return new RootCauseApiError(
      `Gemini API experienced a temporary upstream server error (${statusProp}: ${message.slice(0, 100)}). Please retry.`,
      503,
      'UPSTREAM_UNAVAILABLE',
      true
    );
  }

  return new RootCauseApiError(
    `Gemini root-cause synthesis failed: ${message.slice(0, 220)}`,
    502,
    'GEMINI_REQUEST_FAILED',
    true
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function analyzeClusterRootCause(
  rawPayload: unknown,
  options?: { forceRefresh?: boolean }
): Promise<ClusterRootCauseAnalysisResult> {
  const input = validateClusterEvidencePayload(rawPayload);
  const evidenceHash = computeClusterEvidenceHash(input);
  const cacheKey = `v42::${input.datasetId}::${input.clusterId}::${evidenceHash}`;

  if (!options?.forceRefresh) {
    const cachedResult = analysisCache.get(cacheKey);
    if (cachedResult) {
      return {
        ...cachedResult,
        cached: true,
      };
    }
  }

  const ai = createServerGeminiClient();
  if (!ai) {
    throw new RootCauseApiError(
      'Server Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to run live root-cause analysis.',
      503,
      'GEMINI_KEY_MISSING',
      false
    );
  }

  const promptText = buildClusterPrompt(input);
  let lastError: RootCauseApiError | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const activeModel = attempt === 0 ? ROOT_CAUSE_GEMINI_MODEL : FALLBACK_GEMINI_MODEL;
    const thinkingLevel =
      activeModel === FALLBACK_GEMINI_MODEL ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
    const attemptTimeoutMs = attempt === 0 ? 28000 : 20000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), attemptTimeoutMs);
    try {
      const response = await ai.models.generateContent({
        model: activeModel,
        contents: `Analyze this recurring grievance cluster and return structured root-cause hypotheses and preventive recommendations:\n\n${promptText}`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: ROOT_CAUSE_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel },
          abortSignal: controller.signal,
        },
      });
      clearTimeout(timeoutId);

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new RootCauseApiError(
          'Gemini returned an empty response for this cluster.',
          502,
          'EMPTY_MODEL_RESPONSE',
          true
        );
      }

      let parsed: RawGeminiRootCauseOutput;
      try {
        parsed = JSON.parse(rawText) as RawGeminiRootCauseOutput;
      } catch {
        throw new RootCauseApiError(
          'Gemini returned malformed JSON output that failed structured schema parsing.',
          502,
          'INVALID_MODEL_JSON',
          true
        );
      }

      const sanitized = sanitizeRootCauseAnalysisResponse(
        parsed,
        input,
        activeModel,
        new Date().toISOString(),
        false
      );
      setBoundedCache(cacheKey, sanitized);
      return sanitized;
    } catch (err) {
      clearTimeout(timeoutId);
      const isAbort =
        controller.signal.aborted ||
        (err instanceof Error && err.name === 'AbortError');
      const classified = isAbort
        ? new RootCauseApiError(
            `Gemini root-cause synthesis timed out after ${Math.round(attemptTimeoutMs / 1000)} seconds. Please retry.`,
            504,
            'GEMINI_TIMEOUT',
            true
          )
        : classifyGeminiError(err);
      console.error('[rootCauseAnalyzer] Gemini attempt failed:', {
        attempt: attempt + 1,
        model: activeModel,
        status: classified.status,
        code: classified.code,
        message: classified.message,
        rawMessage: err instanceof Error ? err.message.slice(0, 220) : String(err).slice(0, 220),
      });
      lastError = classified;
      if (!classified.retryable || attempt === 2) {
        throw classified;
      }
      await delay(500 * Math.pow(2, attempt) + Math.floor(Math.random() * 150));
    }
  }

  throw lastError ?? new RootCauseApiError('Unable to analyze cluster.', 502, 'UNKNOWN', true);
}
