#!/usr/bin/env node
// One-off for the ADR 0001 move (docs/specs/platform.md, X-01). Run once after the `git mv`
// commit: it rewrites every import specifier from the old flat layout to the module layout,
// using docs/architecture/adr-0001-module-map.tsv. A second run changes nothing.
// Deleted in the move's last commit.
//
//   node scripts/rewrite-imports.mjs           rewrite in place
//   node scripts/rewrite-imports.mjs --check   report what would change, exit 1 if anything would
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const posix = path.posix;
const CHECK = process.argv.includes('--check');

// ---- Map: old path -> new path, and the symbols that leave a split file
const rows = fs
  .readFileSync('docs/architecture/adr-0001-module-map.tsv', 'utf8')
  .split('\n')
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => line.split('\t'));
const oldToNew = new Map(rows.map(([from, to]) => [from, to]));
const newToOld = new Map(rows.map(([from, to]) => [to, from]));

/** new path of a split file -> (symbol -> new path of the file that now declares it) */
const movedSymbols = new Map();
function addMoves(file, names, to) {
  if (!movedSymbols.has(file)) movedSymbols.set(file, new Map());
  for (const name of names) movedSymbols.get(file).set(name, to);
}
for (const [, to, splits] of rows) {
  for (const clause of (splits ?? '').split(';')) {
    const match = clause.match(/^\s*(.+?)\s*->\s*(\S+)\s*$/);
    if (match) addMoves(to, match[1].split(',').map((s) => s.trim()), match[2]);
  }
}
// data/constants.ts re-exported these from prism-criteria; the re-export is dropped.
addMoves(
  'modules/prism/model/ps-model.ts',
  ['PRISM_CRITERIA', 'CriterionDefinition', 'SubFactorDefinition', 'assertCriterionWeightSum', 'assertSubFactorWeightSums'],
  'modules/prism/model/prism-criteria.ts',
);

// ---- Universes: files on disk now, and the files as they were before the move
const onDisk = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => f && fs.existsSync(f));
const newUniverse = new Set(onDisk);
const oldUniverse = new Set([...onDisk.filter((f) => !newToOld.has(f)), ...oldToNew.keys()]);

const CODE = /\.(ts|tsx|mts|mjs|cjs|js)$/;
const files = onDisk.filter((f) => CODE.test(f) && !f.startsWith('docs/') && !f.startsWith('.') && !f.includes('/.'));
for (const f of fs.readdirSync('modules')) {
  for (const layer of ['model', 'state']) {
    const index = `modules/${f}/${layer}/index.ts`;
    if (fs.existsSync(index)) newUniverse.add(index);
  }
}

const SUFFIXES = ['', '.ts', '.tsx', '.mts', '.mjs', '.js', '.cjs', '.json', '/index.ts', '/index.tsx', '/index.js'];
function lookup(universe, base) {
  for (const suffix of SUFFIXES) if (universe.has(base + suffix)) return base + suffix;
  return null;
}
const IGNORED = (spec) => spec.startsWith('./.next/'); // build output: start.js and next-env.d.ts

/** Resolve a specifier written in `importer` (new path). undefined: a package. null: unresolved. */
function resolve(spec, importer) {
  const alias = spec.startsWith('@/');
  const relative = spec === '.' || spec === '..' || spec.startsWith('./') || spec.startsWith('../');
  if ((!alias && !relative) || IGNORED(spec)) return undefined;
  const base = (from) => (alias ? spec.slice(2) : posix.normalize(posix.join(posix.dirname(from), spec)));
  const old = lookup(oldUniverse, base(newToOld.get(importer) ?? importer));
  if (old) return oldToNew.get(old) ?? old;
  return lookup(newUniverse, base(importer));
}

const moduleOf = (p) => p.match(/^modules\/([^/]+)\//)?.[1];
const publicLayer = (p) => p.match(/^modules\/([^/]+)\/(model|state)\//);
const isIndex = (p) => /\/index\.tsx?$/.test(p);
const isPlainJs = (p) => /\.(mjs|cjs|js)$/.test(p);

/** The module index a static import must go through, or null when a file path is allowed. */
function indexFor(target, importer) {
  const m = publicLayer(target);
  if (!m || moduleOf(importer) === undefined || moduleOf(importer) === m[1]) return null;
  return `modules/${m[1]}/${m[2]}/index.ts`;
}

/** Canonical specifier for `target` from `importer`, keeping `orig` when it already fits. */
function specFor(target, importer, orig) {
  const inTests = posix.basename(posix.dirname(importer)) === '__tests__';
  if (lookup(newUniverse, orig.startsWith('@/') ? orig.slice(2) : posix.normalize(posix.join(posix.dirname(importer), orig))) === target) {
    const parentHop = orig.startsWith('../');
    if (!parentHop || inTests || isPlainJs(importer)) return orig;
  }
  const keepExt = /\.(mjs|cjs|js|json)$/.test(orig);
  let t = target;
  if (isIndex(t) && !/\/index(\.\w+)?$/.test(orig)) t = posix.dirname(t);
  else if (!keepExt) t = t.replace(/\.(ts|tsx|mts|mjs|cjs|js)$/, '');
  if (t !== target && isIndex(target) && !isPlainJs(importer)) return `@/${t}`; // a folder: always by alias
  if (isPlainJs(importer)) {
    const r = posix.relative(posix.dirname(importer), t);
    return r.startsWith('.') ? r : `./${r}`;
  }
  if (posix.dirname(target) === posix.dirname(importer)) return `./${posix.basename(t)}`;
  if (inTests && posix.dirname(target) === posix.dirname(posix.dirname(importer))) return `../${posix.basename(t)}`;
  return `@/${t}`;
}

// ---- Export kinds (value or type), for the generated index files
const parsed = new Map();
function parse(file) {
  if (!parsed.has(file)) {
    const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    parsed.set(file, ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, kind));
  }
  return parsed.get(file);
}
const hasExport = (node) => ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Export;
function exportKind(file, name, seen = new Set()) {
  if (seen.has(file)) return null;
  seen.add(file);
  let kind = null;
  for (const st of parse(file).statements) {
    if (ts.isVariableStatement(st) && hasExport(st)) {
      if (st.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === name)) return 'value';
    } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) && hasExport(st)) {
      if (st.name?.text === name) return 'value';
    } else if ((ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) && hasExport(st)) {
      if (st.name.text === name) kind = 'type';
    } else if (ts.isExportDeclaration(st) && st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) {
        if (el.name.text !== name) continue;
        if (st.isTypeOnly || el.isTypeOnly) kind = kind ?? 'type';
        else {
          const from = resolve(st.moduleSpecifier.text, file);
          const inner = from && exportKind(from, (el.propertyName ?? el.name).text, seen);
          if (inner === 'value') return 'value';
          kind = kind ?? inner;
        }
      }
    }
  }
  return kind;
}

// ---- Rewrite
const errors = [];
const indexExports = new Map(); // index path -> Map(source file -> Map(name -> kind))
function needExport(index, source, name) {
  if (!indexExports.has(index)) indexExports.set(index, new Map());
  const bySource = indexExports.get(index);
  if (!bySource.has(source)) bySource.set(source, new Map());
  const kind = exportKind(source, name);
  if (!kind) errors.push(`${source}: no export named ${name} (for ${index})`);
  bySource.get(source).set(name, kind ?? 'value');
}
/** Existing index files: name -> source file, so a second run sees through them. */
function indexSource(index, name) {
  for (const st of parse(index).statements) {
    if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause)) {
      if (st.exportClause.elements.some((el) => el.name.text === name)) return resolve(st.moduleSpecifier.text, index);
    }
  }
  return null;
}

let changed = 0;
let viaIndex = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const sf = parse(file);
  const edits = [];
  const q = text.includes("from '") || !text.includes('from "') ? "'" : '"';

  const filePath = (lit) => {
    const target = resolve(lit.text, file);
    if (target === undefined) return;
    if (target === null) return errors.push(`${file}: unresolved ${lit.text}`);
    const spec = specFor(target, file, lit.text);
    if (spec !== lit.text) edits.push([lit.getStart(sf) + 1, lit.getEnd() - 1, spec]);
  };

  const declaration = (node) => {
    const lit = node.moduleSpecifier;
    let target = resolve(lit.text, file);
    if (target === undefined) return;
    if (target === null) return errors.push(`${file}: unresolved ${lit.text}`);
    const isImport = ts.isImportDeclaration(node);
    const clause = isImport ? node.importClause : undefined;
    const named = isImport
      ? clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : null
      : node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements : null;
    // Through an existing index: find each name's source, so the export is regenerated.
    const throughIndex = isIndex(target) && publicLayer(target) && named;
    const moves = movedSymbols.get(target);
    if (moves && !named) return errors.push(`${file}: namespace or bare import of split file ${target}`);
    // Group the names by the file that declares them now.
    const groups = new Map();
    for (const el of named ?? []) {
      const name = (el.propertyName ?? el.name).text;
      let dest = moves?.get(name) ?? target;
      if (throughIndex) dest = indexSource(target, name) ?? errors.push(`${file}: ${name} not in ${target}`) ?? target;
      if (!groups.has(dest)) groups.set(dest, []);
      groups.get(dest).push(el);
    }
    if (!named) groups.set(target, []);
    const hasDefault = isImport && clause?.name;
    const out = [];
    for (const [dest, elements] of groups) {
      const index = indexFor(dest, file);
      let spec;
      if (index) {
        if (!named || hasDefault) {
          errors.push(`${file}: default, namespace or bare import of ${dest} across modules`);
          continue;
        }
        for (const el of elements) needExport(index, dest, (el.propertyName ?? el.name).text);
        spec = specFor(index, file, lit.text);
        viaIndex += 1;
      } else spec = specFor(dest, file, lit.text);
      out.push([dest, spec, elements]);
    }
    if (out.length === 1 && out[0][0] === target) {
      if (out[0][1] !== lit.text) edits.push([lit.getStart(sf) + 1, lit.getEnd() - 1, out[0][1]]);
      return;
    }
    if (out.length === 1 && named && !hasDefault) {
      // Every name moved to one file: change the specifier only.
      if (out[0][1] !== lit.text) edits.push([lit.getStart(sf) + 1, lit.getEnd() - 1, out[0][1]]);
      return;
    }
    // Names split across files: one declaration per file.
    const typeOnly = isImport ? clause.isTypeOnly : node.isTypeOnly;
    const keyword = isImport ? `import ${typeOnly ? 'type ' : ''}` : `export ${typeOnly ? 'type ' : ''}`;
    const lines = out.map(([dest, spec, elements], i) => {
      const def = hasDefault && dest === target ? `${clause.name.text}, ` : '';
      const list = elements.map((el) => el.getText(sf)).join(', ');
      return `${keyword}${def}{ ${list} } from ${q}${spec}${q};`;
    });
    edits.push([node.getStart(sf), node.getEnd(), lines.join('\n')]);
  };

  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      declaration(node);
    } else if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      const callee = node.expression;
      const isDynamic = callee.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(callee) && callee.text === 'require';
      const isVi =
        ts.isPropertyAccessExpression(callee) &&
        ts.isIdentifier(callee.expression) &&
        callee.expression.text === 'vi' &&
        ['mock', 'doMock', 'unmock', 'doUnmock', 'importActual', 'importMock'].includes(callee.name.text);
      if (isDynamic || isRequire || isVi) filePath(node.arguments[0]);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      filePath(node.argument.literal);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  if (edits.length) {
    edits.sort((a, b) => b[0] - a[0]);
    let next = text;
    for (const [start, end, replacement] of edits) next = next.slice(0, start) + replacement + next.slice(end);
    changed += 1;
    if (CHECK) console.log(`would change ${file} (${edits.length})`);
    else fs.writeFileSync(file, next);
  }
}

// ---- Generated index files: one line per source file, values and types apart
for (const [index, bySource] of [...indexExports].sort()) {
  const lines = [];
  for (const [source, names] of [...bySource].sort()) {
    const spec = `./${posix.basename(source).replace(/\.tsx?$/, '')}`;
    const values = [...names].filter(([, k]) => k === 'value').map(([n]) => n).sort();
    const types = [...names].filter(([, k]) => k === 'type').map(([n]) => n).sort();
    if (values.length) lines.push(`export { ${values.join(', ')} } from '${spec}';`);
    if (types.length) lines.push(`export type { ${types.join(', ')} } from '${spec}';`);
  }
  const body = `${lines.join('\n')}\n`;
  const current = fs.existsSync(index) ? fs.readFileSync(index, 'utf8') : null;
  if (current !== body) {
    changed += 1;
    if (CHECK) console.log(`would ${current === null ? 'create' : 'change'} ${index}`);
    else fs.writeFileSync(index, body);
  }
}

for (const e of errors) console.error(e);
console.log(`${CHECK ? 'would change' : 'changed'} ${changed} files; ${viaIndex} imports through a module index`);
process.exit(errors.length || (CHECK && changed) ? 1 : 0);
