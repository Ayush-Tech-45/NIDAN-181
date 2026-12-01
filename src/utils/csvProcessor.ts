import type {
  CanonicalColumnName,
  CanonicalGrievanceRow,
  CleaningOperationSummary,
  ColumnValidationReport,
  DatasetAnalyticsSummary,
  DetectedLanguage,
  IngestedDataset,
} from '../types/nidan';

export const REQUIRED_COLUMNS: CanonicalColumnName[] = [
  'complaint_id',
  'complaint_text',
  'department',
  'district',
  'submission_date',
  'status',
];

export const OPTIONAL_COLUMNS: CanonicalColumnName[] = [
  'category',
  'location',
  'resolution_date',
  'is_reopened',
  'repeat_count',
];

export const ALL_CANONICAL_COLUMNS: CanonicalColumnName[] = [
  ...REQUIRED_COLUMNS,
  ...OPTIONAL_COLUMNS,
];

export const MAX_CSV_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export type PreviewSortKey =
  | 'rowIndex'
  | 'complaint_id'
  | 'department'
  | 'district'
  | 'submission_date'
  | 'status'
  | 'repeat_count'
  | 'detectedLanguage';

export function normalizeHeaderName(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

export function normalizeCellWhitespace(raw: string): {
  value: string;
  changed: boolean;
} {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  return {
    value: normalized,
    changed: normalized !== raw,
  };
}

export function detectComplaintLanguage(text: string): DetectedLanguage {
  const trimmed = text.trim();
  if (!trimmed) {
    return 'Unknown';
  }
  const hasDevanagari = /[\u0900-\u097F]/.test(trimmed);
  const hasLatin = /[A-Za-z]/.test(trimmed);

  if (hasDevanagari && hasLatin) {
    return 'Mixed (Hindi/English)';
  }
  if (hasDevanagari) {
    return 'Hindi';
  }
  if (hasLatin) {
    return 'English';
  }
  return 'Unknown';
}

export function isValidCalendarDate(raw: string): boolean {
  const value = raw.trim();
  if (!value) {
    return true; // Missing is handled separately by missing field reporting
  }

  let year: number;
  let month: number;
  let day: number;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const slashMatch = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(value);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (slashMatch) {
    day = Number(slashMatch[1]);
    month = Number(slashMatch[2]);
    year = Number(slashMatch[3]);
  } else {
    return false;
  }

  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function parseBooleanFlag(raw: string): boolean | null {
  const val = raw.trim().toLowerCase();
  if (!val) return null;
  if (['true', 'yes', '1', 'y', 'reopened'].includes(val)) return true;
  if (['false', 'no', '0', 'n'].includes(val)) return false;
  return null;
}

export function parseRepeatCount(raw: string): number | null {
  const val = raw.trim();
  if (!val) return null;
  if (!/^\d+$/.test(val)) return null;
  const n = Number(val);
  return Number.isSafeInteger(n) ? n : null;
}

/**
 * RFC-4180 compliant CSV parser supporting UTF-8, UTF-8 BOM, quoted fields,
 * escaped quotes (""), embedded newlines inside quotes, and CRLF/LF endings.
 */
export function parseCsvMatrix(rawInput: string): {
  encodingDetected: 'UTF-8' | 'UTF-8 BOM';
  rows: string[][];
} {
  const hasBom = rawInput.startsWith('\uFEFF');
  const content = hasBom ? rawInput.slice(1) : rawInput;

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];

    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (content[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  // Push trailing row only if there is leftover content or open fields on the last line
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return {
    encodingDetected: hasBom ? 'UTF-8 BOM' : 'UTF-8',
    rows,
  };
}

export function validateFileBeforeRead(file: {
  name: string;
  size: number;
  type?: string;
}): string | null {
  const lowerName = file.name.toLowerCase();
  const isCsvExt = lowerName.endsWith('.csv');
  const isAllowedMime =
    !file.type ||
    file.type === 'text/csv' ||
    file.type === 'application/vnd.ms-excel' ||
    file.type === 'text/plain' ||
    file.type === 'application/csv';

  if (!isCsvExt || !isAllowedMime) {
    return `Unsupported file format "${file.name}". Please upload a valid .csv file encoded in UTF-8 or UTF-8 BOM.`;
  }

  if (file.size === 0) {
    return `File "${file.name}" is empty (0 bytes).`;
  }

  if (file.size > MAX_CSV_FILE_SIZE_BYTES) {
    return `File "${file.name}" exceeds the 10 MB upload limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`;
  }

  return null;
}

function createEmptyMissingStats(): Record<CanonicalColumnName, number> {
  return {
    complaint_id: 0,
    complaint_text: 0,
    category: 0,
    department: 0,
    district: 0,
    location: 0,
    submission_date: 0,
    resolution_date: 0,
    status: 0,
    is_reopened: 0,
    repeat_count: 0,
  };
}

export function processCsvText(params: {
  rawCsv: string;
  fileName: string;
  fileSizeBytes: number;
  id?: string;
  uploadedAt?: string;
}): IngestedDataset {
  const { encodingDetected, rows: matrix } = parseCsvMatrix(params.rawCsv);

  if (matrix.length === 0) {
    throw new Error('The uploaded CSV contains no header row or data records.');
  }

  const rawHeaders = matrix[0];
  const normalizedHeaders = rawHeaders.map(normalizeHeaderName);

  const canonicalSet = new Set<string>(ALL_CANONICAL_COLUMNS);
  const headerIndexMap = new Map<CanonicalColumnName, number>();
  const extraColumns: string[] = [];

  normalizedHeaders.forEach((headerName, idx) => {
    if (!headerName) return;
    if (canonicalSet.has(headerName)) {
      if (!headerIndexMap.has(headerName as CanonicalColumnName)) {
        headerIndexMap.set(headerName as CanonicalColumnName, idx);
      }
    } else {
      extraColumns.push(rawHeaders[idx].trim() || `column_${idx + 1}`);
    }
  });

  const presentColumns = ALL_CANONICAL_COLUMNS.filter((col) => headerIndexMap.has(col));
  const missingRequiredColumns = REQUIRED_COLUMNS.filter((col) => !headerIndexMap.has(col));
  const missingOptionalColumns = OPTIONAL_COLUMNS.filter((col) => !headerIndexMap.has(col));
  const isSchemaValid = missingRequiredColumns.length === 0;

  const validationMessages: string[] = [];
  if (missingRequiredColumns.length > 0) {
    validationMessages.push(
      `Missing required columns: ${missingRequiredColumns.join(', ')}. Required schema fields must be present for complete ingestion.`
    );
  } else {
    validationMessages.push('All required schema columns are present.');
  }
  if (missingOptionalColumns.length > 0) {
    validationMessages.push(
      `Optional columns not found in header: ${missingOptionalColumns.join(', ')}. Missing optional fields will be tracked in quality stats.`
    );
  }
  if (extraColumns.length > 0) {
    validationMessages.push(
      `Additional non-schema columns detected and ignored during canonical mapping: ${extraColumns.join(', ')}.`
    );
  }

  const validation: ColumnValidationReport = {
    presentColumns,
    missingRequiredColumns,
    missingOptionalColumns,
    extraColumns,
    isSchemaValid,
    messages: validationMessages,
  };

  const dataRows = matrix.slice(1);
  let whitespaceNormalizedFields = 0;
  let emptyRowsDetected = 0;
  let invalidDateCount = 0;
  const missingFieldStats = createEmptyMissingStats();
  const idOccurrences = new Map<string, number>();

  const parsedRows: CanonicalGrievanceRow[] = dataRows.map((rawRow, idx) => {
    const getCell = (col: CanonicalColumnName): string => {
      const colIdx = headerIndexMap.get(col);
      if (colIdx === undefined) return '';
      const rawVal = rawRow[colIdx] ?? '';
      const { value, changed } = normalizeCellWhitespace(rawVal);
      if (changed) {
        whitespaceNormalizedFields += 1;
      }
      return value;
    };

    const complaint_id = getCell('complaint_id');
    const complaint_text = getCell('complaint_text');
    const category = getCell('category');
    const department = getCell('department');
    const district = getCell('district');
    const location = getCell('location');
    const submission_date = getCell('submission_date');
    const resolution_date = getCell('resolution_date');
    const status = getCell('status');
    const is_reopened_raw = getCell('is_reopened');
    const repeat_count_raw = getCell('repeat_count');

    const allCanonicalValues = [
      complaint_id,
      complaint_text,
      category,
      department,
      district,
      location,
      submission_date,
      resolution_date,
      status,
      is_reopened_raw,
      repeat_count_raw,
    ];

    const isEmptyRow = allCanonicalValues.every((v) => v === '');
    const issues: string[] = [];

    if (isEmptyRow) {
      emptyRowsDetected += 1;
      issues.push('Empty CSV row preserved for audit');
    } else {
      for (const col of ALL_CANONICAL_COLUMNS) {
        const valMap: Record<CanonicalColumnName, string> = {
          complaint_id,
          complaint_text,
          category,
          department,
          district,
          location,
          submission_date,
          resolution_date,
          status,
          is_reopened: is_reopened_raw,
          repeat_count: repeat_count_raw,
        };
        if (valMap[col] === '') {
          missingFieldStats[col] += 1;
        }
      }

      for (const reqCol of REQUIRED_COLUMNS) {
        const valMap: Record<CanonicalColumnName, string> = {
          complaint_id,
          complaint_text,
          category,
          department,
          district,
          location,
          submission_date,
          resolution_date,
          status,
          is_reopened: is_reopened_raw,
          repeat_count: repeat_count_raw,
        };
        if (headerIndexMap.has(reqCol) && valMap[reqCol] === '') {
          issues.push(`Missing ${reqCol}`);
        }
      }

      if (submission_date && !isValidCalendarDate(submission_date)) {
        invalidDateCount += 1;
        issues.push('Invalid submission_date format');
      }
      if (resolution_date && !isValidCalendarDate(resolution_date)) {
        invalidDateCount += 1;
        issues.push('Invalid resolution_date format');
      }
    }

    const normalizedIdKey = complaint_id.toLowerCase();
    if (normalizedIdKey) {
      idOccurrences.set(normalizedIdKey, (idOccurrences.get(normalizedIdKey) ?? 0) + 1);
    }

    const is_reopened = parseBooleanFlag(is_reopened_raw);
    if (is_reopened_raw && is_reopened === null) {
      issues.push('Invalid is_reopened value');
    }

    const repeat_count = parseRepeatCount(repeat_count_raw);
    if (repeat_count_raw && repeat_count === null) {
      issues.push('Invalid repeat_count value');
    }

    return {
      rowIndex: idx + 1,
      complaint_id,
      complaint_text,
      category,
      department,
      district,
      location,
      submission_date,
      resolution_date,
      status,
      is_reopened,
      is_reopened_raw,
      repeat_count,
      repeat_count_raw,
      detectedLanguage: detectComplaintLanguage(complaint_text),
      issues,
      isDuplicateId: false,
      isEmptyRow,
    };
  });

  // Pass 2: flag duplicate complaint IDs across non-empty IDs
  const duplicateIdSet = new Set<string>();
  const duplicateDisplayIds = new Set<string>();
  let duplicateIdCount = 0;

  for (const [idKey, count] of idOccurrences.entries()) {
    if (count > 1) {
      duplicateIdSet.add(idKey);
    }
  }

  for (const row of parsedRows) {
    const key = row.complaint_id.toLowerCase();
    if (key && duplicateIdSet.has(key)) {
      row.isDuplicateId = true;
      row.issues.push('Duplicate complaint_id');
      duplicateDisplayIds.add(row.complaint_id);
      duplicateIdCount += 1;
    }
  }

  const totalMissingCells = Object.values(missingFieldStats).reduce((acc, n) => acc + n, 0);
  const validRecordCount = parsedRows.length - emptyRowsDetected;
  const totalCellsEvaluated = validRecordCount * ALL_CANONICAL_COLUMNS.length;
  const missingDataPct =
    totalCellsEvaluated > 0
      ? Math.round((totalMissingCells / totalCellsEvaluated) * 1000) / 10
      : 0;

  const districtSet = new Set<string>();
  const deptSet = new Set<string>();
  let openComplaints = 0;
  let closedComplaints = 0;
  let reopenedComplaints = 0;
  const languageBreakdown = {
    hindi: 0,
    english: 0,
    mixed: 0,
    unknown: 0,
  };

  for (const row of parsedRows) {
    if (row.isEmptyRow) continue;
    if (row.district) districtSet.add(row.district);
    if (row.department) deptSet.add(row.department);

    const statusLower = row.status.toLowerCase();
    const isClosed =
      statusLower.includes('closed') ||
      statusLower.includes('resolved') ||
      statusLower.includes('disposed');

    if (isClosed) {
      closedComplaints += 1;
    } else if (row.status) {
      openComplaints += 1;
    }

    if (row.is_reopened === true || statusLower.includes('reopen')) {
      reopenedComplaints += 1;
    }

    if (row.detectedLanguage === 'Hindi') languageBreakdown.hindi += 1;
    else if (row.detectedLanguage === 'English') languageBreakdown.english += 1;
    else if (row.detectedLanguage === 'Mixed (Hindi/English)') languageBreakdown.mixed += 1;
    else languageBreakdown.unknown += 1;
  }

  const cleaning: CleaningOperationSummary = {
    whitespaceNormalizedFields,
    emptyRowsDetected,
    duplicateIdCount,
    duplicateIds: Array.from(duplicateDisplayIds),
    invalidDateCount,
    missingFieldStats,
    totalMissingCells,
    totalCellsEvaluated,
  };

  const analytics: DatasetAnalyticsSummary = {
    totalComplaints: parsedRows.length,
    validRecordCount,
    uniqueDistricts: districtSet.size,
    districtList: Array.from(districtSet).sort(),
    departmentsRepresented: deptSet.size,
    departmentList: Array.from(deptSet).sort(),
    openComplaints,
    closedComplaints,
    reopenedComplaints,
    missingDataPct,
    languageBreakdown,
  };

  const isSyntheticDemo =
    params.fileName.toLowerCase().includes('synthetic') ||
    params.fileName.toLowerCase().includes('demo') ||
    parsedRows.some((r) => r.complaint_id.startsWith('SYN-181-'));

  return {
    id: params.id ?? `ds-${Date.now()}`,
    fileName: params.fileName,
    fileSizeBytes: params.fileSizeBytes,
    encodingDetected,
    uploadedAt: params.uploadedAt ?? new Date().toISOString(),
    isSyntheticDemo,
    rows: parsedRows,
    validation,
    cleaning,
    analytics,
  };
}

export function filterPreviewRows(
  rows: CanonicalGrievanceRow[],
  query: string
): CanonicalGrievanceRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;

  return rows.filter((row) =>
    [
      row.complaint_id,
      row.complaint_text,
      row.category,
      row.department,
      row.district,
      row.location,
      row.status,
      row.detectedLanguage,
    ]
      .join(' ')
      .toLowerCase()
      .includes(q)
  );
}

export function sortPreviewRows(
  rows: CanonicalGrievanceRow[],
  sortKey: PreviewSortKey,
  direction: 'asc' | 'desc'
): CanonicalGrievanceRow[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sortKey === 'rowIndex') {
      return (a.rowIndex - b.rowIndex) * factor;
    }
    if (sortKey === 'repeat_count') {
      return ((a.repeat_count ?? -1) - (b.repeat_count ?? -1)) * factor;
    }
    const valA = String(a[sortKey] ?? '').toLowerCase();
    const valB = String(b[sortKey] ?? '').toLowerCase();
    return valA.localeCompare(valB, 'en') * factor;
  });
}
