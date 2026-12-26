import fs from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { localStorageDAL } from '@/composition/data/dal-client';
import { setDAL } from '@/composition/store/dal-provider';
import { STORED_KEYS } from '@/platform/storage/client-storage';

import { replaceAll } from '../replace-all';
import type { ReplaceAllSnapshotInput } from '../replace-all-snapshot';

const [first, second] = DEMO_SETS;
if (!second) throw new Error('replaceAll tests need two demo sets');
const snapshotOf = (demo: typeof first): ReplaceAllSnapshotInput => ({
  projects: demo.projects,
  ideas: demo.ideas,
  portfolio: demo.portfolio,
  gateReviews: [],
  postLaunchReviews: [],
  scenarios: [],
});

function storedKeys(): Record<string, string | null> {
  return Object.fromEntries(STORED_KEYS.map((key) => [key, window.localStorage.getItem(key)]));
}

describe('replaceAll (localStorage)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    setDAL(localStorageDAL);
    await replaceAll(snapshotOf(first));
    window.localStorage.setItem('prismos-reviewer-name', 'Dana');
    window.localStorage.setItem('prismos-portfolio-analytics', '{"runs":1}');
  });

  it('changes nothing when the snapshot fails to parse', async () => {
    const before = storedKeys();
    const broken = { ...snapshotOf(second), projects: [{ ...second.projects[0], id: 42 }] };

    // @ts-expect-error -- an invalid snapshot, as an import file could hold
    await expect(replaceAll(broken)).rejects.toThrow();

    expect(storedKeys()).toEqual(before);
  });

  it('restores every key when a write fails part-way', async () => {
    const before = storedKeys();
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      // The third key's new value never fits; its old one, put back, does.
      if (key === 'prismos-prism-portfolio' && value !== before[key]) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      setItem.call(this, key, value);
    });

    await expect(replaceAll(snapshotOf(second!))).rejects.toThrow('storage is full');

    vi.restoreAllMocks();
    expect(storedKeys()).toEqual(before);
  });

  it('removes the reviewer name and analytics when asked to forget this browser', async () => {
    await replaceAll(snapshotOf(second!), { forgetBrowserData: true });

    expect(window.localStorage.getItem('prismos-reviewer-name')).toBeNull();
    expect(window.localStorage.getItem('prismos-portfolio-analytics')).toBeNull();
    expect(await localStorageDAL.projects.list()).toHaveLength(second!.projects.length);
  });
});

describe('STORED_KEYS', () => {
  // Literals that are not localStorage keys: a download name, entries inside the app-settings key,
  // and a CSS class.
  const NOT_KEYS = new Set(['prismos-export', 'prismos-migration-done', 'prismos-demo-seeded', 'pippin-tour-popover']);

  function sourceFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full);
      return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
    });
  }

  it('clears the objectives when the snapshot carries none', async () => {
    window.localStorage.setItem(
      'prismos-objectives',
      JSON.stringify([{ id: 'okr-a', portfolioId: 'p', title: 'A', owner: '', period: '', sortOrder: 0, keyResults: [], createdAt: 'x', updatedAt: 'x' }]),
    );
    await replaceAll(snapshotOf(second));
    expect(JSON.parse(window.localStorage.getItem('prismos-objectives') ?? 'null')).toEqual([]);
  });

  it("refuses scorecards the database's keys would refuse, and changes nothing", async () => {
    const project = second.projects[0]!.id;
    const scorecard = {
      id: 'sc-1',
      projectId: project,
      kind: 'vbs-2023' as const,
      gateNumber: 3,
      raters: [],
      createdAt: '2026-12-12T00:00:00.000Z',
      updatedAt: '2026-12-12T00:00:00.000Z',
    };
    const before = storedKeys();

    for (const scorecards of [
      [scorecard, { ...scorecard, gateNumber: 4 }],
      [scorecard, { ...scorecard, id: 'sc-2' }],
      [{ ...scorecard, projectId: 'not-in-the-snapshot' }],
    ]) {
      await expect(replaceAll({ ...snapshotOf(second), scorecards })).rejects.toThrow();
      expect(storedKeys()).toEqual(before);
    }

    await replaceAll({ ...snapshotOf(second), scorecards: [scorecard, { ...scorecard, id: 'sc-2', gateNumber: 4 }] });
    expect(JSON.parse(window.localStorage.getItem('prismos-scorecards') ?? '[]')).toHaveLength(2);
  });

  it('lists every storage key the source names, under either name of the app', () => {
    const root = path.resolve(__dirname, '../../..');
    const literals = ['app', 'modules', 'composition', 'platform', 'shared']
      .flatMap((dir) => sourceFiles(path.join(root, dir)))
      .flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(/'((?:prismos|pippin)-[a-z0-9-]+)'/g)].map((match) => match[1]));
    const keys: readonly string[] = STORED_KEYS;

    // A floor that proves the scan finds keys at all, not a count to keep up to date.
    expect(literals.length).toBeGreaterThan(20);
    expect([...new Set(literals)].filter((literal) => literal !== undefined && !NOT_KEYS.has(literal) && !keys.includes(literal))).toEqual([]);
  });
});
