'use client';

import { useRef, useCallback, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Download, Upload, FileSpreadsheet, Database, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { exportToJson, importFromJson } from '@/composition/data/import-export';
import { exportProjectsToCsv } from '@/modules/projects/model/project-csv';
import { importProjectsFromCsv } from '@/composition/data/csv-import';
import { DEMO_SETS, type DemoSet } from '@/composition/demo/demo-sets';
import { ReplaceAllDialog, type ReplaceAllRequest } from '@/composition/data/ui/ReplaceAllDialog';
import { makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

export function DataManagementTab() {
  const prismProjects = useStore((s) => s.prismProjects);
  const prismIdeas = useStore((s) => s.prismIdeas);
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvFileInputRef = useRef<HTMLInputElement>(null);
  const [request, setRequest] = useState<ReplaceAllRequest | null>(null);

  const handleExportJson = useCallback(() => {
    const json = exportToJson(prismProjects, prismIdeas, prismPortfolio);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prismos-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Portfolio exported as JSON');
  }, [prismProjects, prismIdeas, prismPortfolio]);

  const handleExportCsv = useCallback(() => {
    const csv = exportProjectsToCsv(prismProjects);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prismos-projects-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Projects exported as CSV');
  }, [prismProjects]);

  const handleImportJson = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result;
        if (typeof text !== 'string') {
          toast.error('Failed to read file');
          return;
        }

        const result = importFromJson(text);
        if (!result) {
          toast.error('Invalid PrismOS export file. Check the format and try again.');
          return;
        }

        setRequest({
          title: `Replace all data with ${file.name}?`,
          confirmLabel: 'Replace all data',
          snapshot: {
            projects: result.projects,
            ideas: result.ideas,
            portfolio: result.portfolio ?? makeEmptyPortfolio(portfolioSettings),
            gateReviews: [],
            postLaunchReviews: [],
            scenarios: [],
          },
          done: 'Imported',
          failed: 'Import failed.',
        });
      };
      reader.readAsText(file);

      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [portfolioSettings],
  );

  const handleImportCsv = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result;
        if (typeof text !== 'string') {
          toast.error('Failed to read file');
          return;
        }

        const portfolioId = prismPortfolio?.id ?? 'imported-portfolio';
        const projects = importProjectsFromCsv(text, portfolioId);
        if (projects.length === 0) {
          toast.error('No valid projects found in CSV. Check that the "name" column is filled.');
          return;
        }

        setRequest({
          title: `Replace all data with ${file.name}?`,
          confirmLabel: 'Replace all data',
          snapshot: {
            projects,
            ideas: [],
            portfolio: makeEmptyPortfolio(portfolioSettings),
            gateReviews: [],
            postLaunchReviews: [],
            scenarios: [],
          },
          done: 'Imported from CSV',
          failed: 'Import failed.',
        });
      };
      reader.readAsText(file);

      if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    },
    [portfolioSettings, prismPortfolio],
  );

  const handleLoadDemo = useCallback((demo: DemoSet) => {
    setRequest({
      title: `Replace all data with ${demo.label}?`,
      confirmLabel: 'Replace all data',
      snapshot: {
        projects: demo.projects,
        ideas: demo.ideas,
        portfolio: demo.portfolio,
        gateReviews: [],
        postLaunchReviews: [],
        scenarios: [],
      },
      done: `${demo.label} loaded`,
      failed: 'Failed to load demo data.',
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setRequest({
      title: 'Clear all portfolio data?',
      confirmLabel: 'Yes, clear everything',
      snapshot: {
        projects: [],
        ideas: [],
        portfolio: makeEmptyPortfolio(portfolioSettings),
        gateReviews: [],
        postLaunchReviews: [],
        scenarios: [],
      },
      options: { forgetBrowserData: true },
      done: 'All portfolio data cleared',
      failed: 'Failed to clear portfolio data.',
    });
  }, [portfolioSettings]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={handleExportJson} data-testid="export-json-btn">
            <Download className="mr-2 h-4 w-4" />
            Export JSON
          </Button>
          <Button variant="outline" onClick={handleExportCsv} data-testid="export-csv-btn">
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import</CardTitle>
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
          <CardTitle>Demo Data</CardTitle>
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
          <CardTitle>Danger Zone</CardTitle>
          <CardDescription>
            Permanently delete all portfolio data from this browser.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={handleClearAll} data-testid="clear-all-btn">
            <Trash2 className="mr-2 h-4 w-4" />
            Clear All Data
          </Button>
        </CardContent>
      </Card>

      <ReplaceAllDialog request={request} onClose={() => setRequest(null)} />
    </div>
  );
}
