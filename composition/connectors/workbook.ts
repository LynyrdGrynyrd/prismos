import { strToU8, zipSync } from 'fflate';
import type { ProjectSummarySchema } from '@/composition/mcp/portfolio-answers';
import type { PrismProject } from '@/modules/projects/model';
import type * as z from '@/shared/lib/zod';

type Project = z.output<typeof ProjectSummarySchema>;
type Value = string | number | null | undefined;

type Column<Row> = [string, number, (p: Row) => Value];

// The same ordered v1 answers in both the interactive download and the standalone connector.
const columns: Column<Project>[] = [
  ['Project', 45, p => p.name],
  ['Stage', 20, p => p.stage],
  ['Gate number', 15, p => p.gateNumber],
  ['Status', 15, p => p.status],
  ['Innovation type', 19, p => p.innovationType],
  ['Lead', 24, p => p.lead],
  ['Next gate date', 17, p => p.nextGateDate],
  ['ECV (USD)', 18, p => p.ecv],
  ['ECV unavailable', 44, p => p.noEcvReason],
  ['Unconfirmed inputs', 30, p => p.unconfirmedEcvInputs?.join(', ')],
  ['Missing costs', 36, p => p.missingCosts],
  ['Resources remaining', 23, p => p.resourcesRemaining],
  ['Unit', 15, p => p.resourcesRemainingUnit],
  ['PI', 12, p => p.productivityIndex],
  ['Rank', 10, p => p.rank],
  ['Reason unranked', 44, p => p.noRankReason],
  ['PRISM score', 17, p => p.prismScore],
  ['Project ID', 40, p => p.id],
  ['Project version', 29, p => p.version],
];

function cell(value: Value, reference: string): string {
  if (value == null) return '';
  if (typeof value === 'number') return `<c r="${reference}" t="n"><v>${value}</v></c>`;
  // Excel decodes _xHHHH_ in strings. Escape that prefix before escaping the XML itself.
  const text = value.replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_')
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
}

const spec = 'http://schemas.openxmlformats.org';
const relationships = `${spec}/officeDocument/2006/relationships`;
const sheetType = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

export function columnName(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
}

function sheet<Row>(entries: readonly Row[], columns: Column<Row>[]) {
  if (entries.length >= 1_048_576) throw new Error('This report exceeds the Excel row limit.');
  const widths = columns.map(([, width], i) =>
    `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('');
  const rows = [undefined, ...entries].map((project, i) => {
    const cells = columns.map(([title, , read], j) =>
      cell(project === undefined ? title : read(project), `${columnName(j)}${i + 1}`)).join('');
    return `<row r="${i + 1}">${cells}</row>`;
  });
  const spreadsheet = `${spec}/spreadsheetml/2006/main`;
  return strToU8(`<worksheet xmlns="${spreadsheet}">
      <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
      <cols>${widths}</cols><sheetData>${rows.join('')}</sheetData>
      <autoFilter ref="A1:${columnName(columns.length - 1)}${rows.length}"/>
    </worksheet>`);
}

function links(type: string, targets: string[]) {
  return strToU8(`<Relationships xmlns="${spec}/package/2006/relationships">
    ${targets.map((target, i) => `<Relationship Id="rId${i + 1}" Type="${relationships}/${type}" Target="${target}"/>`).join('')}
  </Relationships>`);
}

/** Only the interactive download can opt into source excerpts. The connector sees just the API rows. */
export function projectWorkbook(projects: readonly Project[], originals: readonly PrismProject[] = []) {
  const sheets = [{ name: 'Projects', bytes: sheet(projects, columns) }];
  const evidence = new Map(originals.map(p => [p.id, p.financials.importEvidence]));
  const sources = projects.flatMap(project => (evidence.get(project.id) ?? []).map(source => ({ project, source })));
  if (sources.length) {
    sheets.push({ name: 'Imported sources', bytes: sheet(sources, [
      ['Project', 45, row => row.project.name],
      ['Input', 28, row => row.source.field],
      ['Original heading', 30, row => row.source.label],
      ['Choice at import', 18, row => row.source.selected ? 'Selected' : 'Alternative'],
      ['Value at import', 22, row => row.source.value],
      ['Original text', 44, row => row.source.raw],
      ['File', 34, row => row.source.file],
      ['Location', 36, row => row.source.location],
      ['Project ID', 40, row => row.project.id],
      ['Project version', 29, row => row.project.version],
    ]) });
  }
  const paths = sheets.map((_, i) => `worksheets/sheet${i + 1}.xml`);
  const spreadsheet = `${spec}/spreadsheetml/2006/main`;
  return zipSync({
    '[Content_Types].xml': strToU8(`<Types xmlns="${spec}/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${sheetType}.sheet.main+xml"/>
      ${paths.map(path => `<Override PartName="/xl/${path}" ContentType="${sheetType}.worksheet+xml"/>`).join('')}
    </Types>`),
    '_rels/.rels': links('officeDocument', ['xl/workbook.xml']),
    'xl/_rels/workbook.xml.rels': links('worksheet', paths),
    'xl/workbook.xml': strToU8(`<workbook xmlns="${spreadsheet}" xmlns:r="${relationships}">
      <sheets>${sheets.map(({ name }, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
    </workbook>`),
    ...Object.fromEntries(sheets.map(({ bytes }, i) => [`xl/${paths[i]}`, bytes])),
  });
}
