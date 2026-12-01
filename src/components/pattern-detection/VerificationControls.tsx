import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  GitCompare,
  Layers,
  ThumbsDown,
} from 'lucide-react';
import type { RelationshipExplanation, VerificationDecision } from '../../types/nidan';

interface AnalystDecisionBarProps {
  itemId: string;
  decision: VerificationDecision;
  onSetVerification: (itemId: string, decision: VerificationDecision) => void;
  compact?: boolean;
}

const DECISION_OPTIONS: Array<{
  value: Exclude<VerificationDecision, 'pending'>;
  label: string;
  shortLabel: string;
  activeClass: string;
  hoverClass: string;
  Icon: typeof Copy;
}> = [
  {
    value: 'potential_duplicate',
    label: 'Potential Duplicate',
    shortLabel: 'Potential Duplicate',
    activeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-200',
    hoverClass: 'hover:border-rose-500/40',
    Icon: Copy,
  },
  {
    value: 'recurring_issue',
    label: 'Recurring Issue',
    shortLabel: 'Recurring Issue',
    activeClass: 'border-violet-400/50 bg-violet-500/25 text-violet-100',
    hoverClass: 'hover:border-violet-500/40',
    Icon: Layers,
  },
  {
    value: 'related_semantic',
    label: 'Related Semantic Complaint',
    shortLabel: 'Related Semantic',
    activeClass: 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
    hoverClass: 'hover:border-cyan-500/40',
    Icon: GitCompare,
  },
  {
    value: 'irrelevant',
    label: 'Irrelevant Match',
    shortLabel: 'Irrelevant Match',
    activeClass: 'border-slate-500/60 bg-slate-700/40 text-slate-200',
    hoverClass: 'hover:border-slate-500/50',
    Icon: ThumbsDown,
  },
];

export function AnalystDecisionBar({
  itemId,
  decision,
  onSetVerification,
  compact = false,
}: AnalystDecisionBarProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label={`Analyst verification decisions for ${itemId}`}
    >
      {DECISION_OPTIONS.map(({ value, label, shortLabel, activeClass, hoverClass, Icon }) => {
        const isActive = decision === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={isActive}
            aria-label={`${itemId}: mark as ${label}`}
            onClick={() => onSetVerification(itemId, isActive ? 'pending' : value)}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              isActive
                ? activeClass
                : `border-slate-700/80 bg-slate-900/75 text-slate-300 ${hoverClass}`
            }`}
          >
            <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{compact ? shortLabel : label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function VerificationDecisionBadge({ decision }: { decision: VerificationDecision }) {
  if (decision === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 text-amber-300">
        · <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Needs Verification
      </span>
    );
  }

  if (decision === 'potential_duplicate') {
    return (
      <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
        · <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Analyst: Potential Duplicate
      </span>
    );
  }

  if (decision === 'recurring_issue') {
    return (
      <span className="inline-flex items-center gap-1 text-violet-300 font-semibold">
        · <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Analyst: Recurring Issue
      </span>
    );
  }

  if (decision === 'related_semantic') {
    return (
      <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
        · <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Analyst: Related Semantic
      </span>
    );
  }

  return <span className="text-slate-400">· Analyst: Irrelevant Match</span>;
}

export function ExplanationCard({ explanation }: { explanation: RelationshipExplanation }) {
  return (
    <div className="rounded-lg border border-slate-800/80 bg-[#080E1E]/85 p-3 text-[11px] text-slate-300 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-slate-200">Explainability Audit</span>
        <span className="font-mono text-cyan-300">{explanation.matchingBasis}</span>
      </div>
      <p>
        <span className="text-slate-400">Matched because: </span>
        <span className="text-slate-200">{explanation.matchedBecause}</span>
      </p>
      <p>
        <span className="text-slate-400">Algorithm score: </span>
        <span className="font-mono text-violet-200">{explanation.algorithmContribution}</span>
      </p>
      <p>
        <span className="text-slate-400">Temporal &amp; Geo checks: </span>
        <span className="text-slate-200">
          {explanation.temporalCondition} {explanation.geographicCondition}
        </span>
      </p>
      <p className="text-amber-200/90">
        <span className="font-semibold">Verification note: </span>
        {explanation.verificationReason}
      </p>
    </div>
  );
}
