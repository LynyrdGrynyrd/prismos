import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(__dirname, '../..');
const SOURCE_DIRS = ['app', 'modules', 'composition', 'platform', 'shared', 'db'];

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

function isExported(statement: ts.Statement): boolean {
  return ts.canHaveModifiers(statement)
    && (ts.getModifiers(statement) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
}

/** `file: X` for each exported `interface X` whose file also exports `const XSchema`. */
function interfacesBesideSchemas(file: string): string[] {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
  const interfaces: string[] = [];
  const consts = new Set<string>();
  for (const statement of source.statements) {
    if (!isExported(statement)) continue;
    if (ts.isInterfaceDeclaration(statement)) interfaces.push(statement.name.text);
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) consts.add(declaration.name.text);
      }
    }
  }
  const relative = path.relative(ROOT, file);
  return interfaces.filter((name) => consts.has(`${name}Schema`)).map((name) => `${relative}: ${name}`);
}

describe('types come from their schemas', () => {
  it('no file exports both interface X and XSchema (use z.output<typeof XSchema>)', () => {
    const pairs = SOURCE_DIRS.flatMap((dir) => sourceFiles(path.join(ROOT, dir))).flatMap(interfacesBesideSchemas);
    expect(pairs).toEqual([]);
  });
});
