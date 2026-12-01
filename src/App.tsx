import { useEffect, useMemo, useState } from 'react';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { DataIntelligencePage } from './pages/DataIntelligencePage';
import { GeographicIntelligencePage } from './pages/GeographicIntelligencePage';
import { OverviewPage } from './pages/OverviewPage';
import { PatternDetectionPage } from './pages/PatternDetectionPage';
import { PreventiveActionTrackerPage } from './pages/PreventiveActionTrackerPage';
import { ReportsInsightsPage } from './pages/ReportsInsightsPage';
import { RootCauseIntelligencePage } from './pages/RootCauseIntelligencePage';
import { SettingsPage } from './pages/SettingsPage';
import { nidanApi } from './services/api';
import type {
  DatasetHistoryEntry,
  IngestedDataset,
  NavPageId,
  SystemNotification,
  ViewDensity,
} from './types/nidan';

const SESSION_DATASETS_KEY = 'nidan181_ingested_datasets_v1';
const SESSION_ACTIVE_ID_KEY = 'nidan181_active_dataset_id_v1';

function loadInitialDatasets(): IngestedDataset[] {
  try {
    const raw = window.sessionStorage.getItem(SESSION_DATASETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IngestedDataset[]) : [];
  } catch {
    return [];
  }
}

function loadInitialActiveId(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<NavPageId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [density, setDensity] = useState<ViewDensity>('comfortable');
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);

  // Phase 2: Preserve uploaded datasets and session history across navigation
  const [ingestedDatasets, setIngestedDatasets] = useState<IngestedDataset[]>(loadInitialDatasets);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(loadInitialActiveId);

  useEffect(() => {
    void nidanApi
      .getNotifications()
      .then((res) => setNotifications(res.notifications))
      .catch(() => {
        // Non-blocking notification fetch
      });
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SESSION_DATASETS_KEY, JSON.stringify(ingestedDatasets));
      if (activeDatasetId) {
        window.sessionStorage.setItem(SESSION_ACTIVE_ID_KEY, activeDatasetId);
      } else {
        window.sessionStorage.removeItem(SESSION_ACTIVE_ID_KEY);
      }
    } catch {
      // Ignore storage quota errors cleanly; state remains preserved in memory during navigation
    }
  }, [ingestedDatasets, activeDatasetId]);

  const activeDataset = useMemo(() => {
    if (ingestedDatasets.length === 0) return null;
    return ingestedDatasets.find((d) => d.id === activeDatasetId) ?? ingestedDatasets[0];
  }, [ingestedDatasets, activeDatasetId]);

  const datasetHistory: DatasetHistoryEntry[] = useMemo(
    () =>
      ingestedDatasets.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        fileSizeBytes: d.fileSizeBytes,
        uploadedAt: d.uploadedAt,
        totalRecords: d.analytics.totalComplaints,
        missingDataPct: d.analytics.missingDataPct,
        duplicateIdCount: d.cleaning.duplicateIdCount,
        isSchemaValid: d.validation.isSchemaValid,
        isSyntheticDemo: d.isSyntheticDemo,
      })),
    [ingestedDatasets]
  );

  const handleDatasetIngested = (dataset: IngestedDataset) => {
    setIngestedDatasets((prev) => [dataset, ...prev].slice(0, 8));
    setActiveDatasetId(dataset.id);
  };

  const handleSelectHistoryDataset = (id: string) => {
    setActiveDatasetId(id);
  };

  const handleRemoveHistoryDataset = (id: string) => {
    setIngestedDatasets((prev) => {
      const remaining = prev.filter((d) => d.id !== id);
      if (activeDatasetId === id) {
        setActiveDatasetId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleSearchSubmit = (q: string) => {
    if (q.trim() && activePage === 'overview') {
      setActivePage('data-intelligence');
    }
  };

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage onNavigate={setActivePage} searchQuery={searchQuery} />;
      case 'data-intelligence':
        return (
          <DataIntelligencePage
            searchQuery={searchQuery}
            density={density}
            activeDataset={activeDataset}
            datasetHistory={datasetHistory}
            onDatasetIngested={handleDatasetIngested}
            onSelectHistoryDataset={handleSelectHistoryDataset}
            onRemoveHistoryDataset={handleRemoveHistoryDataset}
          />
        );
      case 'pattern-detection':
        return (
          <PatternDetectionPage
            searchQuery={searchQuery}
            activeDataset={activeDataset}
            onDatasetIngested={handleDatasetIngested}
            onNavigate={setActivePage}
          />
        );
      case 'root-cause':
        return (
          <RootCauseIntelligencePage
            searchQuery={searchQuery}
            activeDataset={activeDataset}
            onDatasetIngested={handleDatasetIngested}
            onNavigate={setActivePage}
          />
        );
      case 'geographic':
        return <GeographicIntelligencePage searchQuery={searchQuery} />;
      case 'preventive-actions':
        return (
          <PreventiveActionTrackerPage searchQuery={searchQuery} density={density} />
        );
      case 'reports':
        return <ReportsInsightsPage searchQuery={searchQuery} />;
      case 'settings':
        return <SettingsPage density={density} onChangeDensity={setDensity} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#060A14] text-slate-100 flex">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activePage={activePage}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={handleSearchSubmit}
          onNavigate={setActivePage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          notifications={notifications}
          onMarkAllRead={handleMarkAllRead}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1440px]">{renderPage()}</div>
        </main>
      </div>
    </div>
  );
}
