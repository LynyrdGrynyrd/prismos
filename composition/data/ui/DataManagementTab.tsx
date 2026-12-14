'use client';

import { useRef, useCallback, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Download, Upload, FileSpreadsheet, Database, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { exportToJson, importFromJson } from '@/composition/data/import-export';
import { exportProjectsToCsv } from '@/modules/projects/model/project-csv';
import { importProjectsFromCsv } from '@/composition/data/csv-import';
import { readImportFile } from '@/composition/data/read-import-file';
import { downloadCsv } from '@/shared/lib/download-csv';
import { todayIso } from '@/shared/lib/format-utils';
import { DEMO_SETS, type DemoSet } from '@/composition/demo/demo-sets';
import { ReplaceAllDialog, replacedData, type ReplaceAllRequest } from '@/composition/data/ui/ReplaceAllDialog';
import { csvSnapshot, demoSnapshot, emptySnapshot, jsonSnapshot } from '@/composition/data/replace-all-snapshot';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { allows } from '@/platform/auth/permissions';

export function DataManagementTab() {
  const prismProjects = useStore((s) => s.prismProjects);
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const canReplace = useStore((s) => allows(s.viewerRole, 'manage:settings'));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvFileInputRef = useRef<HTMLInputElement>(null);
  const [request, setRequest] = useState<ReplaceAllRequest | null>(null);

  const handleExportJson = useCallback(async () => {
    // These load only on the pages that show them. Reloading one that is already loaded could
    // overwrite an edit still being saved, so only the unloaded ones load.
    const loading = useStore.getState();
    await Promise.all([
      loading.isGateReviewsHydrated || loading.loadGateReviews(),
      loading.isPostLaunchReviewsHydrated || loading.loadPostLaunchReviews(),
      loading.isScenariosHydrated || loading.loadScenarios(),
    ]);
    const state = useStore.getState();
    const json = exportToJson({
      projects: state.prismProjects,
      ideas: state.prismIdeas,
      portfolio: state.prismPortfolio,
      gateReviews: state.gateReviews,
      postLaunchReviews: state.postLaunchReviews,
      scenarios: state.scenarios,
      objectives: state.objectives,
      scorecards: state.scorecards,
      analytics: { portfolioRevenue: state.portfolioRevenue, gridlockThreshold: state.gridlockThreshold },
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prismos-export-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Portfolio exported as JSON');
  }, []);

  const handleExportCsv = useCallback(() => {
    downloadCsv(`prismos-projects-${todayIso()}.csv`, exportProjectsToCsv(prismProjects));
    toast.success('Projects exported as CSV');
  }, [prismProjects]);

  const handleImportJson = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      void readImportFile(file).then((read) => {
        if ('error' in read) {
          toast.error(read.error);
          return;
        }

        const result = importFromJson(read.text);
        if (!result) {
          toast.error('Invalid PrismOS export file. Check the format and try again.');
          return;
        }

        setRequest({
          title: `Replace ${replacedData()} with ${file.name}?`,
          confirmLabel: `Replace ${replacedData()}`,
          snapshot: jsonSnapshot(result, portfolioSettings),
          ...(result.analytics && { analytics: result.analytics }),
          done: 'Imported',
          failed: 'Import failed.',
        });
      });

      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [portfolioSettings],
  );

  const handleImportCsv = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      void readImportFile(file).then((read) => {
        if ('error' in read) {
          toast.error(read.error);
          return;
        }

        const portfolioId = prismPortfolio?.id ?? 'imported-portfolio';
        const result = importProjectsFromCsv(read.text, portfolioId);
        if ('error' in result) {
          toast.error(result.error);
          return;
        }

        setRequest({
          title: `Replace ${replacedData()} with ${file.name}?`,
          confirmLabel: `Replace ${replacedData()}`,
          snapshot: csvSnapshot(result.projects, portfolioId, portfolioSettings, useStore.getState().objectives),
          done: 'Imported from CSV',
          failed: 'Import failed.',
        });
      });

      if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    },
    [portfolioSettings, prismPortfolio],
  );

  const handleLoadDemo = useCallback((demo: DemoSet) => {
    setRequest({
      title: `Replace ${replacedData()} with ${demo.label}?`,
      confirmLabel: `Replace ${replacedData()}`,
      snapshot: demoSnapshot(demo),
      done: `${demo.label} loaded`,
      failed: 'Failed to load demo data.',
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setRequest({
      title: isAuthEnabled() ? "Clear the team's portfolio data?" : 'Clear all portfolio data?',
      confirmLabel: 'Yes, clear everything',
      snapshot: emptySnapshot(portfolioSettings),
      options: { forgetBrowserData: true },
      destructive: true,
      done: 'All portfolio data cleared',
      failed: 'Failed to clear portfolio data.',
    });
  }, [portfolioSettings]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <SectionHeader title="Export" className="mb-0" />
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => void handleExportJson()} data-testid="export-json-btn">
            <Download className="mr-2 h-4 w-4" />
            Export JSON
          </Button>
          <Button variant="outline" onClick={handleExportCsv} data-testid="export-csv-btn">
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </CardContent>
      </Card>

      {/* Replacing the data is a director's: the API refuses everyone else (D-02). */}
      {canReplace && (
        <>
          <Card>
            <CardHeader>
              <SectionHeader title="Import" className="mb-0" />
              <CardDescription>
                Replaces all current data.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportJson}
                className="hidden"
                data-testid="import-file-input"
              />
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv"
                onChange={handleImportCsv}
                className="hidden"
                data-testid="import-csv-file-input"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => csvFileInputRef.current?.click()}
                  data-testid="import-csv-btn"
                >
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                  Import CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="import-json-btn"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Import JSON
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <a href="/prismos-import-template.csv" download="prismos-import-template.csv">
                    <Download className="mr-2 h-4 w-4" />
                    Download Template
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Demo Data" className="mb-0" />
              <CardDescription>
                Replaces all current data.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {DEMO_SETS.map((demo) => (
                <Button
                  key={demo.id}
                  variant="outline"
                  onClick={() => handleLoadDemo(demo)}
                  data-testid={`load-demo-${demo.id}`}
                >
                  <Database className="mr-2 h-4 w-4" />
                  Load {demo.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Danger Zone" className="mb-0" />
              <CardDescription>
                {isAuthEnabled()
                  ? "Permanently delete the team's portfolio data on the server."
                  : 'Permanently delete all portfolio data from this browser.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="destructive" onClick={handleClearAll} data-testid="clear-all-btn">
                <Trash2 className="mr-2 h-4 w-4" />
                Clear All Data
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      <ReplaceAllDialog request={request} onClose={() => setRequest(null)} />
    </div>
  );
}
