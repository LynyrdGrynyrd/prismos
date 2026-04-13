'use client';

import { useRef } from 'react';
import { Download, Info, Plus, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store';
import { makeEmptyPortfolio, replaceSharedDataInCurrentMode } from '@/lib/shared-data-client';
import { isDemoData } from '@/data/demo-portfolio';
import { importFromJson } from '@/lib/import-export';
import { importProjectsFromCsv } from '@/lib/csv-import';
import { saveProjectsToStorage } from '@/store/prism-storage';
import { isDbModeEnabled } from '@/store/dal-provider';
import { Button } from '@/components/ui/button';

const PRISMOS_STORAGE_KEYS = [
  'prismos-prism-projects',
  'prismos-prism-ideas',
  'prismos-prism-portfolio',
  'prismos-portfolio-settings',
  'prismos-ui-settings',
] as const;

function clearAllPrismosData(): void {
  for (const key of PRISMOS_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
}

/**
 * Banner shown when the portfolio is using demo data.
 * "Exploring with sample data. [Start Fresh] [Import Your Own]"
 */
export function DemoDataBanner() {
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!prismPortfolio || !isDemoData(prismPortfolio.id)) {
    return null;
  }

  async function handleStartFresh(): Promise<void> {
    if (isDbModeEnabled()) {
      try {
        await replaceSharedDataInCurrentMode({
          projects: [],
          ideas: [],
          portfolio: makeEmptyPortfolio(portfolioSettings),
        });
      } catch (error) {
        console.error('DB-mode start fresh failed', error);
        toast.error('Failed to reset demo data.');
        return;
      }
    } else {
      clearAllPrismosData();
    }
    window.location.reload();
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>): void {
    const file = e.target.files?.[0];
    if (!file) return;

    const isCsv = file.name.toLowerCase().endsWith('.csv');

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result;
      if (typeof text !== 'string') {
        toast.error('Could not read file.');
        return;
      }

      if (isCsv) {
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
          clearAllPrismosData();
          saveProjectsToStorage(projects);
        }
        toast.success(`Imported ${projects.length} project${projects.length === 1 ? '' : 's'} from CSV`);
        window.location.reload();
        return;
      }

      const data = importFromJson(text);
      if (!data) {
        toast.error('Invalid PrismOS export file.');
        return;
      }

      if (isDbModeEnabled()) {
        try {
          await replaceSharedDataInCurrentMode({
            projects: data.projects,
            ideas: data.ideas,
            portfolio: data.portfolio ?? makeEmptyPortfolio(portfolioSettings),
          });
        } catch (error) {
          console.error('DB-mode JSON import failed', error);
          toast.error('Import failed.');
          return;
        }
      } else {
        clearAllPrismosData();
        localStorage.setItem('prismos-prism-projects', JSON.stringify(data.projects));
        localStorage.setItem('prismos-prism-ideas', JSON.stringify(data.ideas));
        if (data.portfolio) {
          localStorage.setItem('prismos-prism-portfolio', JSON.stringify(data.portfolio));
        }
      }
      window.location.reload();
    };
    reader.readAsText(file);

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
        Exploring with sample data from Cooper&apos;s published case studies.
      </span>
      <div className="flex gap-2 ml-auto">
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
          onChange={handleImportFile}
        />
      </div>
    </div>
  );
}
