import type { PrismProject } from '@/modules/projects/model';
import { csvRow, exportedCell } from '@/modules/projects/model';
import { csvNameKey } from '../csv-import';
import type { CsvUpdate } from '../ui/replace-all-requests';
import { fieldOf, type GateFiles, type Input, type Source } from './gate-files';
import { choicesFor, selectedValue } from './review';

export type ReviewIssue = { name: string; reason: string };

/** Readiness here means ready for the shared validation step. Only the confirmed preview can say what was saved. */
export function reconcile(batch: GateFiles, choices: ReadonlyMap<Input, string>, stored: readonly PrismProject[] | null, issues: ReviewIssue[]) {
  const matches = new Map<string, PrismProject | null>();
  for (const project of stored ?? []) {
    const key = csvNameKey(project.name);
    matches.set(key, matches.has(key) ? null : project);
  }
  const reasons = new Map<string, string>();
  for (const { name, reason } of issues) {
    const key = csvNameKey(name);
    reasons.set(key, [reasons.get(key), reason].filter(Boolean).join(' '));
  }
  const decisions = new Map<Input, string | undefined>();
  const projects = batch.projects.map(({ name, fields }) => {
    const key = csvNameKey(name);
    const before = matches.get(key);
    const match = !stored ? 'Unavailable' : before === null ? 'Duplicate name' : before ? 'Existing project' : 'New project';
    for (const input of fields) decisions.set(input, selectedValue(input, choices));
    const selected = fields.filter((input) => decisions.get(input)).length;
    const conflicts = fields.filter((input) => decisions.get(input) === undefined).length;
    const reason = conflicts ? 'Resolve conflicts' : !selected ? 'All skipped'
      : !stored ? 'Portfolio unavailable' : before === null ? 'Rename duplicate projects or skip their inputs'
      : reasons.get(key);
    const attention = Boolean(reason && (selected || conflicts));
    return { name, key, fields, before, match, selected, conflicts, reason, attention };
  });
  const fields = batch.projects.flatMap(({ fields }) => fields);
  const attention = projects.filter((p) => p.attention).length;
  const skipped = projects.filter((p) => !p.selected && !p.conflicts).length;
  const selected = projects.reduce((sum, p) => sum + p.selected, 0);
  const conflicts = projects.reduce((sum, p) => sum + p.conflicts, 0);
  return {
    batch, choices, decisions, projects, matches, attention, selected, conflicts, skipped,
    ready: projects.length - attention - skipped,
    skippedInputs: fields.length - selected - conflicts,
    disagreements: fields.filter((input) => choicesFor(input).length > 1).length,
  };
}

export type Reconciliation = ReturnType<typeof reconcile>;

export function receiptFor(review: Reconciliation, update: CsvUpdate, at: string) {
  const added = new Map(update.added.map((project) => [csvNameKey(project.name), project]));
  const changes = new Map(update.changes.map((change) => [csvNameKey(change.before.name), change]));
  const results = new Map<string, { project: PrismProject; result: string; warnings: string[] }>();
  for (const { key, selected, before } of review.projects) {
    if (!selected) continue;
    const change = changes.get(key);
    const project = added.get(key) ?? change?.after ?? before;
    if (project) results.set(key, {
      project, result: added.has(key) ? 'Added' : change ? 'Updated' : 'Unchanged', warnings: change?.warnings ?? [],
    });
  }
  return { review, at, results, added: added.size, updated: changes.size, unchanged: update.unchanged };
}

export type Receipt = ReturnType<typeof receiptFor>;

/** One rectangular table to filter by record type. Send every cell through the same spreadsheet guards as Pipeline. */
export function reconciliationCsv(review: Reconciliation, at: string, receipt?: Receipt) {
  const { batch, projects, selected, conflicts, skippedInputs, disagreements, decisions } = review;
  const columns = [
    'Report', 'Recorded (UTC)', 'Record', 'Project', 'Project ID', 'Match', 'Result', 'Field', 'File',
    'Location', 'Heading', 'Source text', 'Reading', 'Before', 'Selected', 'After', 'Decision', 'Reason', 'Measure', 'Count',
  ] as const;
  const rows = [csvRow([...columns])];
  function write(record: string, data: Partial<Record<typeof columns[number], string | number | undefined>>) {
    const row = { Report: receipt ? 'Saved' : 'Draft', 'Recorded (UTC)': at, Record: record, ...data };
    rows.push(csvRow(columns.map((key) => row[key])));
  }

  const counts = {
    'Files': batch.files.length,
    'Projects with readings': projects.length,
    'Projects skipped': review.skipped,
    ...(receipt
      ? { 'Projects added': receipt.added, 'Projects updated': receipt.updated, 'Projects unchanged': receipt.unchanged }
      : { 'Projects ready for review': review.ready, 'Projects needing attention': review.attention }),
    'Readings': projects.reduce((sum, p) => sum + p.fields.reduce((n, input) => n + input.sources.length, 0), 0),
    'Selected inputs': selected, 'Skipped inputs': skippedInputs, 'Disagreements': disagreements,
    'Unresolved conflicts': conflicts, 'Blank cells': batch.blanks.length,
    'Inputs missing across files': batch.missing.length, 'Left out': batch.skipped.length,
  };
  for (const [Measure, Count] of Object.entries(counts)) write('Total', { Measure, Count });
  for (const file of batch.files) write('File', { File: file });

  const byName = new Map(projects.map((project) => [project.key, project]));
  function context(name: string | undefined) {
    const key = name && csvNameKey(name);
    const project = key ? byName.get(key) : undefined;
    const before = key ? review.matches.get(key) : undefined;
    const result = key ? receipt?.results.get(key) : undefined;
    const info = {
      Project: project?.name ?? name, 'Project ID': result?.project.id ?? before?.id,
      Match: project?.match ?? (!key ? undefined : before === null ? 'Duplicate name' : before ? 'Existing project' : 'No match'),
      Result: result?.result ?? (project?.attention ? 'Needs attention' : project?.selected ? 'Ready for review' : 'Excluded'),
    };
    return { info, project, before, result };
  }
  function sourceRow(name: string | undefined, source: Source, decision: string, reason?: string, reading?: string) {
    const { info, project, before, result } = context(name);
    const field = fieldOf(source.label);
    const input = field && project?.fields.find((input) => input.field === field);
    write('Source', {
      ...info, Field: field, File: source.file, Location: source.location, Heading: source.label,
      'Source text': source.raw, Reading: reading,
      Before: field && before ? exportedCell(before, field) : undefined,
      Selected: input ? decisions.get(input) : undefined,
      After: field && result ? exportedCell(result.project, field) : undefined,
      Decision: decision, Reason: reason,
    });
  }
  for (const { name, fields, reason, selected } of projects) {
    const { info, result } = context(name);
    write('Project', { ...info, Reason: result?.warnings.join(' ') ?? reason, Measure: 'Selected inputs', Count: selected });
    for (const input of fields) {
      const choice = decisions.get(input);
      for (const source of input.sources) {
        const decision = choice === undefined ? 'Conflict' : choice === '' ? 'Skipped'
          : choice === source.value ? 'Selected' : 'Not selected';
        sourceRow(name, source, decision, undefined, source.value);
      }
    }
  }
  for (const source of batch.blanks) sourceRow(source.project, source, 'Blank', 'No reading in this cell');
  for (const source of batch.skipped) sourceRow(source.project, source, 'Left out', source.reason);
  return rows.join('\r\n');
}
