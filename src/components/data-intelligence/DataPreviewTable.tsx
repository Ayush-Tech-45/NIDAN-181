import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  Search,
  X,
} from 'lucide-react';
import type { CanonicalGrievanceRow, ViewDensity } from '../../types/nidan';
import {
  filterPreviewRows,
  sortPreviewRows,
  type PreviewSortKey,
} from '../../utils/csvProcessor';
import { EmptyState } from '../ui/StateViews';

interface DataPreviewTableProps {
  rows: CanonicalGrievanceRow[];
  totalRows: number;
  globalSearchQuery: string;
  density: ViewDensity;
}

const PREVIEW_LIMIT = 20;

export function DataPreviewTable({
  rows,
  totalRows,
  globalSearchQuery,
  density,
}: DataPreviewTableProps) {
  const [tableSearch, setTableSearch] = useState('');
  const [sortKey, setSortKey] = useState<PreviewSortKey>('rowIndex');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [inspectedRow, setInspectedRow] = useState<CanonicalGrievanceRow | null>(null);

  const effectiveQuery = (tableSearch || globalSearchQuery).trim();

  const filtered = useMemo(
    () => filterPreviewRows(rows, effectiveQuery),
    [rows, effectiveQuery]
  );

  const sorted = useMemo(
    () => sortPreviewRows(filtered, sortKey, sortDir),
    [filtered, sortKey, sortDir]
  );

  const previewRows = useMemo(() => sorted.slice(0, PREVIEW_LIMIT), [sorted]);

  const handleSort = (key: PreviewSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const renderSortIcon = (key: PreviewSortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
    );
  };

  const rowPad = density === 'compact' ? 'py-2' : 'py-3';

  return (
    <section
      aria-label="Uploaded dataset preview"
      className="glass-surface overflow-hidden rounded-xl border border-slate-800/80 shadow-lg shadow-black/20"
    >
      {/* Header & Search */}
      <div className="flex flex-col gap-3 border-b border-slate-800/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-50">
            Data Preview (First {PREVIEW_LIMIT} Records)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
            Showing <strong className="text-slate-200">{previewRows.length}</strong> of{' '}
            <strong className="text-slate-200">{filtered.length}</strong> matching records
            {filtered.length !== totalRows && ` (${totalRows} total in CSV)`}
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <label htmlFor="preview-table-search" className="sr-only">
            Search uploaded grievance rows
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="preview-table-search"
            type="search"
            value={tableSearch}
            onChange={(e) => setTableSearch(e.target.value)}
            placeholder="Search ID, Hindi/English text, district..."
            className="w-full rounded-lg border border-slate-800 bg-[#080E1E] py-2 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
          />
          {tableSearch && (
            <button
              type="button"
              onClick={() => setTableSearch('')}
              aria-label="Clear preview search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {previewRows.length === 0 ? (
        <div className="p-6">
          <EmptyState
            title="No uploaded records match your search"
            description="Adjust or clear your search query to inspect the uploaded CSV records."
            actionLabel={tableSearch ? 'Clear Table Search' : undefined}
            onAction={tableSearch ? () => setTableSearch('') : undefined}
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/80 bg-[#080E1E]/85 text-slate-400">
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('rowIndex')}
                    className="inline-flex items-center gap-1 hover:text-slate-100 whitespace-nowrap"
                  >
                    Row {renderSortIcon('rowIndex')}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('complaint_id')}
                    className="inline-flex items-center gap-1 hover:text-slate-100 whitespace-nowrap"
                  >
                    ID {renderSortIcon('complaint_id')}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium">Complaint Text</th>
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('department')}
                    className="inline-flex items-center gap-1 hover:text-slate-100 whitespace-nowrap"
                  >
                    Department {renderSortIcon('department')}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('district')}
                    className="inline-flex items-center gap-1 hover:text-slate-100 whitespace-nowrap"
                  >
                    District {renderSortIcon('district')}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('submission_date')}
                    className="inline-flex items-center gap-1 hover:text-slate-100 whitespace-nowrap"
                  >
                    Date {renderSortIcon('submission_date')}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-100 whitespace-nowrap"
                  >
                    Status {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('repeat_count')}
                    className="inline-flex items-center gap-1 hover:text-slate-100 whitespace-nowrap"
                  >
                    Repeats {renderSortIcon('repeat_count')}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('detectedLanguage')}
                    className="inline-flex items-center gap-1 hover:text-slate-100 whitespace-nowrap"
                  >
                    Language {renderSortIcon('detectedLanguage')}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {previewRows.map((row) => (
                <tr
                  key={`${row.rowIndex}-${row.complaint_id}`}
                  className={`transition-colors hover:bg-slate-800/30 ${
                    row.isEmptyRow ? 'bg-amber-950/15' : ''
                  }`}
                >
                  <td className={`px-2 ${rowPad} font-mono text-slate-400 tabular-nums`}>
                    #{row.rowIndex}
                  </td>
                  <td className={`px-2 ${rowPad} font-mono whitespace-nowrap`}>
                    <span className={row.isDuplicateId ? 'text-rose-300 font-semibold' : 'text-cyan-300'}>
                      {row.complaint_id || '—'}
                    </span>
                    {row.isDuplicateId && (
                      <span className="ml-1 text-[10px] text-rose-400">(Dup)</span>
                    )}
                  </td>
                  <td className={`px-2 ${rowPad} max-w-[175px]`}>
                    <p className="text-slate-100 truncate">
                      {row.complaint_text || (
                        <span className="italic text-amber-300">Empty record</span>
                      )}
                    </p>
                    {row.issues.length > 0 && (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-300 truncate">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {row.issues.join(' · ')}
                      </p>
                    )}
                  </td>
                  <td className={`px-2 ${rowPad} text-slate-300 max-w-[105px] truncate`}>
                    {row.department || '—'}
                  </td>
                  <td className={`px-2 ${rowPad} text-slate-300 whitespace-nowrap`}>
                    {row.district || '—'}
                  </td>
                  <td className={`px-2 ${rowPad} font-mono text-slate-300 tabular-nums whitespace-nowrap`}>
                    {row.submission_date || '—'}
                  </td>
                  <td className={`px-2 ${rowPad} whitespace-nowrap`}>
                    <span className="text-slate-200">{row.status || '—'}</span>
                    {row.is_reopened && row.status.toLowerCase() !== 'reopened' && (
                      <span className="ml-1 text-[11px] text-amber-300">· Reopened</span>
                    )}
                  </td>
                  <td className={`px-2 ${rowPad} text-right font-mono tabular-nums text-slate-200`}>
                    {row.repeat_count !== null ? `${row.repeat_count}x` : '—'}
                  </td>
                  <td className={`px-2 ${rowPad} whitespace-nowrap text-violet-200`}>
                    {row.detectedLanguage === 'Mixed (Hindi/English)' ? 'Mixed' : row.detectedLanguage}
                  </td>
                  <td className={`px-2 ${rowPad} text-right`}>
                    <button
                      type="button"
                      onClick={() => setInspectedRow(row)}
                      aria-label={`Inspect row ${row.rowIndex} ${row.complaint_id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/70 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-violet-500/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <Eye className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Row Detail Drawer */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Row ${inspectedRow.rowIndex} details`}
        >
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-slate-800 bg-[#080E1E] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="font-mono text-xs text-cyan-300">
                  Row #{inspectedRow.rowIndex} · {inspectedRow.complaint_id || 'Missing ID'}
                </p>
                <h3 className="mt-1 font-display text-base font-bold text-slate-50">
                  Preprocessed Grievance Record
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRow(null)}
                aria-label="Close record drawer"
                className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-xs">
              <div>
                <span className="font-semibold text-slate-400">
                  Preserved Complaint Text ({inspectedRow.detectedLanguage})
                </span>
                <p className="mt-1.5 rounded-xl border border-slate-800 bg-[#0B1224] p-4 text-sm leading-relaxed text-slate-100">
                  {inspectedRow.complaint_text || 'Empty complaint text'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#0B1224] p-4">
                <div>
                  <span className="text-slate-400">Category</span>
                  <p className="mt-0.5 text-slate-100">{inspectedRow.category || '—'}</p>
                </div>
                <div>
                  <span className="text-slate-400">Department</span>
                  <p className="mt-0.5 text-slate-100">{inspectedRow.department || '—'}</p>
                </div>
                <div>
                  <span className="text-slate-400">District &amp; Location</span>
                  <p className="mt-0.5 text-slate-100">
                    {inspectedRow.district || '—'} · {inspectedRow.location || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Status &amp; Reopened</span>
                  <p className="mt-0.5 text-slate-100">
                    {inspectedRow.status || '—'} ·{' '}
                    {inspectedRow.is_reopened === null
                      ? 'Unset'
                      : inspectedRow.is_reopened
                        ? 'Reopened (true)'
                        : 'Not reopened'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Submission Date</span>
                  <p className="mt-0.5 font-mono text-slate-100">
                    {inspectedRow.submission_date || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Resolution Date</span>
                  <p className="mt-0.5 font-mono text-slate-100">
                    {inspectedRow.resolution_date || '—'}
                  </p>
                </div>
              </div>

              {inspectedRow.issues.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-4">
                  <p className="font-semibold text-amber-200">Cleaning &amp; Validation Notes</p>
                  <ul className="mt-1.5 list-disc pl-4 space-y-1 text-amber-100/90">
                    {inspectedRow.issues.map((issue, idx) => (
                      <li key={idx}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
