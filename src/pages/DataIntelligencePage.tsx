import { useState } from 'react';
import { CsvUploadZone } from '../components/data-intelligence/CsvUploadZone';
import { DataPreviewTable } from '../components/data-intelligence/DataPreviewTable';
import { DatasetHistoryPanel } from '../components/data-intelligence/DatasetHistoryPanel';
import { DatasetSummaryCards } from '../components/data-intelligence/DatasetSummaryCards';
import { ValidationAndCleaningPanel } from '../components/data-intelligence/ValidationAndCleaningPanel';
import { EmptyState } from '../components/ui/StateViews';
import { SyntheticNoticeBanner } from '../components/ui/SyntheticNoticeBanner';
import { nidanApi } from '../services/api';
import type {
  DatasetHistoryEntry,
  IngestedDataset,
  ViewDensity,
} from '../types/nidan';
import { processCsvText } from '../utils/csvProcessor';

interface DataIntelligencePageProps {
  searchQuery: string;
  density: ViewDensity;
  activeDataset: IngestedDataset | null;
  datasetHistory: DatasetHistoryEntry[];
  onDatasetIngested: (dataset: IngestedDataset) => void;
  onSelectHistoryDataset: (id: string) => void;
  onRemoveHistoryDataset: (id: string) => void;
}

export function DataIntelligencePage({
  searchQuery,
  density,
  activeDataset,
  datasetHistory,
  onDatasetIngested,
  onSelectHistoryDataset,
  onRemoveHistoryDataset,
}: DataIntelligencePageProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileSelected = (file: File) => {
    setUploadError(null);
    setIsUploading(true);
    setProgressPct(15);

    const reader = new FileReader();

    reader.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        const pct = Math.min(85, Math.max(20, Math.round((evt.loaded / evt.total) * 85)));
        setProgressPct(pct);
      }
    };

    reader.onerror = () => {
      setIsUploading(false);
      setProgressPct(0);
      setUploadError(
        `Unable to read "${file.name}". Ensure the file is accessible and UTF-8 encoded.`
      );
    };

    reader.onload = () => {
      try {
        setProgressPct(92);
        const buffer = reader.result instanceof ArrayBuffer ? reader.result : new ArrayBuffer(0);
        const bytes = new Uint8Array(buffer);
        const hasUtf8Bom =
          bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
        const decoded = new TextDecoder('utf-8').decode(bytes);
        const rawCsv = hasUtf8Bom && !decoded.startsWith('\uFEFF') ? `\uFEFF${decoded}` : decoded;

        const dataset = processCsvText({
          rawCsv,
          fileName: file.name,
          fileSizeBytes: file.size,
        });
        setProgressPct(100);
        onDatasetIngested(dataset);
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Unable to parse CSV file.'
        );
      } finally {
        setIsUploading(false);
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const handleDownloadSampleCsv = () => {
    const link = document.createElement('a');
    link.href = '/api/data-intelligence/sample-csv';
    link.download = 'nidan181_synthetic_demo_grievances.csv';
    link.click();
  };

  const handleLoadSampleCsv = async () => {
    setUploadError(null);
    setIsUploading(true);
    setProgressPct(30);
    try {
      const csvText = await nidanApi.fetchSampleCsvText();
      setProgressPct(80);
      const byteSize = new Blob([csvText]).size;
      const dataset = processCsvText({
        rawCsv: csvText,
        fileName: 'nidan181_synthetic_demo_grievances.csv',
        fileSizeBytes: byteSize,
      });
      setProgressPct(100);
      onDatasetIngested(dataset);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to load synthetic demonstration CSV.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <SyntheticNoticeBanner
        compact
        note="Upload UTF-8 or UTF-8 BOM grievance CSV files for schema validation, Hindi/English preservation, and non-destructive cleaning. The downloadable sample CSV contains synthetic demonstration data and is not connected to the live Madhya Pradesh CM Helpline 181 database."
      />

      <CsvUploadZone
        isUploading={isUploading}
        progressPct={progressPct}
        uploadError={uploadError}
        onFileSelected={handleFileSelected}
        onDownloadSampleCsv={handleDownloadSampleCsv}
        onLoadSampleCsv={handleLoadSampleCsv}
        hasActiveDataset={activeDataset !== null}
      />

      {activeDataset ? (
        <>
          <DatasetSummaryCards dataset={activeDataset} />
          <ValidationAndCleaningPanel dataset={activeDataset} />
          <DataPreviewTable
            rows={activeDataset.rows}
            totalRows={activeDataset.analytics.totalComplaints}
            globalSearchQuery={searchQuery}
            density={density}
          />
        </>
      ) : (
        <EmptyState
          title="No grievance CSV ingested yet"
          description="Drag and drop a UTF-8 / UTF-8 BOM CSV file above, browse from your device, or load the 110-record synthetic demonstration CSV to inspect cleaning and dataset analytics."
          actionLabel="Load Synthetic Demo CSV (110 Rows)"
          onAction={handleLoadSampleCsv}
        />
      )}

      <DatasetHistoryPanel
        history={datasetHistory}
        activeDatasetId={activeDataset?.id ?? null}
        onSelectDataset={onSelectHistoryDataset}
        onDeleteDataset={onRemoveHistoryDataset}
      />
    </div>
  );
}
