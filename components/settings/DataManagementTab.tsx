'use client';

import { useRef, useCallback } from 'react';
import type { ChangeEvent } from 'react';
import { Download, Upload, FileSpreadsheet, Database, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store';
import { exportToJson, importFromJson, exportProjectsToCsv } from '@/lib/import-export';
import { importProjectsFromCsv } from '@/lib/csv-import';
import { DEMO_PROJECTS, DEMO_IDEAS, DEMO_PORTFOLIO } from '@/data/demo-portfolio';
import { makeEmptyPortfolio, replaceSharedDataInCurrentMode } from '@/lib/shared-data-client';
import { saveProjectsToStorage } from '@/store/prism-storage';
import { isDbModeEnabled } from '@/store/dal-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export function DataManagementTab() {
  const prismProjects = useStore((s) => s.prismProjects);
  const prismIdeas = useStore((s) => s.prismIdeas);
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const loadPrismData = useStore((s) => s.loadPrismData);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvFileInputRef = useRef<HTMLInputElement>(null);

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
      reader.onload = async (e) => {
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

        if (isDbModeEnabled()) {
          try {
            await replaceSharedDataInCurrentMode({
              projects: result.projects,
              ideas: result.ideas,
              portfolio: result.portfolio ?? makeEmptyPortfolio(portfolioSettings),
            });
          } catch (error) {
            console.error('DB-mode JSON import failed', error);
            toast.error('Import failed.');
            return;
          }
        } else {
          saveProjectsToStorage(result.projects);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('prismos-prism-ideas', JSON.stringify(result.ideas));
            if (result.portfolio) {
              window.localStorage.setItem(
                'prismos-prism-portfolio',
                JSON.stringify(result.portfolio),
              );
            }
          }
        }
        void loadPrismData();
        toast.success(`Imported ${result.projects.length} projects and ${result.ideas.length} ideas`);
      };
      reader.readAsText(file);

      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [loadPrismData, portfolioSettings],
  );

  const handleImportCsv = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (e) => {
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

        if (isDbModeEnabled()) {
          try {
            await replaceSharedDataInCurrentMode({
              projects,
              ideas: [],
              portfolio: makeEmptyPortfolio(portfolioSettings),
            });
          } catch (error) {
            console.error('DB-mode CSV import failed', error);
            toast.error('Import failed.');
            return;
          }
        } else {
          saveProjectsToStorage(projects);
        }
        void loadPrismData();
        toast.success(`Imported ${projects.length} project${projects.length === 1 ? '' : 's'} from CSV`);
      };
      reader.readAsText(file);

      if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    },
    [loadPrismData, portfolioSettings, prismPortfolio],
  );

  const handleLoadDemo = useCallback(async () => {
    if (isDbModeEnabled()) {
      try {
        await replaceSharedDataInCurrentMode({
          projects: DEMO_PROJECTS,
          ideas: DEMO_IDEAS,
          portfolio: DEMO_PORTFOLIO,
        });
      } catch (error) {
        console.error('DB-mode demo load failed', error);
        toast.error('Failed to load demo data.');
        return;
      }
    } else {
      saveProjectsToStorage(DEMO_PROJECTS);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('prismos-prism-ideas', JSON.stringify(DEMO_IDEAS));
        window.localStorage.setItem(
          'prismos-prism-portfolio',
          JSON.stringify(DEMO_PORTFOLIO),
        );
      }
    }
    void loadPrismData();
    toast.success('Demo data loaded — Cooper case studies restored');
  }, [loadPrismData]);

  const handleClearAll = useCallback(async () => {
    if (isDbModeEnabled()) {
      try {
        await replaceSharedDataInCurrentMode({
          projects: [],
          ideas: [],
          portfolio: makeEmptyPortfolio(portfolioSettings),
        });
      } catch (error) {
        console.error('DB-mode clear-all failed', error);
        toast.error('Failed to clear portfolio data.');
        return;
      }
    } else if (typeof window !== 'undefined') {
      window.localStorage.removeItem('prismos-prism-projects');
      window.localStorage.removeItem('prismos-prism-ideas');
      window.localStorage.removeItem('prismos-prism-portfolio');
    }
    void loadPrismData();
    toast.success('All portfolio data cleared');
  }, [loadPrismData, portfolioSettings]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
          <CardDescription>Download your portfolio data for backup or analysis.</CardDescription>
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
            Load projects from a CSV file or a PrismOS JSON export. This merges or replaces current data.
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
          <p className="text-xs text-muted-foreground">
            Fill in the CSV template in Excel or Google Sheets, then import. Use JSON for full PrismOS exports.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Demo Data</CardTitle>
          <CardDescription>
            Reload the built-in Cooper case study portfolio.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={handleLoadDemo} data-testid="load-demo-btn">
            <Database className="mr-2 h-4 w-4" />
            Load Demo Data
          </Button>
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
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" data-testid="clear-all-btn">
                <Trash2 className="mr-2 h-4 w-4" />
                Clear All Data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear all data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all projects, ideas, and portfolio data from
                  this browser. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleClearAll}>
                  Yes, clear everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
