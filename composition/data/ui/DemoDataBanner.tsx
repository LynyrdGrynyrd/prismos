'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Compass, Download, Plus, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { ReplaceAllDialog, type ReplaceAllRequest } from '@/composition/data/ui/ReplaceAllDialog';
import { ExploreDemoData } from '@/composition/data/ui/ExploreDemoData';
import { useGuidedTour } from '@/modules/onboarding/ui/GuidedTour';
import { AddPrismProjectModal } from '@/modules/projects/ui/AddPrismProjectModal';
import { focusPageHeading } from '@/shared/lib/focus';
import { makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import { findDemoSet } from '@/composition/demo/demo-set-index';
import { importFromJson } from '@/composition/data/import-export';
import { importProjectsFromCsv } from '@/composition/data/csv-import';
import { readImportFile } from '@/composition/data/read-import-file';
import { Button } from '@/shared/ui/button';

/** The strip's actions: one row of small buttons. */
const ACTION = 'h-7 gap-1 px-2 text-xs [&_svg]:size-3';

/**
 * The dashboard's first-visit strip (U-18). Over sample data it names the set and offers the
 * tour, the case study and the data actions; over an empty portfolio, sample data or a first
 * project. Over the visitor's own data, or once dismissed, it shows nothing.
 */
export function DemoDataBanner() {
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const projectCount = useStore((s) => s.prismProjects.length);
  const welcomeDismissed = useStore((s) => s.welcomeDismissed);
  const dismissWelcome = useStore((s) => s.dismissWelcome);
  const { startTour } = useGuidedTour();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [request, setRequest] = useState<ReplaceAllRequest | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const demo = prismPortfolio ? findDemoSet(prismPortfolio.id) : undefined;
  if (welcomeDismissed || (!demo && projectCount > 0)) {
    return null;
  }

  function handleDismiss(): void {
    dismissWelcome();
    focusPageHeading();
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
        objectives: [],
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
            // Under the id the new projects and the kept objectives carry.
            portfolio: { ...makeEmptyPortfolio(portfolioSettings), id: portfolioId },
            gateReviews: [],
            postLaunchReviews: [],
            scenarios: [],
            // The file carries only projects; the objectives stay, without links to the new projects.
            // The scorecards belong to the projects it replaces, so they go (the snapshot's default).
            objectives: useStore.getState().objectives,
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
          objectives: data.objectives,
          scorecards: data.scorecards,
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
    <div role="status" className="flex items-start gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm print:hidden">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
        <p>
          <span className="font-medium">{demo ? `Sample data: ${demo.label}.` : 'No projects yet.'}</span>{' '}
          <span className="text-xs text-muted-foreground">Your data stays in this browser. Export JSON to keep a copy.</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className={ACTION} onClick={startTour}>
            <Compass className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
            Take a Tour
          </Button>
          {demo ? (
            <>
              <Button variant="outline" size="sm" className={ACTION} asChild>
                <Link href="/case-study">Case Study</Link>
              </Button>
              <Button variant="outline" size="sm" className={ACTION} onClick={handleStartFresh}>
                <Plus aria-hidden="true" />
                Start Fresh
              </Button>
              <Button variant="outline" size="sm" className={ACTION} onClick={() => fileInputRef.current?.click()}>
                <Upload aria-hidden="true" />
                Import
              </Button>
              <a
                href="/prismos-import-template.csv"
                download="prismos-import-template.csv"
                className="inline-flex h-7 items-center gap-1 px-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                <Download className="size-3" aria-hidden="true" />
                Template <span className="sr-only">for CSV import</span>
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
            </>
          ) : (
            <>
              <ExploreDemoData />
              <AddPrismProjectModal
                open={addOpen}
                onOpenChange={setAddOpen}
                trigger={
                  <Button variant="outline" size="sm" className={ACTION}>
                    <Plus aria-hidden="true" />
                    Add Project
                  </Button>
                }
              />
            </>
          )}
        </div>
      </div>
      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label="Dismiss" onClick={handleDismiss}>
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
      <ReplaceAllDialog request={request} onClose={() => setRequest(null)} />
    </div>
  );
}
