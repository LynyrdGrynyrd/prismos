import { unzipSync } from 'fflate/browser';

export interface GridRow {
  index: number;
  cells: string[];
}

export type Grid = { sheet: string; rows: GridRow[] };
export type Page = Grid | { lines: (string | Grid)[]; slide?: number };
type IsHeader = (cells: string[]) => boolean;

function elements(parent: Document | Element, tag: string) {
  return Array.from(parent.getElementsByTagNameNS('*', tag));
}

const MAX_XML_BYTES = 12 * 1024 ** 2;
const MAX_TEXT_CHARS = 12 * 1024 ** 2;
const MAX_PARAGRAPHS = 20_000;

function text(node: Element) {
  // Formatting splits a number across runs. A line break or tab may separate two numbers.
  // Stop at nested paragraphs so deeply nested <p> trees stay linear instead of O(N^2).
  const out: string[] = [];
  const stack: Node[] = [];
  for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]!);
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current.nodeType !== 1) continue;
    const el = current as Element;
    const local = el.localName;
    if (local === 'p') continue;
    if (local === 't') {
      out.push(el.textContent ?? '');
      continue;
    }
    if (local === 'br' || local === 'cr') out.push('\n');
    else if (local === 'tab') out.push('\t');
    for (let i = el.childNodes.length - 1; i >= 0; i--) stack.push(el.childNodes[i]!);
  }
  return out.join('');
}

function irregular(row: Element) {
  // Word can omit cells entirely, while PowerPoint marks continuations on the cell itself.
  return ['gridSpan', 'gridBefore', 'hMerge', 'vMerge'].some((tag) => elements(row, tag).length)
    || elements(row, 'tc').some((cell) => ['gridSpan', 'rowSpan', 'hMerge', 'vMerge'].some((attr) => cell.hasAttribute(attr)));
}

/** Substitute each project grid once, without renumbering the surrounding paragraphs. */
function paragraphs(page: Document, isHeader: IsHeader, slide?: number) {
  const parts = elements(page, 'p');
  if (parts.length > MAX_PARAGRAPHS) throw new Error('Split the document into 20,000 paragraphs or fewer.');
  const lines: (string | Grid)[] = parts.map(text);
  const positions = new Map(parts.map((part, i) => [part, i]));
  for (const [i, table] of elements(page, 'tbl').entries()) {
    const sheet = `${slide ? `Slide ${slide} · ` : ''}Table ${i + 1}`;
    if (elements(table, 'tbl').length) throw new Error(`${sheet} has nested tables. Separate them before importing.`);
    const source = elements(table, 'tr');
    const rows = source.map((row, j) => {
      const cells = elements(row, 'tc').map((cell) => elements(cell, 'p').map(text).join('\n').trim());
      if (cells.length > 512) throw new Error('Keep the first 512 columns or fewer.');
      return { cells, index: j + 1 };
    });
    const header = rows.findIndex(({ cells }) => isHeader(cells));
    if (header >= 0) {
      if (source.slice(header).some(irregular)) throw new Error(`${sheet} has merged or offset cells. Unmerge them before importing.`);
      const paragraphs = elements(table, 'p');
      for (const part of paragraphs) lines[positions.get(part)!] = '';
      lines[positions.get(paragraphs[0]!)!] = { sheet, rows };
      continue;
    }
    // A vertical two-cell row can hold one label and value. Keep the value paragraph's index.
    for (const row of source) {
      const cells = elements(row, 'tc');
      if (cells.length !== 2) continue;
      const [first, second] = cells.map((cell) => elements(cell, 'p'));
      if (first?.length !== 1 || second?.length !== 1) continue;
      const label = positions.get(first[0]!)!;
      const value = positions.get(second[0]!)!;
      const key = text(first[0]!);
      if (key.includes(':') || !lines[value]) continue;
      lines[value] = `${key}: ${lines[value]}`;
      lines[label] = '';
    }
  }
  return lines;
}

/** Keep original row and column coordinates even when Excel omits empty cells. */
function spreadsheet(sheet: Document, strings: string[], budget: { chars: number }): GridRow[] {
  let previous = 0;
  return elements(sheet, 'row').map((row) => {
    const cells: string[] = [];
    let index = row.hasAttribute('r') ? Number(row.getAttribute('r')) : undefined;
    for (const cell of elements(row, 'c')) {
      const reference = cell.getAttribute('r');
      const address = /^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(reference ?? '');
      let column = cells.length;
      if (reference !== null && !address) throw new Error('Invalid cell reference. Re-export the worksheet.');
      if (address) {
        index ??= Number(address[2]);
        column = Array.from(address[1]!).reduce((n, char) => n * 26 + char.charCodeAt(0) - 64, 0) - 1;
        if (index !== Number(address[2]) || cells[column] !== undefined) {
          throw new Error(`Inconsistent or duplicate cell reference ${reference}. Re-export the worksheet.`);
        }
      }
      if (column >= 512) throw new Error('Keep the first 512 columns or fewer.');
      const value = elements(cell, 'v')[0]?.textContent ?? '';
      const formula = elements(cell, 'f')[0];
      const type = cell.getAttribute('t');
      // A cached formula may predate the values in the workbook. Never recalculate or accept it.
      let cellText: string;
      if (formula) cellText = `=${formula.textContent}`;
      else if (type === 's') cellText = /^\d+$/.test(value) ? strings[Number(value)] ?? '' : '';
      else if (type === 'inlineStr') cellText = text(cell);
      else cellText = type === 'b' || type === 'e' ? `=${value}` : value;
      cells[column] = cellText;
      budget.chars += cellText.length;
      if (budget.chars > MAX_TEXT_CHARS) throw new Error('Split the file into smaller documents (12 MB of text at most).');
    }
    index ??= previous + 1;
    if (!Number.isInteger(index) || index <= previous || index > 1048576) throw new Error('Invalid worksheet row number.');
    previous = index;
    return { index, cells };
  });
}

/** Resolve actual worksheet and slide order. Office may keep slide6.xml as the first slide after a reorder. */
export function readOffice(data: Uint8Array, kind: string, isHeader: IsHeader): Page[] {
  let expanded = 0;
  let entries = 0;
  const parts = unzipSync(data, {
    filter({ name, originalSize, size }) {
      if (++entries > 5000) throw new Error('Too many parts in the Office file.');
      if (!/^(?:word\/document|xl\/(?:workbook|sharedStrings|worksheets\/sheet\d+)|ppt\/(?:presentation|slides\/slide\d+))\.xml$|^(?:ppt\/_rels\/presentation|xl\/_rels\/workbook)\.xml\.rels$/.test(name)) return false;
      expanded += Math.max(size, originalSize);
      if (expanded > MAX_XML_BYTES) throw new Error('Split the file into smaller documents (12 MB of XML at most).');
      return true;
    },
  });
  const actualExpanded = Object.values(parts).reduce((total, part) => total + part.byteLength, 0);
  if (actualExpanded > MAX_XML_BYTES) throw new Error('Split the file into smaller documents (12 MB of XML at most).');
  function documentAt(path: string): Document {
    const part = Object.hasOwn(parts, path) ? parts[path] : undefined;
    if (!part) throw new Error(`Missing ${path}.`);
    const xml = new TextDecoder('utf-8', { fatal: true }).decode(part);
    if (/<!DOCTYPE/i.test(xml)) throw new Error('Unsupported XML declaration.');
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    if (elements(parsed, 'parsererror').length) throw new Error(`Cannot read ${path}.`);
    return parsed;
  }
  if (kind === 'docx') return [{ lines: paragraphs(documentAt('word/document.xml'), isHeader) }];

  const deck = kind === 'pptx';
  const folder = deck ? 'ppt' : 'xl';
  const manifest = deck ? 'presentation.xml' : 'workbook.xml';
  const contents = documentAt(`${folder}/${manifest}`);
  const relations = documentAt(`${folder}/_rels/${manifest}.rels`);
  const paths = new Map(elements(relations, 'Relationship').map((rel) => [rel.getAttribute('Id'), rel.getAttribute('Target')]));
  const strings = !deck && Object.hasOwn(parts, 'xl/sharedStrings.xml') ? elements(documentAt('xl/sharedStrings.xml'), 'si').map(text) : [];
  const pages = elements(contents, deck ? 'sldId' : 'sheet');
  if (pages.length > 250) throw new Error('Split the document into 250 sheets or slides at most.');
  const seenTargets = new Set<string>();
  const textBudget = { chars: 0 };
  return pages.map((entry, i) => {
    const relation = Array.from(entry.attributes).find((attr) => attr.localName === 'id' && attr.prefix);
    const path = relation && paths.get(relation.value);
    if (!path) throw new Error('The Office file is missing a sheet or slide reference.');
    const target = path.startsWith('/') ? path.slice(1) : `${folder}/${path}`;
    if (seenTargets.has(target)) throw new Error('The Office file references the same sheet or slide more than once.');
    seenTargets.add(target);
    const page = documentAt(target);
    if (deck) return { lines: paragraphs(page, isHeader, i + 1), slide: i + 1 };
    return { rows: spreadsheet(page, strings, textBudget), sheet: entry.getAttribute('name') ?? `Sheet ${i + 1}` };
  });
}
