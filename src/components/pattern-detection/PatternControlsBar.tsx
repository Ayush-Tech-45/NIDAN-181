import { RotateCcw, ShieldCheck, SlidersHorizontal, Upload } from 'lucide-react';
import type { PatternAnalysisConfig, PatternAnalysisResult } from '../../types/nidan';
import { DEFAULT_PATTERN_CONFIG } from '../../utils/patternEngine';

interface PatternControlsBarProps {
  analysis: PatternAnalysisResult;
  config: PatternAnalysisConfig;
  onChangeConfig: (next: PatternAnalysisConfig) => void;
  onUploadNewCsv: () => void;
}

export function PatternControlsBar({
  analysis,
  config,
  onChangeConfig,
  onUploadNewCsv,
}: PatternControlsBarProps) {
  const isDefault =
    config.semanticThresholdPct === DEFAULT_PATTERN_CONFIG.semanticThresholdPct &&
    config.nearDuplicateThresholdPct === DEFAULT_PATTERN_CONFIG.nearDuplicateThresholdPct &&
    config.duplicateTemporalWindowDays === DEFAULT_PATTERN_CONFIG.duplicateTemporalWindowDays &&
    config.enforceDepartmentCategoryGuard === DEFAULT_PATTERN_CONFIG.enforceDepartmentCategoryGuard;

  return (
    <section
      aria-label="Pattern detection engine controls"
      className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-50">
              Deterministic Multilingual Pattern Engine
            </h2>
            <span className="text-xs font-mono text-cyan-300">
              · {analysis.datasetName}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            Analysed{' '}
            <strong className="text-slate-200">{analysis.validRecordsCount}</strong> non-empty records
            ({analysis.totalRecordsAnalyzed} CSV rows) in{' '}
            <strong className="text-slate-200">{analysis.processingTimeMs} ms</strong> using Word
            TF-IDF, Character 3-gram Cosine &amp; Separated Bilingual Taxonomy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onChangeConfig(DEFAULT_PATTERN_CONFIG)}
            disabled={isDefault}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#080E1E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-500/50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Reset Thresholds
          </button>
          <button
            type="button"
            onClick={onUploadNewCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-600/20 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-violet-600/30"
          >
            <Upload className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            Switch / Upload CSV
          </button>
        </div>
      </div>

      {/* Configurable False-Positive Prevention, Temporal Proximity & Similarity Threshold Controls */}
      <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-800/80 bg-[#080E1E]/80 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="semantic-threshold-slider" className="font-medium text-slate-300">
              Semantic Similarity Threshold
            </label>
            <span className="font-mono font-semibold text-cyan-300 tabular-nums">
              {config.semanticThresholdPct}%
            </span>
          </div>
          <input
            id="semantic-threshold-slider"
            type="range"
            min={40}
            max={90}
            step={5}
            value={config.semanticThresholdPct}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                semanticThresholdPct: Number(e.target.value),
              })
            }
            className="mt-2.5 w-full accent-cyan-400 cursor-pointer"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Filters text-based semantic matches; glossary-only matches are flagged separately.
          </p>
        </div>

        <div className="rounded-lg border border-slate-800/80 bg-[#080E1E]/80 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="near-dup-threshold-slider" className="font-medium text-slate-300">
              Near-Exact Text Threshold
            </label>
            <span className="font-mono font-semibold text-violet-300 tabular-nums">
              {config.nearDuplicateThresholdPct}%
            </span>
          </div>
          <input
            id="near-dup-threshold-slider"
            type="range"
            min={80}
            max={98}
            step={2}
            value={config.nearDuplicateThresholdPct}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                nearDuplicateThresholdPct: Number(e.target.value),
              })
            }
            className="mt-2.5 w-full accent-violet-400 cursor-pointer"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Text match threshold used before checking location &amp; temporal proximity rules.
          </p>
        </div>

        <div className="rounded-lg border border-slate-800/80 bg-[#080E1E]/80 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="temporal-window-slider" className="font-medium text-slate-300">
              Duplicate Temporal Window
            </label>
            <span className="font-mono font-semibold text-amber-300 tabular-nums">
              {config.duplicateTemporalWindowDays}d
            </span>
          </div>
          <input
            id="temporal-window-slider"
            type="range"
            min={1}
            max={14}
            step={1}
            value={config.duplicateTemporalWindowDays}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                duplicateTemporalWindowDays: Number(e.target.value),
              })
            }
            className="mt-2.5 w-full accent-amber-400 cursor-pointer"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Same text &amp; location beyond {config.duplicateTemporalWindowDays}d is treated as a Recurring Issue.
          </p>
        </div>

        <div className="rounded-lg border border-slate-800/80 bg-[#080E1E]/80 p-3.5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                Department &amp; Category Guard
              </span>
              <p className="mt-1 text-[11px] text-slate-400">
                Prevents merging unrelated departments or district-only overlaps.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.enforceDepartmentCategoryGuard}
              aria-label="Toggle department and category guard"
              onClick={() =>
                onChangeConfig({
                  ...config,
                  enforceDepartmentCategoryGuard: !config.enforceDepartmentCategoryGuard,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                config.enforceDepartmentCategoryGuard
                  ? 'border-cyan-400/50 bg-cyan-500/30'
                  : 'border-slate-700 bg-slate-800'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  config.enforceDepartmentCategoryGuard ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          <p className="mt-2 text-[11px] font-mono text-slate-400">
            Guard: {config.enforceDepartmentCategoryGuard ? 'Active (Recommended)' : 'Relaxed'} · Non-destructive
          </p>
        </div>
      </div>
    </section>
  );
}
