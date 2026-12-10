'use client';

import { useRef, useState } from 'react';
import { Download, Info, Plus, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { ReplaceAllDialog, type ReplaceAllRequest } from '@/composition/data/ui/ReplaceAllDialog';
import { makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import { findDemoSet } from '@/composition/demo/demo-set-index';
import { importFromJson } from '@/composition/data/import-export';
import { importProjectsFromCsv } from '@/composition/data/csv-import';
import { readImportFile } from '@/composition/data/read-import-file';
import { Button } from '@/shared/ui/button';

/**
 * Banner shown when the portfolio is using demo data.
 * "Exploring with sample data. [Start Fresh] [Import Your Own]"
 */
export function DemoDataBanner() {
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [request, setRequest] = useState<ReplaceAllRequest | null>(null);

  const demo = prismPortfolio ? findDemoSet(prismPortfolio.id) : undefined;
  if (!prismPortfolio || !demo) {
    return null;
  }

  function handleStartFresh(): void {
    // OKRs are the demo's content, so they go; buckets and gate templates are configuration and stay.
    const { okrs: _okrs, ...settings } = portfolioSettings;
    setRequest({
      title: 'Start fresh with an empty portfolio?',
      confirmLabel: 'Start fresh',
      snapshot: {
        projects: [],
        ideas: [],
        portfolio: makeEmptyPortfolio(settings),
        gateReviews: [],
        postLaunchReviews: [],
        scenarios: [],
      },
      options: { forgetBrowserData: true },
      done: 'Started fresh',
      failed: 'Failed to clear the demo data.',
    });
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>): void {
    const file = e.target.files?.[0];
    if (!file) return;

    const isCsv = file.name.toLowerCase().endsWith('.csv');

    void readImportFile(file).then((read) => {
      if ('error' in read) {
        toast.error(read.error);
        return;
      }

      if (isCsv) {
        const portfolioId = prismPortfolio?.id ?? 'imported-portfolio';
        const result = importProjectsFromCsv(read.text, portfolioId);
        if ('error' in result) {
          toast.error(result.error);
          return;
        }
        setRequest({
          title: `Replace all data with ${file.name}?`,
          confirmLabel: 'Replace all data',
          snapshot: {
            projects: result.projects,
            ideas: [],
            portfolio: makeEmptyPortfolio(portfolioSettings),
            gateReviews: [],
            postLaunchReviews: [],
            scenarios: [],
          },
          done: 'Imported from CSV',
          failed: 'Import failed.',
        });
        return;
      }

      const data = importFromJson(read.text);
      if (!data) {
        toast.error('Invalid PrismOS export file.');
        return;
      }

      setRequest({
        title: `Replace all data with ${file.name}?`,
        confirmLabel: 'Replace all data',
        snapshot: {
          projects: data.projects,
          ideas: data.ideas,
          portfolio: data.portfolio ?? makeEmptyPortfolio(portfolioSettings),
          gateReviews: data.gateReviews,
          postLaunchReviews: data.postLaunchReviews,
          scenarios: data.scenarios,
        },
        ...(data.analytics && { analytics: data.analytics }),
        done: 'Imported',
        failed: 'Import failed.',
      });
    });

    // Reset so the same file can be re-selected if needed
    e.target.value = '';
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm dark:border-amber-800 dark:bg-amber-950"
    >
      <Info className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <span className="text-amber-800 dark:text-amber-200">
        Exploring sample data: {demo.label}.
      </span>
      <div className="flex flex-wrap gap-2 ml-auto">
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={handleStartFresh}
        >
          <Plus className="mr-1 h-3 w-3" />
          Start Fresh
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="mr-1 h-3 w-3" />
          Import CSV or JSON
        </Button>
        <a
          href="/prismos-import-template.csv"
          download="prismos-import-template.csv"
          className="inline-flex items-center h-7 px-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
          title="Download a CSV template to fill in with Excel or Google Sheets"
        >
          <Download className="mr-1 h-3 w-3" />
          Template
        </a>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.csv"
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
          onChange={handleImportFile}
        />
      </div>
      <ReplaceAllDialog request={request} onClose={() => setRequest(null)} />
    </div>
  );
}
