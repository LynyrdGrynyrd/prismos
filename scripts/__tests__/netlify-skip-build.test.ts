import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Netlify runs `ignore` (netlify.toml) before each build: exit 0 skips it, any other exit builds.
// Owner, 2026-12-15: a production deploy costs credits, so a docs- or test-only change must not build.
const SCRIPT = path.resolve(__dirname, '../netlify-skip-build.sh');

function git(cwd: string, ...args: string[]): string {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout.trim();
}

/** A throwaway repo with one commit of app, docs and markdown files. */
function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skip-build-'));
  git(dir, 'init', '-q');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'test');
  const commit = (files: Record<string, string>): string => {
    for (const [name, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), text);
    }
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'change');
    return git(dir, 'rev-parse', 'HEAD');
  };
  const base = commit({ 'app/page.tsx': 'page', 'docs/research/log.md': 'log', 'README.md': 'readme' });
  return { dir, base, commit };
}

/** True when the script skips the build for this pair of commits. */
function skips(dir: string, cached: string | null, current: string): boolean {
  const env: NodeJS.ProcessEnv = { ...process.env, COMMIT_REF: current };
  if (cached === null) delete env['CACHED_COMMIT_REF'];
  else env['CACHED_COMMIT_REF'] = cached;
  return spawnSync('bash', [SCRIPT], { cwd: dir, env, encoding: 'utf8' }).status === 0;
}

describe('scripts/netlify-skip-build.sh', () => {
  it('skips a change to docs, markdown, tests or CI only', () => {
    const { dir, base, commit } = makeRepo();
    const head = commit({
      'docs/research/log.md': 'log 2',
      'AGENTS.md': 'agents',
      'e2e/reflow.spec.ts': 'spec',
      'playwright.engines.config.ts': 'config',
      '.github/workflows/ci.yml': 'ci',
      'modules/prism/model/__tests__/ps-model.test.ts': 'test',
      'shared/lib/format-utils.test.ts': 'test',
    });
    expect(skips(dir, base, head)).toBe(true);
  });

  it('builds when any changed file is outside docs and tests', () => {
    const { dir, base, commit } = makeRepo();
    expect(skips(dir, base, commit({ 'docs/research/log.md': 'log 2', 'app/page.tsx': 'page 2' }))).toBe(false);
    const { dir: dir2, base: base2, commit: commit2 } = makeRepo();
    expect(skips(dir2, base2, commit2({ 'netlify.toml': '[build]' }))).toBe(false);
  });

  it('builds when a deployed file is moved into docs', () => {
    const { dir, commit } = makeRepo();
    const deployed = commit({ 'public/template.csv': 'name,stage' });
    spawnSync('git', ['mv', 'public/template.csv', 'docs/template.csv'], { cwd: dir });
    expect(skips(dir, deployed, commit({}))).toBe(false);
  });

  it('builds when there is no earlier build to compare with', () => {
    const { dir, base, commit } = makeRepo();
    const head = commit({ 'docs/research/log.md': 'log 2' });
    // Netlify: "When a build runs without cache, CACHED_COMMIT_REF will be the same as the COMMIT_REF."
    expect(skips(dir, head, head)).toBe(false);
    expect(skips(dir, null, head)).toBe(false);
    expect(skips(dir, '', head)).toBe(false);
    expect(base).not.toBe(head);
  });

  it('builds when git cannot compare the commits', () => {
    const { dir, commit } = makeRepo();
    const head = commit({ 'docs/research/log.md': 'log 2' });
    expect(skips(dir, '0123456789abcdef0123456789abcdef01234567', head)).toBe(false);
  });
});
