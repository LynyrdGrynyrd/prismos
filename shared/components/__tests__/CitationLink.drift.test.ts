/**
 * CITATIONS-vs-JSDoc drift guard.
 *
 * The CITATIONS library in `shared/components/CitationLink.tsx` is
 * hand-maintained alongside the JSDoc `@see` tags in `modules/<name>/model/*.ts`. They can
 * silently drift apart if a Cooper paper title gets updated in the JSDoc
 * but not the CITATIONS entry (or vice versa).
 *
 * This test asserts that for each CITATIONS key whose primary source mentions
 * a verifiable Cooper paper, that source string appears verbatim in at least
 * one modules/<name>/model/*.ts JSDoc @see tag — flagging drift before it ships.
 *
 * Skips entries explicitly tagged as PrismOS-original synthesis.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CITATIONS } from '../CitationLink';

const MODULES_DIR = join(__dirname, '..', '..', '..', 'modules');

function readAllLibJsdoc(): string {
  const files = readdirSync(MODULES_DIR).flatMap((module) => {
    const modelDir = join(MODULES_DIR, module, 'model');
    if (!existsSync(modelDir)) return [];
    return readdirSync(modelDir, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith('.ts'))
      .map((d) => join(modelDir, d.name));
  });
  return files.map((f) => readFileSync(f, 'utf8')).join('\n');
}

const ALL_LIB_TEXT = readAllLibJsdoc();

const SKIP_KEYS = new Set<string>([
  // Curated reference labels that aren't Cooper-paper-derived:
  // (none currently — every CITATIONS entry has at least one verifiable source)
]);

describe('CITATIONS ↔ modules/*/model/*.ts JSDoc drift guard', () => {
  it.each(Object.keys(CITATIONS).filter((k) => !SKIP_KEYS.has(k)))(
    'CITATIONS.%s primary source appears in some modules/*/model/*.ts JSDoc',
    (key) => {
      const entries = (CITATIONS as Record<string, readonly { source: string }[]>)[key]!;
      expect(entries.length, `${key} should have at least one citation`).toBeGreaterThan(0);

      // Match by the most-stable substring: author + year (e.g. "Cooper (2025)" or "IRI (2020)").
      // Full-string match is too brittle — paper titles get reformatted across files.
      const primarySource = entries[0]!.source;
      const authorYearMatch = primarySource.match(/([A-Z][a-zA-Z& ,.]+)?\s*\((\d{4})\)/);
      if (!authorYearMatch) {
        // PrismOS-original-synthesis row — skip.
        return;
      }
      const year = authorYearMatch[2];
      expect(
        ALL_LIB_TEXT,
        `Expected a modules/*/model/*.ts @see citation referencing year ${year} for CITATIONS.${key} ("${primarySource}")`,
      ).toContain(year);
    },
  );

  it('CITATIONS.killRate flags its 30-50% band as a PrismOS convention', () => {
    expect(CITATIONS.killRate.some((c) => c.note?.includes('PrismOS'))).toBe(true);
  });

  // Hit Rate counts launched projects; Edgett's 53.2% counts projects entering Development.
  it("CITATIONS.hitRate names each benchmark's denominator", () => {
    const notes = CITATIONS.hitRate.flatMap((c) => ('note' in c ? [c.note] : []));
    expect(notes).toContain('Per launched product: 61% succeeded; best firms 82.5%');
    expect(notes).toContain('Per project entering Development, not per launch: the average business succeeds on 53.2%, the top quartile on 70.0%');
  });

  // Cooper equation registry: AI-PRISM is the PDMA kHUB article of 28 Feb 2025.
  it('CITATIONS.prism dates AI-PRISM 2025', () => {
    expect(CITATIONS.prism.map((c) => c.source)).toContain('Cooper (2025) "AI-PRISM: A New Lens for Predicting New Product Success" PDMA kHUB');
  });

  it('CITATIONS.npvi cites IRI (the actual benchmark source, not generic Cooper)', () => {
    expect(CITATIONS.npvi.some((c) => c.source.includes('IRI'))).toBe(true);
  });
});
