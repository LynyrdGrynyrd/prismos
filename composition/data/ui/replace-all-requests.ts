import type { DemoSet } from '@/composition/demo/demo-sets';
import { importProjectsFromCsv } from '@/composition/data/csv-import';
import { importFromJson } from '@/composition/data/import-export';
import { csvSnapshot, demoSnapshot, jsonSnapshot } from '@/composition/data/replace-all-snapshot';
import { DEFAULT_PORTFOLIO_ID, type Portfolio } from '@/modules/portfolio/model';
import type { Objective } from '@/modules/strategy/model';
import { replacedData, type ReplaceAllRequest } from './ReplaceAllDialog';

/** Loading a demo set over everything. */
export function demoRequest(demo: DemoSet): ReplaceAllRequest {
  return {
    title: `Replace ${replacedData()} with ${demo.label}?`,
    confirmLabel: `Replace ${replacedData()}`,
    snapshot: demoSnapshot(demo),
    done: `${demo.label} loaded`,
    failed: 'Failed to load demo data.',
  };
}

/** A CSV file's projects over everything, or why the file cannot be imported. */
export function csvImportRequest(
  fileName: string,
  text: string,
  portfolio: Portfolio | null,
  settings: Portfolio['settings'],
  objectives: Objective[],
): ReplaceAllRequest | { error: string } {
  const portfolioId = portfolio?.id ?? DEFAULT_PORTFOLIO_ID;
  const result = importProjectsFromCsv(text, portfolioId, settings.defaultDiscountRate);
  if ('error' in result) return result;
  return {
    title: `Replace ${replacedData()} with ${fileName}?`,
    confirmLabel: `Replace ${replacedData()}`,
    snapshot: csvSnapshot(result.projects, portfolioId, settings, objectives),
    done: 'Imported from CSV',
    failed: 'Import failed.',
  };
}

/** A PrismOS JSON export over everything, or null when the file is not one; each screen says so its own way. */
export function jsonImportRequest(fileName: string, text: string, settings: Portfolio['settings']): ReplaceAllRequest | null {
  const data = importFromJson(text);
  if (!data) return null;
  return {
    title: `Replace ${replacedData()} with ${fileName}?`,
    confirmLabel: `Replace ${replacedData()}`,
    snapshot: jsonSnapshot(data, settings),
    done: 'Imported',
    failed: 'Import failed.',
  };
}
