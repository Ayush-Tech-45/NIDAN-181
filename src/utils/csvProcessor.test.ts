import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectComplaintLanguage,
  filterPreviewRows,
  isValidCalendarDate,
  processCsvText,
  sortPreviewRows,
  validateFileBeforeRead,
} from './csvProcessor';
import { generateSyntheticSampleCsv } from '../../server/data/syntheticCsvGenerator';

test('processCsvText parses UTF-8 BOM CSV with Hindi Devanagari text and normalizes whitespace', () => {
  const csv = [
    '\uFEFFcomplaint_id,complaint_text,category,department,district,location,submission_date,resolution_date,status,is_reopened,repeat_count',
    'SYN-001,"  वार्ड 14 में   पानी नहीं आ रहा है, कृपया जांच करें  ",Water Supply,Public Health Engineering,Indore,Ward 14,2026-11-10,,Open,false,2',
    'SYN-002,"Feeder tripping every evening",Power Outage,Energy & Power Distribution,Bhopal,Zone 2,2026-11-12,2026-11-15,Closed,false,1',
  ].join('\n');

  const result = processCsvText({
    rawCsv: csv,
    fileName: 'synthetic_demo_hindi.csv',
    fileSizeBytes: Buffer.byteLength(csv, 'utf8'),
  });

  assert.equal(result.encodingDetected, 'UTF-8 BOM');
  assert.equal(result.validation.isSchemaValid, true);
  assert.equal(result.rows.length, 2);
  assert.equal(
    result.rows[0].complaint_text,
    'वार्ड 14 में पानी नहीं आ रहा है, कृपया जांच करें'
  );
  assert.equal(result.rows[0].detectedLanguage, 'Hindi');
  assert.equal(result.rows[1].detectedLanguage, 'English');
  assert.ok(result.cleaning.whitespaceNormalizedFields >= 1);
  assert.equal(result.analytics.uniqueDistricts, 2);
  assert.equal(result.analytics.openComplaints, 1);
  assert.equal(result.analytics.closedComplaints, 1);
});

test('processCsvText detects missing required columns, duplicate IDs, empty rows, and invalid dates without discarding rows', () => {
  const csv = [
    'complaint_id,complaint_text,department,district,submission_date,status,is_reopened',
    'ID-1,Power voltage drop,Energy,Ujjain,2026-11-01,Open,false',
    'ID-1,Duplicate ID test,Energy,Ujjain,2026-99-40,Reopened,true',
    ',,,,,,',
  ].join('\n');

  const result = processCsvText({
    rawCsv: csv,
    fileName: 'edge_cases.csv',
    fileSizeBytes: 512,
  });

  assert.equal(result.rows.length, 3, 'Never silently discard uploaded records');
  assert.equal(result.cleaning.emptyRowsDetected, 1);
  assert.equal(result.cleaning.duplicateIdCount, 2);
  assert.deepEqual(result.cleaning.duplicateIds, ['ID-1']);
  assert.equal(result.cleaning.invalidDateCount, 1);
  assert.equal(result.analytics.reopenedComplaints, 1);
  assert.equal(result.validation.isSchemaValid, true);
  assert.ok(result.validation.missingOptionalColumns.includes('repeat_count'));

  const missingHeaderCsv = 'complaint_id,complaint_text\nID-9,Sample complaint';
  const missingSchema = processCsvText({
    rawCsv: missingHeaderCsv,
    fileName: 'incomplete.csv',
    fileSizeBytes: 100,
  });
  assert.equal(missingSchema.validation.isSchemaValid, false);
  assert.ok(missingSchema.validation.missingRequiredColumns.includes('department'));
});

test('detectComplaintLanguage and isValidCalendarDate handle edge cases accurately', () => {
  assert.equal(detectComplaintLanguage('पानी की समस्या वार्ड 12'), 'Hindi');
  assert.equal(detectComplaintLanguage('Streetlight outage near depot'), 'English');
  assert.equal(detectComplaintLanguage('वार्ड 5 में Water supply problem'), 'Mixed (Hindi/English)');
  assert.equal(detectComplaintLanguage('   '), 'Unknown');

  assert.equal(isValidCalendarDate('2026-11-30'), true);
  assert.equal(isValidCalendarDate('25/11/2026'), true);
  assert.equal(isValidCalendarDate('2026-02-30'), false);
  assert.equal(isValidCalendarDate('not-a-date'), false);
});

test('validateFileBeforeRead rejects non-csv and oversized files', () => {
  assert.ok(validateFileBeforeRead({ name: 'notes.txt', size: 200, type: 'text/plain' }) !== null);
  assert.ok(validateFileBeforeRead({ name: 'empty.csv', size: 0, type: 'text/csv' }) !== null);
  assert.ok(
    validateFileBeforeRead({ name: 'huge.csv', size: 12 * 1024 * 1024, type: 'text/csv' }) !== null
  );
  assert.equal(validateFileBeforeRead({ name: 'valid.csv', size: 1024, type: 'text/csv' }), null);
});

test('generateSyntheticSampleCsv produces >= 100 realistic Hindi and English records that parse cleanly', () => {
  const sampleCsv = generateSyntheticSampleCsv();
  const parsed = processCsvText({
    rawCsv: sampleCsv,
    fileName: 'nidan181_synthetic_demo_grievances.csv',
    fileSizeBytes: Buffer.byteLength(sampleCsv, 'utf8'),
  });

  assert.equal(parsed.encodingDetected, 'UTF-8 BOM');
  assert.ok(parsed.analytics.totalComplaints >= 100);
  assert.equal(parsed.analytics.totalComplaints, 110);
  assert.ok(parsed.analytics.languageBreakdown.hindi >= 30);
  assert.ok(parsed.analytics.languageBreakdown.english >= 20);
  assert.ok(parsed.analytics.uniqueDistricts >= 10);
  assert.ok(parsed.analytics.departmentsRepresented >= 6);
  assert.ok(parsed.analytics.reopenedComplaints >= 10);
  assert.ok(parsed.cleaning.duplicateIdCount >= 4);
  assert.equal(parsed.cleaning.emptyRowsDetected, 1);

  const hindiMatches = filterPreviewRows(parsed.rows, 'पेयजल');
  assert.ok(hindiMatches.length >= 1);

  const sortedByRepeats = sortPreviewRows(parsed.rows, 'repeat_count', 'desc');
  assert.ok((sortedByRepeats[0].repeat_count ?? 0) >= 2);
});
