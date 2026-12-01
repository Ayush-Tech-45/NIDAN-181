import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Play,
  UploadCloud,
} from 'lucide-react';
import { MAX_CSV_FILE_SIZE_BYTES, validateFileBeforeRead } from '../../utils/csvProcessor';

interface CsvUploadZoneProps {
  isUploading: boolean;
  progressPct: number;
  uploadError: string | null;
  onFileSelected: (file: File) => void;
  onDownloadSampleCsv: () => void;
  onLoadSampleCsv: () => void;
  hasActiveDataset: boolean;
}

export function CsvUploadZone({
  isUploading,
  progressPct,
  uploadError,
  onFileSelected,
  onDownloadSampleCsv,
  onLoadSampleCsv,
  hasActiveDataset,
}: CsvUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCandidateFile = (file: File | undefined | null) => {
    setLocalError(null);
    if (!file) return;
    const validationError = validateFileBeforeRead({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (validationError) {
      setLocalError(validationError);
      return;
    }
    onFileSelected(file);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    handleCandidateFile(file);
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleCandidateFile(file);
  };

  const activeError = localError ?? uploadError;

  return (
    <section
      aria-label="CSV Data Upload"
      className="glass-surface rounded-xl border border-slate-800/80 p-5 shadow-lg shadow-black/20"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-50">
            Grievance CSV Ingestion &amp; Preprocessing
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Supports UTF-8 and UTF-8 BOM CSV files up to{' '}
            {Math.round(MAX_CSV_FILE_SIZE_BYTES / (1024 * 1024))} MB, including Hindi Devanagari text.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onDownloadSampleCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#080E1E] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            Download Synthetic Sample CSV (110 Rows)
          </button>

          <button
            type="button"
            onClick={onLoadSampleCsv}
            disabled={isUploading}
            className="inline-flex items-center gap-2 rounded-lg border border-violet-500/45 bg-violet-600/20 px-3.5 py-2 text-xs font-medium text-violet-100 transition-colors hover:bg-violet-600/35 disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Play className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            Load Demo Dataset
          </button>
        </div>
      </div>

      {/* Drag & Drop Dropzone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`mt-4 rounded-xl border border-dashed transition-colors ${
          hasActiveDataset ? 'p-5' : 'p-8'
        } ${
          isDragging
            ? 'border-cyan-400 bg-cyan-950/20'
            : 'border-slate-700/90 bg-[#080E1E]/80 hover:border-violet-500/50'
        }`}
      >
        <input
          ref={fileInputRef}
          id="nidan-csv-file-input"
          type="file"
          accept=".csv,text/csv"
          onChange={handleInputChange}
          className="sr-only"
          aria-label="Upload grievance CSV file"
        />

        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/12 text-violet-300">
              {isUploading ? (
                <FileSpreadsheet className="h-6 w-6 text-cyan-300" aria-hidden="true" />
              ) : (
                <UploadCloud className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-slate-100">
                {isDragging
                  ? 'Drop your CSV file to begin ingestion'
                  : 'Drag and drop a grievance CSV file here, or browse from disk'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Required columns: <span className="font-mono text-slate-300">complaint_id, complaint_text, department, district, submission_date, status</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-violet-500/50 bg-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-violet-500 disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <FolderOpen className="h-4 w-4" aria-hidden="true" />
            {hasActiveDataset ? 'Upload Another CSV' : 'Browse CSV File'}
          </button>
        </div>

        {/* Upload Progress Bar */}
        {isUploading && (
          <div className="mt-4 space-y-1.5" aria-live="polite">
            <div className="flex items-center justify-between text-xs text-cyan-200">
              <span>Reading and preprocessing UTF-8 CSV records...</span>
              <span className="font-mono tabular-nums">{progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Explicit Validation / Format Error Banner */}
      {activeError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/25 px-4 py-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <div>
            <p className="font-semibold text-rose-100">CSV Upload Validation Error</p>
            <p className="mt-0.5 leading-relaxed">{activeError}</p>
          </div>
        </div>
      )}
    </section>
  );
}
