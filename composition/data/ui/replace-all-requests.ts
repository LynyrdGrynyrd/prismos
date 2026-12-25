import type { DemoSet } from '@/composition/demo/demo-sets';
import { findDemoSet, shownDemoSet } from '@/composition/demo/demo-set-index';
import { importProjectsFromCsv, type CsvProblem, type ProjectChange } from '@/composition/data/csv-import';
import { replaceProblem } from '@/composition/data/data-problem';
import { importFromJson } from '@/composition/data/import-export';
import { getPreviousDataInfo, type PreviousData } from '@/composition/data/previous-data';
import { readImportFile } from '@/composition/data/read-import-file';
import type { ReplaceAllOptions } from '@/composition/data/replace-all';
import { csvSnapshot, demoSnapshot, emptySnapshot, jsonSnapshot, type ReplaceAllSnapshotInput } from '@/composition/data/replace-all-snapshot';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { DEFAULT_PORTFOLIO_ID, DEFAULT_PORTFOLIO_SETTINGS, type PortfolioSettings } from '@/modules/portfolio/model';
import type { PrismProject } from '@/modules/projects/model';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

/** One replacement, waiting for the user to confirm it. */
export interface ReplaceAllRequest {
  /** Names the action and its source: "Replace all data with portfolio.json?" */
  title: string;
  confirmLabel: string;
  /** What takes the data's place, by its name in "11 projects, replaced by portfolio.json". */
  source: string;
  snapshot: ReplaceAllSnapshotInput;
  options?: Pick<ReplaceAllOptions, 'forgetBrowserData' | 'browserData'>;
  /** Success toast, before the counts: "Cooper Case Studies loaded". */
  done: string;
  failed: string;
  /** Styles the confirm button as destructive: nothing comes back in its place. */
  destructive?: true;
  /** Names the projects a file brings, which nobody has seen yet. */
  listProjects?: boolean;
  /** What the import skips or changes. */
  notes?: readonly string[];
}

/** A file that cannot be imported until these cells are fixed. */
export interface ImportProblems {
  title: string;
  problems: readonly CsvProblem[];
}

/** What a CSV file changes in the stored projects and adds to them, waiting for the user to confirm it. */
export interface CsvUpdate {
  file: string;
  added: readonly PrismProject[];
  changes: readonly ProjectChange[];
  /** How many of its rows say what is stored. */
  unchanged: number;
  notes: readonly string[];
  /** What the copy an earlier replace left goes by, when this update's takes its place. */
  replacesCopyFrom?: string;
}

/** Whose data a replace rewrites: in DB mode the team's, on the server, not this browser's. */
export function replacedData(): string {
  return isAuthEnabled() ? "the team's data" : 'all data';
}

/**
 * The settings a portfolio keeps when its projects go. A sample's gate criteria and bucket targets are
 * its made-up company's, so what replaces a sample starts from the defaults, and the dialog says so.
 */
function keptSettings(): { settings: PortfolioSettings; notes: string[] } {
  const { prismPortfolio, portfolioSettings } = useStore.getState();
  return prismPortfolio && findDemoSet(prismPortfolio.id)
    ? { settings: DEFAULT_PORTFOLIO_SETTINGS, notes: ["The sample company's settings go too: gate criteria, bucket targets and annual sales start from the defaults."] }
    : { settings: portfolioSettings, notes: [] };
}

/** Loading a demo set over everything. */
export function demoRequest(demo: DemoSet): ReplaceAllRequest {
  return {
    title: `Replace ${replacedData()} with ${demo.label}?`,
    confirmLabel: `Replace ${replacedData()}`,
    source: demo.label,
    snapshot: demoSnapshot(demo),
    done: `${demo.label} loaded`,
    failed: 'Failed to load demo data.',
  };
}

/** Start Fresh, from the first-visit strip. */
export function startFreshRequest(): ReplaceAllRequest {
  const { settings, notes } = keptSettings();
  return {
    title: isAuthEnabled() ? "Replace the team's data with an empty portfolio?" : 'Start fresh with an empty portfolio?',
    confirmLabel: 'Start fresh',
    source: 'Start Fresh',
    snapshot: emptySnapshot(settings),
    notes,
    options: { forgetBrowserData: true },
    // It removes every record, as Clear All does.
    destructive: true,
    done: 'Started fresh',
    failed: 'Failed to clear the demo data.',
  };
}

/** Clear All Data, in Settings. */
export function clearAllRequest(): ReplaceAllRequest {
  const { settings, notes } = keptSettings();
  return {
    title: isAuthEnabled() ? "Clear the team's portfolio data?" : 'Clear all portfolio data?',
    confirmLabel: 'Yes, clear everything',
    source: 'Clear All Data',
    snapshot: emptySnapshot(settings),
    notes,
    options: { forgetBrowserData: true },
    destructive: true,
    done: 'All portfolio data cleared',
    failed: 'Failed to clear portfolio data.',
  };
}

/** Putting back what the last replace took away. */
export function undoRequest(previous: PreviousData): ReplaceAllRequest {
  return {
    title: `Put back ${isAuthEnabled() ? "the team's data" : 'the data'} from before ${previous.replacedBy}?`,
    confirmLabel: 'Put it back',
    source: 'Undo',
    snapshot: previous.snapshot,
    options: { browserData: previous.browserData },
    done: 'Previous data is back',
    failed: 'The previous data could not be put back.',
  };
}

/** What a chosen file opens: a replace to confirm, the cells to fix first, or why the file cannot be read. */
export async function importRequest(file: File, kind: 'json' | 'csv'): Promise<ReplaceAllRequest | ImportProblems | { error: string }> {
  const read = await readImportFile(file);
  if ('error' in read) return read;
  const { prismPortfolio, objectives } = useStore.getState();
  const { settings, notes } = keptSettings();
  const request = {
    title: `Replace ${replacedData()} with ${file.name}?`,
    confirmLabel: `Replace ${replacedData()}`,
    source: file.name,
    listProjects: true,
    failed: 'Import failed.',
  };

  if (kind === 'json') {
    const result = importFromJson(read.text);
    if ('error' in result) return { error: `${file.name} was not imported: ${result.error}` };
    return {
      ...request,
      snapshot: jsonSnapshot(result.data, settings),
      notes: [...result.notes, ...(result.data.portfolio ? [] : notes)],
      done: 'Imported',
    };
  }

  // Someone's own projects over sample data start a portfolio of their own, without the sample company's objectives.
  const sample = prismPortfolio ? findDemoSet(prismPortfolio.id) : undefined;
  const portfolioId = prismPortfolio && !sample ? prismPortfolio.id : DEFAULT_PORTFOLIO_ID;
  const kept = objectives
    .filter((objective) => !sample?.objectiveIds.includes(objective.id))
    .map((objective) => (objective.portfolioId === portfolioId ? objective : { ...objective, portfolioId }));
  const result = importProjectsFromCsv(read.text, portfolioId, settings.defaultDiscountRate);
  if ('error' in result) return result;
  if ('problems' in result) return { title: `${file.name} was not imported`, problems: result.problems };
  return { ...request, snapshot: csvSnapshot(result.projects, portfolioId, settings, kept), notes: [...result.notes, ...notes], done: 'Imported from CSV' };
}

/** What a CSV file chosen to add and update opens: its changes to what is stored now, the cells to fix first, or why it cannot be read. */
export async function csvUpdateRequest(file: File): Promise<CsvUpdate | ImportProblems | { error: string }> {
  const read = await readImportFile(file);
  if ('error' in read) return read;
  // The list must be made from what is stored: over a short list, a stored project would look new.
  await reloadSharedData();
  const problem = replaceProblem();
  if (problem) return { error: `${file.name} was not imported. ${problem}` };
  const { prismPortfolio, prismProjects, portfolioSettings } = useStore.getState();
  const result = importProjectsFromCsv(read.text, prismPortfolio?.id ?? DEFAULT_PORTFOLIO_ID, portfolioSettings.defaultDiscountRate, prismProjects);
  if ('error' in result) return result;
  if ('problems' in result) return { title: `${file.name} was not imported`, problems: result.problems };
  const { projects: added, changes, unchanged, notes } = result;
  const sample = added.length > 0 && shownDemoSet(prismPortfolio?.id, prismProjects);
  const kept = added.length + changes.length > 0 ? getPreviousDataInfo() : null;
  return {
    file: file.name,
    added,
    changes,
    unchanged,
    notes: [
      ...notes,
      ...(sample ? [`The sample projects stay beside the new ones: ${sample.label}.`] : []),
    ],
    ...(kept && !kept.isUpdate && { replacesCopyFrom: kept.replacedBy }),
  };
}
