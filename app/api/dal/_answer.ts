import { NextResponse } from 'next/server';
import { RefusedWrite } from '@/composition/data/api/refused-write';
import { describeQueryError } from '@/db/query-error';

/**
 * A DAL route whose failed calls answer in plain words: the refusal's own status, a 4xx for a record
 * the database cannot take, else a 500. The log gets SQLite's code and the table, never the values.
 */
export function answer<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>): (...args: Args) => Promise<Response> {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof RefusedWrite) {
        return NextResponse.json({ error: error.message, ...(error.current === undefined ? {} : { current: error.current }) }, { status: error.status });
      }
      const failed = describeQueryError(error);
      if (!failed) throw error;
      console.error('[dal] A database call failed.', failed);
      if (failed.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') return NextResponse.json({ error: 'The record names something that is not stored.' }, { status: 400 });
      if (/^SQLITE_CONSTRAINT_(PRIMARYKEY|UNIQUE)$/.test(failed.code)) return NextResponse.json({ error: 'That record is already stored.' }, { status: 409 });
      if (failed.code.startsWith('SQLITE_CONSTRAINT')) return NextResponse.json({ error: 'The record is not valid.' }, { status: 400 });
      return NextResponse.json({ error: 'The server could not do that.' }, { status: 500 });
    }
  };
}
