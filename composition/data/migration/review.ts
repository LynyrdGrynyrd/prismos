import { deriveFinancials, ecvGate, missingCosts, noEcvReason, type PrismProject } from '@/modules/projects/model';
import { unconfirmedEcvInputs } from '@/modules/financials/model';
import { csvRow } from '@/modules/projects/model';
import { useStore } from '@/composition/store';
import { CSV_COLUMNS, csvNameKey, type CsvColumn } from '../csv-import';
import { csvUpdateRequest } from '../ui/replace-all-requests';
import type { Evidence, GateFiles, Input } from './gate-files';

export function choicesFor(input: Input) {
  return [...new Set(input.sources.map(({ value }) => value))];
}

/** An unresolved disagreement is different from a decision to leave the field blank. */
export function selectedValue(input: Input, choices: ReadonlyMap<Input, string>): string | undefined {
  const values = choicesFor(input);
  const decision = choices.get(input);
  if (decision === '' || (decision !== undefined && values.includes(decision))) return decision;
  return values.length === 1 ? values[0] : undefined;
}

export function reviewedRows(batch: GateFiles, choices: ReadonlyMap<Input, string>) {
  const evidence = new Map<string, Evidence[]>();
  const rows = [csvRow([...CSV_COLUMNS])];
  let conflicts = 0;
  for (const { name, fields } of batch.projects) {
    const cells = new Map<CsvColumn, string>();
    const sources: Evidence[] = [];
    for (const input of fields) {
      const selected = selectedValue(input, choices);
      if (selected === undefined) conflicts++;
      if (!selected) continue;
      cells.set(input.field, selected);
      for (const { label, file, location, raw, value } of input.sources) {
        sources.push({ field: input.field, label, file, location, raw, value, selected: value === selected });
      }
    }
    if (!cells.size) continue;
    rows.push(csvRow(CSV_COLUMNS.map((column) => column === 'name' ? name : cells.get(column))));
    evidence.set(csvNameKey(name), sources);
  }
  return { csv: rows.join('\n'), evidence, conflicts };
}

/** Keep the latest source set for each imported field. An edit elsewhere never re-labels an old excerpt as current. */
function withEvidence(project: PrismProject, sources: Evidence[]): PrismProject {
  const incoming = new Set(sources.map((source) => source.field));
  const retained = (project.financials.importEvidence ?? []).filter((source) => !incoming.has(source.field));
  const importEvidence = [...retained, ...sources];
  if (importEvidence.length > 250) throw new Error(`${project.name} has over 250 source references. Remove repeated inputs.`);
  return { ...project, financials: { ...deriveFinancials(project), importEvidence } };
}

export function missingPayoffMessage(incomplete: { name: string; gaps: string }[]) {
  const first = incomplete[0];
  if (!first) return '';
  const message = incomplete.length === 1
    ? `${first.name} needs confirmed inputs (${first.gaps}).`
    : `${incomplete.length} projects need confirmed inputs.`;
  return `${message} Supply the missing sources or skip Payoff PV for now.`;
}

/** Match, validate and check Holds through the standard CSV path before the atomic preview and Undo. */
export async function migrationRequest(review: ReturnType<typeof reviewedRows>) {
  if (review.conflicts || !review.evidence.size) return { error: 'Review the inputs first.' };
  const request = await csvUpdateRequest(new File([review.csv], 'Reviewed gate files.csv', { type: 'text/csv' }));
  if ('error' in request || 'problems' in request) return request;
  // Ordinary CSV starts a project at even odds. Never let those placeholders turn a
  // partial set of gate documents into an apparent commercial value.
  const valued = request.changes.filter(({ after }) => review.evidence.get(csvNameKey(after.name))
    ?.some((item) => item.field === 'payoff_pv')).map(({ after }) => after);
  const incomplete: { name: string; gaps: string }[] = [];
  for (const project of [...request.added, ...valued]) {
    if (noEcvReason(project) !== null) continue;
    const probabilities = unconfirmedEcvInputs(project.financials, ecvGate(project));
    const costs = missingCosts(project);
    if (probabilities.length || costs) {
      const gaps = [...probabilities, costs].filter(Boolean).join(', ');
      incomplete.push({ name: project.name, gaps });
    }
  }
  if (incomplete.length) return { error: missingPayoffMessage(incomplete), incomplete };
  const pending = new Map(review.evidence);
  function attach(project: PrismProject) {
    const key = csvNameKey(project.name);
    const sources = pending.get(key);
    if (!sources) throw new Error(`Check the project name for ${project.name}.`);
    pending.delete(key);
    return withEvidence(project, sources);
  }
  const added = request.added.map(attach);
  const changes = request.changes.map((change) => ({ ...change, after: attach(change.after) }));
  let unchanged = request.unchanged;
  // When every input already agrees, a new source is still worth keeping. A repeat import is a no-op.
  const stored = useStore.getState().prismProjects;
  for (const [key, sources] of pending) {
    const matches = stored.filter((project) => csvNameKey(project.name) === key);
    if (matches.length !== 1) return { error: 'A name does not identify a single project. Check for duplicate names.' };
    const before = matches[0]!;
    const after = withEvidence(before, sources);
    if (JSON.stringify(before.financials.importEvidence) === JSON.stringify(after.financials.importEvidence)) continue;
    changes.push({ before, after: { ...after, updatedAt: new Date().toISOString() }, warnings: ['Update source references only'] });
    unchanged--;
  }
  return { ...request, added, changes, unchanged };
}
