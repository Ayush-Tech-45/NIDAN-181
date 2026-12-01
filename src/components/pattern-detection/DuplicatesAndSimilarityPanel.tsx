import { useMemo, useState } from 'react';
import { Copy, GitCompare, Layers, ShieldAlert } from 'lucide-react';
import type {
  DuplicateGroup,
  SemanticSimilarityPair,
  VerificationDecision,
} from '../../types/nidan';
import { EmptyState } from '../ui/StateViews';
import {
  AnalystDecisionBar,
  ExplanationCard,
  VerificationDecisionBadge,
} from './VerificationControls';

interface DuplicatesAndSimilarityPanelProps {
  duplicateGroups: DuplicateGroup[];
  recurringTextCandidates: DuplicateGroup[];
  semanticPairs: SemanticSimilarityPair[];
  globalSearchQuery: string;
  verifications: Record<string, VerificationDecision>;
  onSetVerification: (itemId: string, decision: VerificationDecision) => void;
}

type FilterMode =
  | 'all'
  | 'potential-duplicates'
  | 'duplicate-ids'
  | 'recurring-text'
  | 'related-semantic'
  | 'concept-matches';

function DuplicateOrRecurringCard({
  group,
  decision,
  onSetVerification,
}: {
  group: DuplicateGroup;
  decision: VerificationDecision;
  onSetVerification: (itemId: string, decision: VerificationDecision) => void;
}) {
  const isRecurring = group.matchType === 'Recurring Service Issue';
  const isDupId = group.matchType === 'Duplicate Complaint ID';

  return (
    <article
      className={`glass-surface rounded-xl border p-5 shadow-lg shadow-black/20 space-y-3.5 ${
        decision === 'irrelevant' ? 'border-slate-800/40 opacity-60' : 'border-slate-800/80'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/70 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="font-semibold text-cyan-300">{group.groupId}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span
              className={
                isDupId
                  ? 'text-rose-300 font-semibold'
                  : isRecurring
                    ? 'text-violet-300 font-semibold'
                    : 'text-amber-300 font-semibold'
              }
            >
              {group.matchType}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-300 tabular-nums">
              {group.averageSimilarityPct}% text similarity
            </span>
            <VerificationDecisionBadge decision={decision} />
          </div>
          <p className="mt-1 text-xs text-slate-300">{group.classificationReason}</p>
        </div>
      </div>

      {/* Recurrence & Temporal Telemetry */}
      <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-800/80 bg-[#0B1224] p-3 text-[11px] font-mono tabular-nums sm:grid-cols-5">
        <div>
          <span className="text-slate-400">Related Reports</span>
          <p className="text-slate-100 font-semibold">{1 + group.duplicates.length}</p>
        </div>
        <div>
          <span className="text-slate-400">Date Range</span>
          <p className="text-cyan-300">
            {group.firstReportedDate} → {group.latestReportedDate}
          </p>
        </div>
        <div>
          <span className="text-slate-400">Temporal Span</span>
          <p className="text-slate-200">
            {group.temporalSpanDays !== null ? `${group.temporalSpanDays} days` : 'Undated'}
          </p>
        </div>
        <div>
          <span className="text-slate-400">Reopened / Repeats</span>
          <p className="text-amber-300">
            {group.reopenedCount} reopened · {group.totalRepeatSignals} signals
          </p>
        </div>
        <div>
          <span className="text-slate-400">Locations</span>
          <p className="text-violet-300">{group.affectedLocations.length} zone(s)</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-cyan-500/25 bg-[#080E1E] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="font-semibold text-cyan-300">
              Anchor · #{group.original.rowIndex} ({group.original.complaint_id})
            </span>
            <span className="text-slate-400">{group.original.submission_date || 'No date'}</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-100 leading-relaxed">
            {group.original.complaint_text}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {group.original.department} · {group.original.district || 'Unspecified'} ·{' '}
            {group.original.location || 'No location'} · {group.original.status}
          </p>
        </div>

        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
          {group.duplicates.map((dup) => (
            <div
              key={`${dup.rowIndex}-${dup.complaint_id}`}
              className="rounded-lg border border-slate-800 bg-[#080E1E] p-3"
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-amber-300 font-semibold">
                  #{dup.rowIndex} ({dup.complaint_id})
                </span>
                <span className="text-cyan-300 tabular-nums">{dup.similarityPct}%</span>
              </div>
              <p className="mt-1 text-xs text-slate-200 leading-relaxed">{dup.complaint_text}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                {dup.district || 'Unspecified'} · {dup.location || 'No location'} ·{' '}
                {dup.submission_date || 'No date'} · {dup.matchReason}
              </p>
            </div>
          ))}
        </div>
      </div>

      <ExplanationCard explanation={group.explanation} />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
        <span className="text-[11px] text-slate-400">
          Analyst Verification (stored separately from original CSV):
        </span>
        <AnalystDecisionBar
          itemId={group.groupId}
          decision={decision}
          onSetVerification={onSetVerification}
          compact
        />
      </div>
    </article>
  );
}

export function DuplicatesAndSimilarityPanel({
  duplicateGroups,
  recurringTextCandidates,
  semanticPairs,
  globalSearchQuery,
  verifications,
  onSetVerification,
}: DuplicatesAndSimilarityPanelProps) {
  const [mode, setMode] = useState<FilterMode>('all');
  const q = globalSearchQuery.trim().toLowerCase();

  const matchesGroupQuery = (g: DuplicateGroup) => {
    if (!q) return true;
    const hay = [
      g.groupId,
      g.matchType,
      g.classificationReason,
      g.original.complaint_id,
      g.original.complaint_text,
      g.original.district,
      g.original.location,
      ...g.duplicates.map((d) => `${d.complaint_id} ${d.complaint_text} ${d.district} ${d.location}`),
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  };

  const visibleDuplicates = useMemo(() => {
    if (mode === 'recurring-text' || mode === 'related-semantic' || mode === 'concept-matches') {
      return [];
    }
    return duplicateGroups.filter((g) => {
      if (mode === 'duplicate-ids' && g.matchType !== 'Duplicate Complaint ID') return false;
      if (mode === 'potential-duplicates' && g.matchType !== 'Potential Duplicate Submission') {
        return false;
      }
      return matchesGroupQuery(g);
    });
  }, [duplicateGroups, mode, q]);

  const visibleRecurringText = useMemo(() => {
    if (
      mode === 'potential-duplicates' ||
      mode === 'duplicate-ids' ||
      mode === 'related-semantic' ||
      mode === 'concept-matches'
    ) {
      return [];
    }
    return recurringTextCandidates.filter(matchesGroupQuery);
  }, [recurringTextCandidates, mode, q]);

  const visibleSemantic = useMemo(() => {
    if (mode === 'potential-duplicates' || mode === 'duplicate-ids' || mode === 'recurring-text') {
      return [];
    }
    return semanticPairs
      .filter((p) => {
        if (mode === 'related-semantic' && p.classification !== 'Related Semantic Complaint') {
          return false;
        }
        if (
          mode === 'concept-matches' &&
          p.classification !== 'Domain Concept Match – Requires Verification'
        ) {
          return false;
        }
        if (!q) return true;
        return [
          p.pairId,
          p.classification,
          p.sourceId,
          p.sourceText,
          p.targetId,
          p.targetText,
          p.sourceDepartment,
          p.sourceDistrict,
          p.targetDistrict,
          ...p.breakdown.matchedTerms,
          ...p.breakdown.matchedConcepts,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 40);
  }, [semanticPairs, mode, q]);

  const potDupCount = duplicateGroups.filter(
    (g) => g.matchType === 'Potential Duplicate Submission'
  ).length;
  const dupIdCount = duplicateGroups.filter(
    (g) => g.matchType === 'Duplicate Complaint ID'
  ).length;
  const relatedSemCount = semanticPairs.filter(
    (p) => p.classification === 'Related Semantic Complaint'
  ).length;
  const conceptOnlyCount = semanticPairs.filter(
    (p) => p.classification === 'Domain Concept Match – Requires Verification'
  ).length;

  return (
    <div className="space-y-6">
      {/* Audit Banner & Sub-filter Toolbar */}
      <div className="glass-surface flex flex-col gap-3 rounded-xl border border-slate-800/80 px-5 py-4">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span>
            Citizen identity is unavailable in the CSV: same-text records are never claimed as
            definitive duplicates. Multi-week repeats are classified as{' '}
            <strong className="text-violet-300">Recurring Service Issues</strong>, and glossary-only
            cross-script links are flagged separately for verification.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#080E1E] p-1">
          {(
            [
              {
                id: 'all',
                label: `All (${duplicateGroups.length + recurringTextCandidates.length + semanticPairs.length})`,
              },
              { id: 'potential-duplicates', label: `Potential Duplicates (${potDupCount})` },
              { id: 'duplicate-ids', label: `Duplicate IDs (${dupIdCount})` },
              {
                id: 'recurring-text',
                label: `Recurring Text Issues (${recurringTextCandidates.length})`,
              },
              { id: 'related-semantic', label: `Related Semantic (${relatedSemCount})` },
              { id: 'concept-matches', label: `Domain Concept Matches (${conceptOnlyCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === tab.id
                  ? 'border border-violet-500/40 bg-violet-600/30 text-slate-50'
                  : 'border border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section A: Potential Duplicate Submissions & Duplicate Complaint IDs */}
      {(mode === 'all' || mode === 'potential-duplicates' || mode === 'duplicate-ids') && (
        <section aria-label="Potential duplicate submissions" className="space-y-3">
          <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-50">
            <Copy className="h-4 w-4 text-rose-400" aria-hidden="true" />
            Potential Duplicate Submissions &amp; Duplicate IDs ({visibleDuplicates.length})
          </h3>

          {visibleDuplicates.length === 0 ? (
            <EmptyState
              title="No Potential Duplicate Submissions under current proximity rules"
              description="Same-text complaints separated beyond the configured temporal duplicate window or across different locations are classified below as Recurring Service Issues."
            />
          ) : (
            <div className="space-y-4">
              {visibleDuplicates.map((group) => (
                <DuplicateOrRecurringCard
                  key={group.groupId}
                  group={group}
                  decision={verifications[group.groupId] ?? 'pending'}
                  onSetVerification={onSetVerification}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Section B: Recurring Service Issue Candidates (Repeated text across dates/locations) */}
      {(mode === 'all' || mode === 'recurring-text') && (
        <section aria-label="Recurring service issue text candidates" className="space-y-3">
          <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-50">
            <Layers className="h-4 w-4 text-violet-400" aria-hidden="true" />
            Recurring Service Issues — Repeated Reports Across Dates / Locations (
            {visibleRecurringText.length})
          </h3>

          {visibleRecurringText.length === 0 ? (
            <EmptyState
              title="No recurring repeated-text issue groups match this filter"
              description="No multi-date or multi-location repeated service issues match the current query."
            />
          ) : (
            <div className="space-y-4">
              {visibleRecurringText.map((group) => (
                <DuplicateOrRecurringCard
                  key={group.groupId}
                  group={group}
                  decision={verifications[group.groupId] ?? 'pending'}
                  onSetVerification={onSetVerification}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Section C: Related Semantic Complaints & Domain Concept Matches */}
      {(mode === 'all' || mode === 'related-semantic' || mode === 'concept-matches') && (
        <section aria-label="Multilingual semantic and domain concept matches" className="space-y-3">
          <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-50">
            <GitCompare className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Related Semantic Complaints &amp; Domain Concept Matches ({visibleSemantic.length} shown of{' '}
            {semanticPairs.length})
          </h3>

          {visibleSemantic.length === 0 ? (
            <EmptyState
              title="No semantic or domain concept pairs match this filter"
              description="Try adjusting the similarity threshold or search filter."
            />
          ) : (
            <div className="space-y-4">
              {visibleSemantic.map((pair) => {
                const decision = verifications[pair.pairId] ?? 'pending';
                const isConceptOnly =
                  pair.classification === 'Domain Concept Match – Requires Verification';
                return (
                  <article
                    key={pair.pairId}
                    className={`glass-surface rounded-xl border p-5 shadow-lg shadow-black/20 space-y-3.5 ${
                      decision === 'irrelevant'
                        ? 'border-slate-800/40 opacity-60'
                        : isConceptOnly
                          ? 'border-amber-500/35'
                          : 'border-slate-800/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span className="font-semibold text-cyan-300">{pair.pairId}</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span
                          className={
                            isConceptOnly
                              ? 'text-amber-300 font-semibold'
                              : 'text-cyan-200 font-semibold'
                          }
                        >
                          {pair.classification}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-slate-300">
                          Confidence:{' '}
                          <strong
                            className={
                              pair.breakdown.confidenceLevel === 'High'
                                ? 'text-cyan-300'
                                : pair.breakdown.confidenceLevel === 'Medium'
                                  ? 'text-violet-300'
                                  : 'text-amber-300'
                            }
                          >
                            {pair.breakdown.confidenceLevel}
                          </strong>
                        </span>
                        <VerificationDecisionBadge decision={decision} />
                      </div>
                    </div>

                    {/* Separate 4-Score Telemetry Strip */}
                    <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-800/80 bg-[#0B1224] p-3 text-xs font-mono tabular-nums sm:grid-cols-4">
                      <div>
                        <span className="text-[11px] text-slate-400">Word TF-IDF</span>
                        <p className="font-semibold text-slate-100">
                          {pair.breakdown.wordTfIdfPct}%
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400">Char 3-gram</span>
                        <p className="font-semibold text-slate-100">
                          {pair.breakdown.charNgramPct}%
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400">Domain Concept</span>
                        <p className="font-semibold text-violet-300">
                          {pair.breakdown.bilingualConceptPct}%
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400">Combined Score</span>
                        <p
                          className={`font-bold ${
                            isConceptOnly ? 'text-amber-300' : 'text-cyan-300'
                          }`}
                        >
                          {pair.breakdown.overallPct}%
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-3">
                        <p className="text-[11px] font-mono text-cyan-300">
                          #{pair.sourceRowIndex} · {pair.sourceId} · {pair.sourceLanguage} ·{' '}
                          {pair.sourceDistrict} · {pair.sourceLocation} ·{' '}
                          {pair.sourceDate || 'No date'}
                        </p>
                        <p className="mt-1 text-xs text-slate-100 leading-relaxed">
                          {pair.sourceText}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#080E1E] p-3">
                        <p className="text-[11px] font-mono text-violet-300">
                          #{pair.targetRowIndex} · {pair.targetId} · {pair.targetLanguage} ·{' '}
                          {pair.targetDistrict} · {pair.targetLocation} ·{' '}
                          {pair.targetDate || 'No date'}
                        </p>
                        <p className="mt-1 text-xs text-slate-100 leading-relaxed">
                          {pair.targetText}
                        </p>
                      </div>
                    </div>

                    <ExplanationCard explanation={pair.explanation} />

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
                      <span className="text-[11px] text-slate-400">
                        {pair.breakdown.confidenceNote}
                      </span>
                      <AnalystDecisionBar
                        itemId={pair.pairId}
                        decision={decision}
                        onSetVerification={onSetVerification}
                        compact
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
