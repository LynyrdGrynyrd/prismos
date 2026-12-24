// @vitest-environment node
import { inspect } from 'node:util';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { describe, expect, it } from 'vitest';
import { describeQueryError, leaveOutValues } from '@/db/query-error';

const libsql = (message: string, code: string, extendedCode?: string) =>
  Object.assign(new Error(`${code}: ${message}`), { name: 'LibsqlError', code, ...(extendedCode && { extendedCode }) });
const failed = (cause: Error, query = 'insert into "ideas" ("id", "title") values (?, ?)') => new DrizzleQueryError(query, ['i1', 'LOGSECRET'], cause);

describe('describeQueryError', () => {
  it.each([
    ['the extended code', failed(libsql('FOREIGN KEY constraint failed', 'SQLITE_CONSTRAINT', 'SQLITE_CONSTRAINT_FOREIGNKEY')), 'SQLITE_CONSTRAINT_FOREIGNKEY', 'ideas'],
    ["a remote database's constraint, from its message", failed(libsql('UNIQUE constraint failed: ideas.id', 'SQLITE_CONSTRAINT')), 'SQLITE_CONSTRAINT_UNIQUE', 'ideas'],
    ['the table of a read', failed(libsql('disk I/O error', 'SQLITE_IOERR'), 'select "id" from "projects" where "id" = ?'), 'SQLITE_IOERR', 'projects'],
    ['an error of the driver itself', failed(new RangeError('Only finite numbers')), 'RangeError', 'ideas'],
    ['a transaction that cannot start', libsql('database is locked', 'SQLITE_BUSY'), 'SQLITE_BUSY', null],
  ])('names %s', (_what, error, code, table) => {
    expect(describeQueryError(error)).toEqual({ code, table });
  });

  it('is null for any other error', () => {
    expect(describeQueryError(new TypeError('x is not a function'))).toBeNull();
    expect(describeQueryError(Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }))).toBeNull();
    expect(describeQueryError('text')).toBeNull();
  });
});

describe('leaveOutValues', () => {
  it('takes the values out of a failed query, and out of one that caused another error', () => {
    const error = failed(libsql('database is locked', 'SQLITE_BUSY'));
    const outer = new Error('Could not save', { cause: failed(libsql('database is locked', 'SQLITE_BUSY')) });
    expect(inspect(error)).toContain('LOGSECRET');
    leaveOutValues(error);
    leaveOutValues(outer);
    expect(error.message).toBe('Failed query: SQLITE_BUSY, table ideas');
    expect(inspect([error, outer], { depth: 10 })).not.toContain('LOGSECRET');
    expect(outer.message).toBe('Could not save');
  });
});
