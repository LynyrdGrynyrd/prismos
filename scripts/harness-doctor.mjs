#!/usr/bin/env node

import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const checks = [];
const warnings = [];

function run(command, args = [], options = {}) {
  return spawnSync(command, args, {
    cwd: process.cwd(),
    encoding: 'utf8',
    shell: false,
    ...options,
  });
}

function shell(command) {
  return spawnSync(command, {
    cwd: process.cwd(),
    encoding: 'utf8',
    shell: true,
  });
}

function pass(name, detail = '') {
  checks.push({ name, ok: true, detail });
}

function fail(name, detail = '') {
  checks.push({ name, ok: false, detail });
}

function warn(message) {
  warnings.push(message);
}

// A command that cannot start (e.g. not installed) has `error` set and no output.
function failureText(result, fallback) {
  return result.error?.message ?? ((result.stderr || result.stdout || '').trim() || fallback);
}

function requireCommand(command) {
  const result = shell(`command -v ${command}`);
  if (result.status === 0) {
    pass(`${command} available`, result.stdout.trim());
  } else {
    fail(`${command} available`, 'not found on PATH');
  }
}

function requireNodeMajor(minMajor) {
  const version = process.versions.node;
  const major = Number(version.split('.')[0]);
  if (major >= minMajor) {
    pass('node version', version);
  } else {
    fail('node version', `found ${version}, expected >= ${minMajor}`);
  }
}

function checkNpmScript(scriptName) {
  const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
  if (pkg.scripts?.[scriptName]) {
    pass(`npm script ${scriptName}`, 'registered');
    return;
  }
  fail(`npm script ${scriptName}`, 'missing');
}

function checkGitHubAuth() {
  const result = run('gh', ['auth', 'status', '--hostname', 'github.com']);
  if (result.status === 0) {
    pass('GitHub CLI auth', 'authenticated');
  } else {
    warn('GitHub CLI auth is not available; agents cannot publish PRs until gh is authenticated.');
  }
}

function checkEnvPresence(name, requiredForLive = false) {
  if (process.env[name]) {
    pass(`${name} env`, 'set');
  } else if (requiredForLive) {
    warn(`${name} env is unset; live Symphony dispatch needs it, but local harness checks can still run.`);
  } else {
    pass(`${name} env`, 'optional and unset');
  }
}

// Codex serves Symphony's live dispatch only: without it the app's own checks still run, so a
// missing codex warns, as a missing LINEAR_API_KEY does, rather than failing every agent.
function checkCodex() {
  if (shell('command -v codex').status !== 0) {
    warn('codex is not on PATH; live Symphony dispatch needs it, but local harness checks can still run.');
    return;
  }
  pass('codex available');
  checkCodexSchema();
}

function checkCodexSchema() {
  const outputDir = mkdtempSync(join(tmpdir(), 'prismos-codex-schema-'));
  const result = run('codex', ['app-server', 'generate-json-schema', '--out', outputDir]);
  rmSync(outputDir, { recursive: true, force: true });

  if (result.status === 0) {
    pass('Codex app-server schema', 'generated successfully');
  } else {
    fail('Codex app-server schema', failureText(result, 'schema generation failed'));
  }
}

function checkPlaywright() {
  const version = run('npx', ['playwright', '--version']);
  if (version.status === 0) {
    pass('Playwright CLI', version.stdout.trim());
  } else {
    fail('Playwright CLI', failureText(version, 'npx playwright --version failed'));
    return;
  }

  // The browser must be on disk: an install plan alone said "available" while test:e2e could not launch.
  const configured = process.env.PLAYWRIGHT_CHROMIUM_PATH;
  const bundled = run('node', ['-e', "process.stdout.write(require('@playwright/test').chromium.executablePath())"]);
  const executable = configured || bundled.stdout.trim();
  if (executable && existsSync(executable)) {
    pass('Playwright chromium', configured ? `PLAYWRIGHT_CHROMIUM_PATH ${configured}` : executable);
  } else {
    // A container often ships another Chromium build beside the one this Playwright expects: name it.
    const found = executable ? otherChromium(executable) : undefined;
    fail(
      'Playwright chromium',
      `${executable || 'no path'} is missing: ${
        found
          ? `set PLAYWRIGHT_CHROMIUM_PATH=${found}`
          : 'run `npx playwright install chromium`, or set PLAYWRIGHT_CHROMIUM_PATH to a Chromium already installed'
      }`,
    );
  }
}

/** Another chromium-<build> beside the expected one, with the same relative path to its binary. */
function otherChromium(expected) {
  const buildDir = expected.match(/^(.*\/)chromium-\d+(\/.*)$/);
  if (!buildDir) return undefined;
  const [, root, rest] = buildDir;
  if (!existsSync(root)) return undefined;
  return readdirSync(root)
    .filter((name) => /^chromium-\d+$/.test(name))
    .map((name) => `${root}${name}${rest}`)
    .find((candidate) => candidate !== expected && existsSync(candidate));
}

requireNodeMajor(20);
['npm', 'git', 'gh'].forEach(requireCommand);
['harness:workflow', 'verify:fast', 'verify', 'verify:full', 'test:e2e'].forEach(checkNpmScript);
checkGitHubAuth();
checkEnvPresence('LINEAR_API_KEY', true);
checkEnvPresence('SYMPHONY_WORKSPACE_ROOT');
checkCodex();
checkPlaywright();

for (const check of checks) {
  const marker = check.ok ? 'ok' : 'fail';
  console.log(`${marker}: ${check.name}${check.detail ? ` - ${check.detail}` : ''}`);
}

for (const message of warnings) {
  console.warn(`warn: ${message}`);
}

const failures = checks.filter((check) => !check.ok);
console.log(`checked=${checks.length} warnings=${warnings.length} failures=${failures.length}`);

if (failures.length > 0) {
  process.exit(1);
}
