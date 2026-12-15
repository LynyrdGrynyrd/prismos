'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Compass, Download, Plus, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { ReplaceAllDialog, replacedData, type ReplaceAllRequest } from '@/composition/data/ui/ReplaceAllDialog';
import { ExploreDemoData } from '@/composition/data/ui/ExploreDemoData';
import { useGuidedTour } from '@/modules/onboarding/ui/GuidedTour';
import { AddPrismProjectModal } from '@/modules/projects/ui/AddPrismProjectModal';
import { focusPageHeading } from '@/shared/lib/focus';
import { csvSnapshot, emptySnapshot, jsonSnapshot } from '@/composition/data/replace-all-snapshot';
import { findDemoSet } from '@/composition/demo/demo-set-index';
import { importFromJson } from '@/composition/data/import-export';
import { importProjectsFromCsv } from '@/composition/data/csv-import';
import { readImportFile } from '@/composition/data/read-import-file';
import { Button } from '@/shared/ui/button';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

/** The strip's actions: one row of small buttons. */
const ACTION = 'h-7 gap-1 px-2 text-xs [&_svg]:size-3';

/**
 * The dashboard's first-visit strip (U-18). Over sample data it names the set and offers the
 * tour, the case study and the data actions; over an empty portfolio, sample data or a first
 * project, even once dismissed. Over the visitor's own data, or sample data once dismissed, it shows nothing.
 */
export function DemoDataBanner() {
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const projectCount = useStore((s) => s.prismProjects.length);
  const welcomeDismissed = useStore((s) => s.welcomeDismissed);
  const dismissWelcome = useStore((s) => s.dismissWelcome);
  // Replacing the data is a director's; adding a project takes edit:projects (D-02).
  const canReplace = useStore((s) => allows(s.viewerRole, 'manage:settings'));
  const canAdd = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const { startTour } = useGuidedTour();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [request, setRequest] = useState<ReplaceAllRequest | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const demo = prismPortfolio ? findDemoSet(prismPortfolio.id) : undefined;
  // An empty portfolio keeps its way to sample data and a first project, dismissed or not (A-06).
  if (projectCount > 0 && (welcomeDismissed || !demo)) {
    return null;
  }

  function handleDismiss(): void {
    dismissWelcome();
    focusPageHeading();
  }

  function handleStartFresh(): void {
    setRequest({
      title: isAuthEnabled() ? "Replace the team's data with an empty portfolio?" : 'Start fresh with an empty portfolio?',
      confirmLabel: 'Start fresh',
      snapshot: emptySnapshot(portfolioSettings),
      options: { forgetBrowserData: true },
      // It removes every record, as Clear All does (A-37).
      destructive: true,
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
        const result = importProjectsFromCsv(read.text, portfolioId, portfolioSettings.defaultDiscountRate);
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
        return;
      }

      const data = importFromJson(read.text);
      if (!data) {
        toast.error('Invalid PrismOS export file.');
        return;
      }

      setRequest({
        title: `Replace ${replacedData()} with ${file.name}?`,
        confirmLabel: `Replace ${replacedData()}`,
        snapshot: jsonSnapshot(data, portfolioSettings),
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
          <span className="text-xs text-muted-foreground">
            {isAuthEnabled()
              ? 'Your team shares this data on the server. Export JSON to keep a copy.'
              : 'Your data stays in this browser. Export JSON to keep a copy.'}
          </span>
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
              {canReplace && (
                <>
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
              )}
            </>
          ) : (
            <>
              {canReplace && <ExploreDemoData />}
              {canAdd && (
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
              )}
            </>
          )}
        </div>
      </div>
      {!welcomeDismissed && (
        <Button
          variant="ghost"
          size="icon"
          // The 44px hit area the dialog Close button has (A-35).
          className="relative h-7 w-7 shrink-0 after:absolute after:-inset-2 after:content-['']"
          aria-label="Dismiss"
          onClick={handleDismiss}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
      <ReplaceAllDialog request={request} onClose={() => setRequest(null)} />
    </div>
  );
}
