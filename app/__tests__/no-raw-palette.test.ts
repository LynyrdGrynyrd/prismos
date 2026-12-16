import fs from 'node:fs';
import path from 'node:path';

/**
 * Colors come from the theme tokens (app/globals.css): state tones through
 * shared/components/status-tone.ts, the brand through primary and accent, neutrals through muted
 * and foreground (docs/reference/design-system.md). No production file uses a raw palette class
 * (text-red-600, dark:bg-amber-950, bg-navy-800 ...): each would need its own dark variant and
 * contrast check.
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

it('uses no raw palette class', () => {
  expect(Object.entries(counts()).map(([file, n]) => `${file}: ${n} raw palette classes. Use a theme token.`)).toEqual([]);
});
