#!/usr/bin/env node

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const workflowPath = resolve(process.cwd(), 'WORKFLOW.md');
const packagePath = resolve(process.cwd(), 'package.json');
const errors = [];
const warnings = [];

function error(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function getFrontMatter(markdown) {
  if (!markdown.startsWith('---\n')) {
    error('WORKFLOW.md must start with YAML front matter.');
    return null;
  }

  const end = markdown.indexOf('\n---', 4);
  if (end === -1) {
    error('WORKFLOW.md front matter must close with --- on its own line.');
    return null;
  }

  return {
    yaml: markdown.slice(4, end),
    body: markdown.slice(end + 4).trim(),
  };
}

function hasTopLevelKey(yaml, key) {
  return new RegExp(`^${key}:`, 'm').test(yaml);
}

function getScalar(yaml, path) {
  const parts = path.split('.');
  let indent = 0;
  let start = 0;

  for (const part of parts) {
    const pattern = new RegExp(`^ {${indent}}${part}:\\s*(.*)$`, 'm');
    const rest = yaml.slice(start);
    const match = rest.match(pattern);
    if (!match) return null;
    start += match.index ?? 0;
    indent += 2;

    if (part === parts.at(-1)) {
      return match[1].trim();
    }
  }

  return null;
}

function parsePackageScripts() {
  const pkg = JSON.parse(readFileSync(packagePath, 'utf8'));
  return pkg.scripts ?? {};
}

function validateTemplateVariables(body) {
  const interpolationPattern = /\{\{\s*([^}|]+)(?:\|[^}]*)?\s*\}\}/g;
  let match;

  while ((match = interpolationPattern.exec(body)) !== null) {
    const expr = match[1].trim();
    const root = expr.split(/[.\s[]/)[0];
    if (!['issue', 'attempt'].includes(root)) {
      error(`unsupported template variable root: ${root}`);
    }
  }
}

function validateNpmScriptReferences(yaml, body, scripts) {
  const text = `${yaml}\n${body}`;
  const refs = new Set([...text.matchAll(/npm run ([A-Za-z0-9:_-]+)/g)].map((match) => match[1]));

  for (const ref of refs) {
    if (!scripts[ref]) {
      error(`WORKFLOW.md references missing npm script: ${ref}`);
    }
  }
}

function validateNoLiteralSecrets(yaml) {
  const apiKey = getScalar(yaml, 'tracker.api_key');
  if (apiKey && !apiKey.startsWith('$')) {
    error('tracker.api_key must use environment-variable indirection, not a literal value.');
  }

  const suspicious = /(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})/;
  if (suspicious.test(yaml)) {
    error('WORKFLOW.md contains a token-shaped literal.');
  }
}

const markdown = readFileSync(workflowPath, 'utf8');
const frontMatter = getFrontMatter(markdown);

if (frontMatter) {
  const { yaml, body } = frontMatter;
  const scripts = parsePackageScripts();

  for (const key of ['tracker', 'polling', 'workspace', 'hooks', 'agent', 'codex']) {
    if (!hasTopLevelKey(yaml, key)) {
      error(`missing top-level key: ${key}`);
    }
  }

  if (body.length === 0) {
    error('WORKFLOW.md prompt body must not be empty.');
  }

  if (hasTopLevelKey(yaml, 'prompt')) {
    error('prompt must be the Markdown body, not a front matter key.');
  }

  const trackerKind = getScalar(yaml, 'tracker.kind');
  if (trackerKind !== 'linear') {
    error('tracker.kind must be linear for the current Symphony v1 workflow.');
  }

  if (!getScalar(yaml, 'tracker.project_slug')) {
    error('tracker.project_slug is required; use the real Linear project slug before live dispatch.');
  }

  if (!getScalar(yaml, 'workspace.root')) {
    error('workspace.root is required.');
  }

  if (!getScalar(yaml, 'codex.command')) {
    error('codex.command is required.');
  }

  if (!/type:\s*workspaceWrite/m.test(yaml)) {
    warn('codex.turn_sandbox_policy does not explicitly use workspaceWrite.');
  }

  validateNoLiteralSecrets(yaml);
  validateTemplateVariables(body);
  validateNpmScriptReferences(yaml, body, scripts);
}

for (const warning of warnings) {
  console.warn(`warn: ${warning}`);
}

for (const err of errors) {
  console.error(`fail: ${err}`);
}

console.log(`workflow_checks=${errors.length === 0 ? 'ok' : 'failed'} warnings=${warnings.length} failures=${errors.length}`);

if (errors.length > 0) {
  process.exit(1);
}
