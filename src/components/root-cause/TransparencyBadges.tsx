import type {
  EvidenceClassification,
  EvidenceStrengthLevel,
  HypothesisVerificationStatus,
  RecommendationReviewStatus,
  SeverityLevel,
} from '../../types/nidan';

export function ProvenanceTag({
  kind,
}: {
  kind:
    | 'observed'
    | 'deterministic'
    | 'gemini-hypothesis'
    | 'ai-recommendation'
    | 'human-verified';
}) {
  const styles: Record<typeof kind, { label: string; cls: string }> = {
    observed: {
      label: 'Observed Dataset Fact',
      cls: 'border-slate-700 bg-slate-900/90 text-slate-200',
    },
    deterministic: {
      label: 'Deterministic Pattern Finding',
      cls: 'border-cyan-500/35 bg-cyan-950/35 text-cyan-200',
    },
    'gemini-hypothesis': {
      label: 'Gemini-Generated Hypothesis',
      cls: 'border-violet-500/40 bg-violet-950/40 text-violet-200',
    },
    'ai-recommendation': {
      label: 'AI-Generated Recommendation',
      cls: 'border-purple-500/35 bg-purple-950/35 text-purple-200',
    },
    'human-verified': {
      label: 'Analyst-Verified Conclusion',
      cls: 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200',
    },
  };

  const { label, cls } = styles[kind];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${cls}`}
    >
      {label}
    </span>
  );
}

export function EvidenceClassificationTag({
  classification,
}: {
  classification: EvidenceClassification;
}) {
  const cls =
    classification === 'Supporting Evidence'
      ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200'
      : classification === 'Contradictory Evidence'
        ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
        : classification === 'Insufficient Evidence'
          ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
          : 'border-slate-700 bg-slate-900/90 text-slate-300';

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${cls}`}
    >
      {classification}
    </span>
  );
}

export function EvidenceStrengthTag({ strength }: { strength: EvidenceStrengthLevel }) {
  const cls =
    strength === 'Strong Evidence'
      ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
      : strength === 'Moderate Evidence'
        ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
        : strength === 'Weak Evidence'
          ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
          : 'border-rose-500/40 bg-rose-500/15 text-rose-200';

  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${cls}`}>
      {strength}
    </span>
  );
}

export function HypothesisStatusTag({ status }: { status: HypothesisVerificationStatus }) {
  const map: Record<HypothesisVerificationStatus, { label: string; cls: string }> = {
    pending: {
      label: 'Awaiting Verification',
      cls: 'border-slate-700 bg-slate-900 text-slate-300',
    },
    accepted: {
      label: 'Accepted by Analyst',
      cls: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
    },
    rejected: {
      label: 'Rejected by Analyst',
      cls: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
    },
    investigate: {
      label: 'Further Investigation Requested',
      cls: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
    },
  };
  const { label, cls } = map[status];
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${cls}`}>
      {label}
    </span>
  );
}

export function RecommendationStatusTag({ status }: { status: RecommendationReviewStatus }) {
  const map: Record<RecommendationReviewStatus, { label: string; cls: string }> = {
    pending: {
      label: 'Pending Officer Review',
      cls: 'border-slate-700 bg-slate-900 text-slate-300',
    },
    approved: {
      label: 'Approved',
      cls: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
    },
    modified: {
      label: 'Modified by Officer',
      cls: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200',
    },
    rejected: {
      label: 'Rejected',
      cls: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
    },
  };
  const { label, cls } = map[status];
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${cls}`}>
      {label}
    </span>
  );
}

export function PriorityTag({ priority }: { priority: SeverityLevel }) {
  const cls =
    priority === 'Critical'
      ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
      : priority === 'High'
        ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
        : priority === 'Medium'
          ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
          : 'border-slate-700 bg-slate-900 text-slate-300';

  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${cls}`}>
      {priority} Priority
    </span>
  );
}
