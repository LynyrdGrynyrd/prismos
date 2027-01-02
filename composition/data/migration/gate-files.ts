import { InnovationTypeSchema, PROJECT_NAME_MAX, PrismProjectStatusSchema, StageGateStageSchema } from '@/modules/projects/model';
import type { ProjectFinancials } from '@/modules/financials/model';
import {
  CSV_COLUMNS, csvNameKey, findSeparator, parseAmount, parseCsv, parseProbability, withDecimalPoint,
  type CsvColumn,
} from '../csv-import';
import { decodeImportFile } from '../read-import-file';
import type { Grid, Page } from './office';

export type Evidence = NonNullable<ProjectFinancials['importEvidence']>[number];
export type Source = Pick<Evidence, 'file' | 'location' | 'label' | 'raw'>;
export type Input = { field: CsvColumn; sources: (Source & { value: string })[] };
export interface GateFiles {
  files: string[];
  projects: { name: string; fields: Input[] }[];
  skipped: (Source & { project?: string; reason: string })[];
  /** Keep individual locations for the report, even where a later source fills the gap. */
  blanks: (Source & { project: string })[];
  missing: (Source & { project: string })[];
}

// Only unambiguous inputs. In particular, a reported Ps, Pt, ECV or score never becomes an input.
const aliases = new Map<string, CsvColumn>([
  ...CSV_COLUMNS.map((column) => [column.replaceAll('_', ''), column] as const),
  ['project', 'name'], ['projectname', 'name'], ['projecttitle', 'name'],
  ['projectdescription', 'description'], ['projectstartdate', 'start_date'],
  ['projectlead', 'lead'], ['projectmanager', 'lead'], ['projectleadname', 'lead'], ['projectmanagername', 'lead'],
  ['projectsponsor', 'sponsor'], ['projectsponsorname', 'sponsor'],
  ['projectstatus', 'status'], ['pipelinestatus', 'status'], ['currentstatus', 'status'],
  ['projectstage', 'stage'], ['pipelinestage', 'stage'], ['currentstage', 'stage'],
  ['gate', 'gate_number'], ['gate#', 'gate_number'], ['currentgate', 'gate_number'], ['currentgatenumber', 'gate_number'],
  ['technologyreadinesslevel', 'trl'],
  ['payoff', 'payoff_pv'], ['presentvalue', 'payoff_pv'],
  ['devcost', 'development_cost'], ['developmentestimate', 'development_cost'],
  ['testingcost', 'validation_cost'], ['validationestimate', 'validation_cost'],
  ['launchcost', 'commercialization_cost'], ['commercialisationcost', 'commercialization_cost'],
  ['scopingcost', 'feasibility_cost'], ['feasibilityestimate', 'feasibility_cost'],
  ['pc', 'prob_commercial_success'], ['pd', 'prob_development'], ['pvvalidation', 'prob_validation'],
  ['pf', 'prob_feasibility'], ['commercialsuccessprobability', 'prob_commercial_success'],
  ['probabilityofcommercialsuccess', 'prob_commercial_success'],
  ['developmentprobability', 'prob_development'], ['validationprobability', 'prob_validation'],
  ['feasibilityprobability', 'prob_feasibility'],
]);

const compact = (text: string) => text.toLowerCase().replace(/[\s_-]/g, '');

export function fieldOf(label: string): CsvColumn | undefined {
  if (label === 'Pv') return 'prob_validation';
  if (label === 'PV') return 'payoff_pv';
  const key = compact(label.replace(/\s*\((?:\$|usd)\)$/i, ''));
  const field = aliases.get(key);
  if (field) return field;
  // Only expand estimates of an explicit stage cost. Never allocate a total or a budget.
  const cost = aliases.get(key.replace(/^estimated|estimate$/g, ''));
  return cost?.endsWith('_cost') ? cost : undefined;
}

const options: Partial<Record<CsvColumn, readonly string[]>> = {
  stage: StageGateStageSchema.options,
  status: PrismProjectStatusSchema.options,
  innovation_type: InnovationTypeSchema.options,
};

function normalized(field: CsvColumn, raw: string, decimalComma: boolean): string | null {
  if (/^=/.test(raw)) return null;
  const choices = options[field];
  if (choices) return choices.find((choice) => compact(choice) === compact(raw)) ?? null;
  if (field === 'gate_number' || field === 'trl') {
    const digits = field === 'gate_number' ? raw.replace(/^gate\s*#?\s*/i, '') : raw;
    return /^\d+$/.test(digits) && Number.isSafeInteger(Number(digits)) ? String(Number(digits)) : null;
  }
  const probability = field.startsWith('prob_');
  if (!(probability || field === 'payoff_pv' || field.endsWith('_cost'))) return raw;
  const text = decimalComma ? withDecimalPoint(raw) : raw;
  // An accounting dash is ambiguous in minutes and old gate decks.
  if (!text || !/\d/.test(text) || /[\r\n\t]/.test(text)) return null;
  const value = probability ? parseProbability(text) : parseAmount(text);
  if (value === null || value < 0 || value > Number.MAX_SAFE_INTEGER) return null;
  return String(value);
}

function columnName(index: number) {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + (n - 1) % 26) + name;
  }
  return name;
}

type RecordSource = (name: string, source: Source) => void;

const isName = (label = '') => fieldOf(label.trim()) === 'name';

/** Distinguish a project grid from a two-column list such as "Project | Seafoam". */
function isGridHeader(cells: string[]) {
  return cells.some(isName) && cells.some((label) => {
    const field = fieldOf(label.trim());
    return field && field !== 'name';
  });
}

function readTable(file: string, { sheet, rows }: Grid, record: RecordSource) {
  let headers: string[] = [];
  const inputColumns = new Map<CsvColumn, number>();
  let projectColumn = -1;
  for (const { index, cells } of rows) {
    // A later gate review may repeat the header with a different set or order of fields.
    if (cells.some(isName) && (projectColumn < 0 || isGridHeader(cells) || !cells.some((cell) => /\d/.test(cell)))) {
      headers = cells.map((label) => label.trim());
      projectColumn = headers.findIndex(isName);
      if (headers.slice(projectColumn + 1).some(isName)) throw new Error('Keep just one project name column.');
      // Scan at most one blank per known field, even when the export repeats a heading.
      inputColumns.clear();
      headers.forEach((label, i) => {
        const field = fieldOf(label);
        if (field && field !== 'name' && !inputColumns.has(field)) inputColumns.set(field, i);
      });
      continue;
    }
    const name = cells[projectColumn] ?? '';
    if (projectColumn >= 0 && cells.length > headers.length && cells.slice(headers.length).some((cell) => cell.trim())) {
      throw new Error(`Row ${index} is wider than its header. Check delimiters and quote any amount with commas.`);
    }
    const location = (i: number) => `${sheet ? sheet + '!' : ''}${columnName(i)}${index}`;
    cells.forEach((cell, i) => {
      if (i === projectColumn || !cell.trim()) return;
      record(name, { file, location: location(i), label: headers[i] || 'Unlabelled', raw: cell.trim() });
    });
    // A sparse worksheet can omit the cell entirely. Only a named column on a data row locates a gap.
    if (name.trim()) {
      for (const i of inputColumns.values()) {
        if (!cells[i]?.trim()) record(name, { file, location: location(i), label: headers[i]!, raw: '' });
      }
    }
  }
  return projectColumn >= 0;
}

function readLines(file: string, lines: (string | Grid)[], unit: string, record: RecordSource, slide?: number) {
  let name = '';
  lines.forEach((line, i) => {
    if (typeof line !== 'string') {
      readTable(file, line, record);
      name = '';
      return;
    }
    const location = slide ? `Slide ${slide}` : `${unit} ${i + 1}`;
    for (const term of line.split(';')) {
      const trimmed = term.trim();
      const splitAt = trimmed.search(/[:=\t]/);
      const label = splitAt > 0 ? trimmed.slice(0, splitAt).trim() || 'Unlabelled' : 'Unlabelled';
      const raw = splitAt > 0 ? trimmed.slice(splitAt + 1).trim() : trimmed;
      if (fieldOf(label) === 'name') name = raw;
      else if (raw || fieldOf(label)) record(name, { file, location, label, raw });
    }
  });
}

async function pagesOf(file: File, kind: string) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (kind === 'csv' || kind === 'txt' || kind === 'tsv') {
    const decoded = decodeImportFile(bytes, file.name, 'csv');
    if ('error' in decoded) throw new Error(decoded.error);
    if (kind === 'txt') return { pages: [{ lines: decoded.text.split(/\r\n?|\n/) }], decimalComma: false };
    const { body, separator: initial } = findSeparator(decoded.text);
    const offset = body === decoded.text ? 1 : 2;
    let separator = initial;
    let table = parseCsv(body, separator);
    // A title before the header can hide the delimiter. Respect any explicit sep= declaration.
    if (offset === 1 && !table.some(isGridHeader)) {
      for (const candidate of [';', '\t', ','] as const) {
        if (candidate === initial || !body.includes(candidate)) continue;
        const alternative = parseCsv(body, candidate);
        if (!alternative.some(isGridHeader)) continue;
        if (separator !== initial) throw new Error('Specify one delimiter with a sep= line.');
        separator = candidate;
        table = alternative;
      }
    }
    const rows = table.map((cells, i) => ({ cells, index: i + offset }));
    return { pages: [{ rows, sheet: '' }], decimalComma: separator === ';' };
  }
  if (!['xlsx', 'pptx', 'docx'].includes(kind)) throw new Error('Choose CSV, TSV, XLSX, PPTX, DOCX or TXT.');
  const { readOffice } = await import('./office');
  return { pages: readOffice(bytes, kind, isGridHeader), decimalComma: false };
}

/** Keep all candidates across files until the user has reviewed the differing values. */
export async function readGateFiles(files: File[]): Promise<GateFiles> {
  if (files.length > 20 || files.reduce((size, file) => size + file.size, 0) > 10 * 1024 ** 2) {
    throw new Error('Choose up to 20 files totalling at most 10 MB.');
  }
  if (new Set(files.map((file) => file.name)).size !== files.length) throw new Error('Give each file a distinct name for source links.');
  const projects = new Map<string, GateFiles['projects'][number]>();
  const skipped: GateFiles['skipped'] = [];
  const blanks: GateFiles['blanks'] = [];
  let count = 0;
  let visited = 0;
  for (const file of files) {
    const kind = file.name.split('.').at(-1)!.toLowerCase();
    try {
      const { pages, decimalComma }: { pages: Page[]; decimalComma: boolean } = await pagesOf(file, kind);
      const record: RecordSource = (title, source) => {
        const name = title.trim();
        const { label, raw, location } = source;
        const field = fieldOf(label);
        const validName = name && name.length <= PROJECT_NAME_MAX && !name.startsWith('=');
        if (!raw) {
          if (!field || !validName) return;
          if (blanks.length >= 5000 * (CSV_COLUMNS.length - 1)) throw new Error('Split the file into smaller batches of project rows.');
          blanks.push({ ...source, project: name });
          return;
        }
        if (++visited > 50_000) throw new Error('Split the file into smaller batches of cells.');
        if (!field && label === 'Unlabelled' && !/\d/.test(raw)) return;
        if (++count > 5000) throw new Error('Split the import into batches of 5,000 inputs or fewer.');
        if (!validName) {
          skipped.push({ ...source, reason: 'Missing or invalid project name' });
          return;
        }
        if (!field || raw.length > 2000 || label.length > 160 || location.length > 160 || file.name.length > 255) {
          skipped.push({ ...source, project: name, reason: field ? 'Source too long' : 'Unknown field or calculated result' });
          return;
        }
        const values = field.startsWith('prob_') || field.endsWith('_cost') || field === 'payoff_pv'
          ? raw.split(/\s+(?:or|versus|vs\.?|\/)\s+/i)
          : [raw];
        const readings = values.map((part) => normalized(field, part, decimalComma));
        if (!readings.every((value) => value !== null)) {
          const reason = raw.startsWith('=') ? 'Formula or unsupported spreadsheet value'
            : options[field] ? `Use one of ${options[field].join(', ')}` : 'Check the value or units';
          skipped.push({ ...source, project: name, reason });
          return;
        }
        const key = csvNameKey(name);
        const project = projects.get(key) ?? { name, fields: [] as Input[] };
        const input = project.fields.find((entry) => entry.field === field);
        const sources = readings.map((value) => ({ ...source, value }));
        if (input) input.sources.push(...sources);
        else project.fields.push({ field, sources });
        projects.set(key, project);
      };
      let readable = false;
      for (const page of pages) {
        if ('rows' in page) {
          if (readTable(file.name, page, record)) readable = true;
        } else {
          readLines(file.name, page.lines, kind === 'txt' ? 'Line' : 'Paragraph', record, page.slide);
          readable = true;
        }
      }
      if (!readable) throw new Error('Include a table with a Project or Name column.');
    } catch (error) {
      throw new Error(`${file.name} — ${error instanceof Error ? error.message : 'Could not read this file.'}`);
    }
  }
  // A later file can supply a missing quote, including an explicit zero. A blank is never evidence.
  const seen = new Set<string>();
  const missing = blanks.filter(({ project, label }) => {
    const key = csvNameKey(project);
    const field = fieldOf(label);
    const pair = JSON.stringify([key, field]);
    if (seen.has(pair)) return false;
    seen.add(pair);
    return !projects.get(key)?.fields.some((input) => input.field === field);
  });
  return { files: files.map((file) => file.name), projects: [...projects.values()], skipped, blanks, missing };
}
