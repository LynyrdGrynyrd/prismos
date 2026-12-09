#!/usr/bin/env node
// Fails when a current doc names a repo path that does not exist, so agent docs cannot
// silently drift from the code. Checks `backticked` paths (from the repo root) and
// markdown links (from the doc's folder). Usage: node scripts/check-doc-paths.mjs [doc ...]

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');

// Current docs. docs/plans/ and the dated audits in docs/architecture/ are history:
// they may name files that have since been deleted, as may docs/architecture/persistence.md
// (marked historical). docs/reference/source-code-guide.md
// lists paths in the external apps PrismOS was ported from, not in this repo.
const CURRENT_DOCS = [
  'AGENTS.md',
  'CLAUDE.md',
  'GLOSSARY.md',
  'README.md',
  'docs/agent-harness.md',
  'docs/symphony.md',
  'docs/self-hosting.md',
  'docs/architecture/dependency-audit.md',
  ...readdirSync(join(root, 'docs/reference'))
    .filter((name) => name !== 'source-code-guide.md')
    .map((name) => `docs/reference/${name}`),
];

// A path git ignores may be absent on purpose: Report 09, a local database.
function gitIgnores(path) {
  return spawnSync('git', ['check-ignore', '-q', '--no-index', path], { cwd: root }).status === 0;
}

const TOP_LEVEL = new Set(readdirSync(root).filter((name) => !name.startsWith('.') && name !== 'node_modules'));
// Folders the ADR 0001 move emptied: a doc naming a path under them is stale, so they still count as roots.
const REMOVED = new Set(['lib', 'store', 'types', 'components', 'hooks', 'data']);

function candidates(markdown) {
  const found = [];
  for (const [, span] of markdown.matchAll(/`([^`\n]+)`/g)) found.push({ text: span, fromDoc: false });
  for (const [, href] of markdown.matchAll(/\]\(([^)\s]+)\)/g)) found.push({ text: href, fromDoc: true });
  return found;
}

function asRepoPath({ text, fromDoc }, docDir) {
  if (/^[a-z]+:\/\//i.test(text) || text.startsWith('#') || text.startsWith('mailto:')) return null;
  // Drop a trailing line number or anchor: shared/lib/utils.ts:42, docs/x.md#section
  const path = text.replace(/#.*$/, '').replace(/:\d+(-\d+)?$/, '').replace(/\/$/, '');
  if (!path || /[\s*<>{}$|,]/.test(path)) return null; // commands, globs, placeholders, lists
  if (fromDoc) return relative(root, resolve(join(root, docDir), path));
  const first = path.split('/')[0];
  if (!TOP_LEVEL.has(first) && !REMOVED.has(first) && !path.startsWith('./')) return null; // not a repo path
  if (!path.includes('/') && !/\.[a-z]+$/i.test(path)) return null; // bare word, e.g. `lib`
  return path.replace(/^\.\//, '');
}

const docs = process.argv.length > 2 ? process.argv.slice(2) : CURRENT_DOCS;
let missing = 0;
for (const doc of docs) {
  const lines = readFileSync(join(root, doc), 'utf8').split('\n');
  lines.forEach((line, index) => {
    for (const candidate of candidates(line)) {
      const path = asRepoPath(candidate, dirname(doc));
      if (path && !existsSync(join(root, path)) && !gitIgnores(path)) {
        missing += 1;
        console.log(`${doc}:${index + 1}: ${path}`);
      }
    }
  });
}

console.log(`doc_paths checked=${docs.length} missing=${missing}`);
process.exit(missing > 0 ? 1 : 0);
