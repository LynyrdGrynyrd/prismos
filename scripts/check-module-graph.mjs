#!/usr/bin/env node
// Checks the module rules of ADR 0001 (docs/architecture/adr-0001-modular-monolith.md) on the import
// graph: every import must be one the rules table allows (this cross-checks the lint blocks, and
// catches what lint cannot see, such as a model importing a later model through an index), and no
// files may form a cycle of value imports. Exit 1 on any violation.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { MODULES } from './module-order.mjs';

const posix = path.posix;
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => /\.(ts|tsx)$/.test(f) && fs.existsSync(f) && /^(app|modules|composition|platform|shared|db)\//.test(f));
const known = new Set(files);

const SUFFIXES = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
function resolve(spec, importer) {
  let base;
  if (spec.startsWith('@/')) base = spec.slice(2);
  else if (spec.startsWith('.')) base = posix.normalize(posix.join(posix.dirname(importer), spec));
  else return null;
  for (const suffix of SUFFIXES) if (known.has(base + suffix)) return base + suffix;
  return null;
}

/** Where a file sits: its zone, and for module files the module and layer. */
function place(file) {
  const m = file.match(/^modules\/([^/]+)\/(model|state|ui)\//);
  if (m) return { zone: 'module', module: m[1], layer: m[2] };
  if (file === 'db/seed.ts') return { zone: 'app' };
  return { zone: file.split('/')[0] };
}
const isTest = (file) => /(^|\/)__tests__\//.test(file) || /\.test\.tsx?$/.test(file);
const isIndex = (file) => /^modules\/[^/]+\/(model|state)\/index\.ts$/.test(file);
const order = (module) => MODULES.indexOf(module);

const isClientFile = (text) => /^(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/|\s)*['"]use client['"]/.test(text);
const isStrictComposition = (file) => /^composition\/(?:connectors|settings|shell|agent-changes|data\/(?:migration|ui))\//.test(file);

/** Why an import breaks a rule, or null when the rules allow it. */
function violation(from, to, typeOnly, isClient) {
  const a = place(from);
  const b = place(to);
  if (a.zone === 'app') {
    if (!isTest(from) && isClient && b.zone === 'db' && !typeOnly) return 'client file in app/ may not import db/';
    if (!isTest(from) && b.zone === 'module' && b.layer !== 'ui' && !isIndex(to)) return `deep import into ${b.module}/${b.layer}: use its index.ts`;
    return null;
  }
  if (a.zone === 'composition') {
    if (b.zone === 'app') return 'composition may not import app/';
    if (!isTest(from) && isStrictComposition(from)) {
      if (isClient && b.zone === 'db' && !typeOnly) return 'client file in composition/ may not import db/';
      if (b.zone === 'module' && b.layer !== 'ui' && !isIndex(to)) return `deep import into ${b.module}/${b.layer}: use its index.ts`;
    }
    return null;
  }
  if (b.zone === 'shared') return null;
  if (isTest(from) && (b.zone === 'composition' || isIndex(to))) return null;
  if (a.zone === 'shared') return 'shared/ imports shared/ only';
  if (a.zone === 'platform') return ['platform', 'db'].includes(b.zone) ? null : 'platform/ imports shared/, platform/ and db/ only';
  if (a.zone === 'db') {
    if (b.zone === 'platform' || b.zone === 'db') return null;
    return b.zone === 'module' && b.layer === 'model' ? (isIndex(to) ? null : 'db/ imports a module model through its index') : 'db/ imports shared/, platform/ and module models only';
  }
  // a is a module file
  if (b.zone === 'platform') return null;
  if (b.zone === 'app') return 'a module may not import app/';
  if (b.zone === 'db') return 'a module may not import db/';
  if (b.zone === 'composition') {
    if (a.layer === 'ui' && to === 'composition/store/index.ts') return null;
    if (a.layer === 'state' && to === 'composition/store/index.ts' && typeOnly) return null;
    if (a.layer === 'state' && ['composition/store/dal-provider.ts', 'composition/store/shared-records.ts'].includes(to)) return null;
    if (a.layer === 'state' && to.startsWith('composition/data/') && typeOnly) return null;
    return `${a.layer}/ may not import composition/ (${to})`;
  }
  const own = a.module === b.module;
  if (!own && b.layer !== 'ui' && !isIndex(to)) return `deep import into ${b.module}/${b.layer}: use its index.ts`;
  if (a.layer === 'model') {
    if (b.layer !== 'model') return `a model may not import ${b.layer}/`;
    if (!own && order(b.module) > order(a.module)) return `model order: ${a.module} may not import the later model ${b.module}`;
    return null;
  }
  if (a.layer === 'state') return b.layer === 'ui' ? 'state/ may not import ui/' : null;
  return null; // ui may import any module's model and state index, and any ui file
}

// ---- Walk every import
const violations = [];
const valueEdges = new Map(files.map((f) => [f, new Set()]));
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const isClient = isClientFile(text);
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const edge = (lit, typeOnly, value) => {
    const to = resolve(lit.text, file);
    if (!to) return;
    const why = violation(file, to, typeOnly, isClient);
    if (why) violations.push(`${file}:${sf.getLineAndCharacterOfPosition(lit.getStart(sf)).line + 1}: ${lit.text}: ${why}`);
    if (value) valueEdges.get(file).add(to);
  };
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : [];
      const typeOnly = Boolean(clause) && (clause.isTypeOnly || (!clause.name && named.length > 0 && named.every((el) => el.isTypeOnly)));
      edge(node.moduleSpecifier, typeOnly, !typeOnly);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const named = node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements : [];
      const typeOnly = node.isTypeOnly || (named.length > 0 && named.every((el) => el.isTypeOnly));
      edge(node.moduleSpecifier, typeOnly, !typeOnly);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      edge(node.arguments[0], false, false); // a dynamic import is checked against the rules but makes no load-time cycle
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

// ---- Cycles of value imports (Tarjan's strongly connected components)
const cycles = [];
let counter = 0;
const index = new Map();
const low = new Map();
const stack = [];
const onStack = new Set();
function strongConnect(v) {
  index.set(v, counter);
  low.set(v, counter);
  counter += 1;
  stack.push(v);
  onStack.add(v);
  for (const w of valueEdges.get(v)) {
    if (!index.has(w)) {
      strongConnect(w);
      low.set(v, Math.min(low.get(v), low.get(w)));
    } else if (onStack.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
  }
  if (low.get(v) === index.get(v)) {
    const component = [];
    let w;
    do {
      w = stack.pop();
      onStack.delete(w);
      component.push(w);
    } while (w !== v);
    if (component.length > 1 || valueEdges.get(v).has(v)) cycles.push(component.sort());
  }
}
for (const f of files) if (!index.has(f)) strongConnect(f);

for (const v of violations) console.log(v);
for (const c of cycles) console.log(`cycle of value imports: ${c.join(' -> ')}`);
console.log(`module graph: ${files.length} files, ${violations.length} rule violations, ${cycles.length} cycles`);
process.exit(violations.length || cycles.length ? 1 : 0);
