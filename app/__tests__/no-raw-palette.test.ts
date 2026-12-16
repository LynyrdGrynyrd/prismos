import fs from 'node:fs';
import path from 'node:path';
import baseline from './raw-palette-baseline.json';

/**
 * Status colors come from the state tokens through shared/components/status-tone.ts, not from
 * hand-picked palette classes (docs/reference/design-system.md). This test holds each production
 * file's count of raw palette classes (text-red-600, dark:bg-amber-950, bg-navy-800 ...) to its
 * baseline: a new one fails, and a file that drops some must lower its baseline, so counts only fall.
 */
const ROOTS = ['app', 'composition', 'modules', 'platform', 'shared'];
const HUES =
  'red|green|blue|amber|emerald|rose|slate|gray|yellow|orange|sky|indigo|purple|teal|cyan|lime|zinc|neutral|stone|violet|fuchsia|pink|navy|warm-[a-z]+';
const RAW_PALETTE = new RegExp(`\\b(?:text|bg|border|ring|fill|stroke|outline|divide)-(?:${HUES})-\\d{2,3}\\b`, 'g');

function productionFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' || full === path.join('composition', 'testing') ? [] : productionFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

function counts(): Record<string, number> {
  const result: Record<string, number> = {};
  for (const file of ROOTS.flatMap(productionFiles)) {
    const n = fs.readFileSync(file, 'utf8').match(RAW_PALETTE)?.length ?? 0;
    if (n > 0) result[file.split(path.sep).join('/')] = n;
  }
  return result;
}

it('adds no raw palette class, and keeps the baseline as low as the code', () => {
  const now = counts();
  const allowed: Record<string, number> = baseline;
  const grew = Object.entries(now).filter(([file, n]) => n > (allowed[file] ?? 0));
  const fell = Object.entries(allowed).filter(([file, n]) => (now[file] ?? 0) < n);
  expect(grew.map(([file, n]) => `${file}: ${n} raw palette classes, baseline ${allowed[file] ?? 0}. Use the tone helper.`)).toEqual([]);
  expect(fell.map(([file, n]) => `${file}: down to ${now[file] ?? 0} from ${n}. Lower its baseline in raw-palette-baseline.json.`)).toEqual([]);
});
