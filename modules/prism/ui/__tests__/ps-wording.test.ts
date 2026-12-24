import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Guard: the Ps disclaimer is PS_DISCLAIMER (modules/prism/model), rendered as is.
 * Hand-typed copies drifted into six wordings, one of which dropped "not disclosed".
 */
const ROOT = join(__dirname, '..', '..', '..', '..');
const COPY = /validation data \(Cooper|approximated from/;

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : tsxFiles(path);
    return entry.name.endsWith('.tsx') ? [path] : [];
  });
}

/**
 * Guard: a PRISM Ps shows through formatPs (modules/prism/model), one precision on every screen
 * (U-38). The ECV's Ps (Pc × Pt) is a probability to four decimals, in these files only.
 */
const HAND_FORMATTED_PS = /\b\w*[pP]s!?\.toFixed\(|formatPercent\(\s*(?:[A-Za-z_.]*\.)?\w*[pP]s\b/;
const ECV_PS_FILES = [
  'modules/financials/ui/EcvFormulaReference.tsx',
  'modules/financials/ui/ProbabilityInputs.tsx',
  'modules/methodology/ui/calculators/EcvGateCalculator.tsx',
];

describe('Ps precision', () => {
  it('is never hand-formatted in a component', () => {
    const handFormatted = ['app', 'modules', 'composition', 'shared']
      .flatMap((dir) => tsxFiles(join(ROOT, dir)))
      .filter((file) => HAND_FORMATTED_PS.test(readFileSync(file, 'utf8')))
      .map((file) => relative(ROOT, file))
      .filter((file) => !ECV_PS_FILES.includes(file));
    expect(handFormatted).toEqual([]);
  });
});

describe('Ps disclaimer wording', () => {
  it('is never typed into a component', () => {
    const copies = ['app', 'modules', 'composition', 'shared']
      .flatMap((dir) => tsxFiles(join(ROOT, dir)))
      .filter((file) => COPY.test(readFileSync(file, 'utf8')))
      .map((file) => relative(ROOT, file));
    expect(copies).toEqual([]);
  });
});
