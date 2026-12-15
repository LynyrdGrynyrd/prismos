import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { METHODOLOGY_FRAMEWORKS } from '../methodology-frameworks';

/**
 * Guards for the Success Screen (Cooper 1992), owner's decision of 2026-12-15 (report 32):
 * a calculator only, never on a financial screen; its disclaimer is SUCCESS_SCREEN_DISCLAIMER;
 * "NewProd", a name Cooper's firm registered, appears only in citations and one method sentence.
 */
const ROOT = join(__dirname, '..', '..', '..', '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const files = ['app', 'modules', 'composition', 'shared', 'platform'].flatMap((dir) => sourceFiles(join(ROOT, dir)));
const read = (file: string) => readFileSync(file, 'utf8');

describe('Success Screen guards', () => {
  it('is used by the calculator and its method page only', () => {
    const users = files
      .filter((file) => /SUCCESS_SCREEN|screenProbability|screenScore|SuccessScreenCalculator|success-screen'/.test(read(file)))
      .map((file) => relative(ROOT, file))
      .sort();
    expect(users).toEqual([
      'modules/methodology/model/methodology-frameworks.ts',
      'modules/methodology/ui/calculators/CalculatorSection.tsx',
      'modules/methodology/ui/calculators/SuccessScreenCalculator.tsx',
      'modules/strategy/model/index.ts',
      'modules/strategy/model/success-screen.ts',
    ]);
  });

  it('shows its disclaimer from the constant, never typed into a component', () => {
    const copies = files.filter((file) => file.endsWith('.tsx') && /never checked against outcomes/.test(read(file)));
    expect(copies.map((file) => relative(ROOT, file))).toEqual([]);
  });

  it('names NewProd only in citations and one method sentence', () => {
    expect(files.filter((file) => file.endsWith('.tsx') && /\bnewprod\b/i.test(read(file))).map((file) => relative(ROOT, file))).toEqual([]);
    for (const framework of METHODOLOGY_FRAMEWORKS) {
      expect(`${framework.name} ${framework.shortName} ${framework.description}`).not.toMatch(/\bnewprod\b/i);
    }
    const screen = METHODOLOGY_FRAMEWORKS.find((framework) => framework.id === 'success-screen');
    expect(screen?.theory.match(/NewProd/g)).toHaveLength(1);
    expect(JSON.stringify(screen?.formula)).not.toMatch(/\bnewprod\b/i);
  });
});
