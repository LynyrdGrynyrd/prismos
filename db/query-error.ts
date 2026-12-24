/** What a log may say of a failed query. Drizzle's own error holds the row's values, in its message and its params. */
export interface QueryError {
  /** SQLite's code, such as SQLITE_BUSY or SQLITE_CONSTRAINT_FOREIGNKEY. */
  code: string;
  /** The table it read or wrote; null outside a query, as when a transaction cannot start. */
  table: string | null;
}

/** The code and table of an error the database or its driver threw; null for any other error. */
export function describeQueryError(error: unknown): QueryError | null {
  if (!(error instanceof Error)) return null;
  // Drizzle wraps the driver's error and adds the SQL; its placeholders keep the values out of it.
  const query = 'query' in error && typeof error.query === 'string' ? error.query : null;
  const thrown = query === null ? error : error.cause;
  const code = thrown instanceof Error ? sqliteCode(thrown) : null;
  if (query === null && code === null) return null;
  return {
    code: code ?? (thrown instanceof Error ? thrown.name : 'UNKNOWN'),
    table: query?.match(/\b(?:into|update|from)\s+"(\w+)"/i)?.[1] ?? null,
  };
}

function sqliteCode(error: Error): string | null {
  const { code, extendedCode } = error as { code?: unknown; extendedCode?: unknown };
  if (typeof extendedCode === 'string' && extendedCode.startsWith('SQLITE')) return extendedCode;
  if (typeof code !== 'string' || !(code.startsWith('SQLITE') || error.name === 'LibsqlError')) return null;
  // A remote database names the kind of constraint in its message alone.
  if (code === 'SQLITE_CONSTRAINT' && error.message.includes('FOREIGN KEY')) return `${code}_FOREIGNKEY`;
  if (code === 'SQLITE_CONSTRAINT' && error.message.includes('UNIQUE')) return `${code}_UNIQUE`;
  return code;
}

/**
 * Takes the values out of a failed query's error, in place, and out of any it was caused by, so
 * whoever logs it next, a library included, writes its code and table instead.
 */
export function leaveOutValues(error: unknown): void {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (!('params' in e)) continue;
    const failed = describeQueryError(e);
    if (!failed) continue;
    const { message, stack } = e;
    e.message = `Failed query: ${failed.code}, table ${String(failed.table)}`;
    // The stack was written with the message in it.
    if (stack !== undefined) e.stack = stack.split(message).join(e.message);
    Object.assign(e, { params: undefined, query: undefined });
  }
}
