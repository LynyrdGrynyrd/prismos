/**
 * How each stored record maps to the columns of its table, one field map per entity
 * (`project.ts`, `idea.ts`, ...). The Drizzle DAL reads, creates and updates rows only through
 * these maps. `__tests__/codec-parity.test.ts` fails when a schema key has no column and is not
 * stored outside the row.
 */

import type { InferInsertModel, InferSelectModel, Table } from 'drizzle-orm';
import type * as z from '@/shared/lib/zod';
import { RefusedWrite } from '../api/refused-write';

/**
 * How a schema value sits in its column:
 * - `value`: as is (text, a number, or a boolean in an integer column with `mode: 'boolean'`);
 * - `json`: JSON text, for arrays and objects;
 * - `epochMs`: an ISO date stored as epoch milliseconds (the integer timestamp columns).
 */
export type Encoding = 'value' | 'json' | 'epochMs';

export interface Field<Row> {
  column: keyof Row & string;
  encoding: Encoding;
  /** The value read back when the column is null, for a field the schema requires. */
  ifNull?: () => unknown;
}

/** A Zod object schema whose output is the record. */
type RecordSchema<T> = z.ZodType<T> & Pick<z.ZodObject, 'shape'>;

export interface EntityCodec<T, TTable extends Table> {
  /** The DataAccessLayer key, used in logs. */
  entity: string;
  schema: RecordSchema<T>;
  /** Schema key to column. The parity test checks the keys against the schema. */
  fields: Readonly<Record<string, Field<InferSelectModel<TTable>>>>;
  /**
   * Schema keys stored outside the entity's row (child rows, or inside another column). `null`
   * reads back absent or as the DAL supplies it; a function gives the value read back, from the
   * fields decoded so far. The parity test fails on any other key here.
   */
  noColumn: Readonly<Record<string, NoColumnFill>>;
}

type NoColumnFill = ((decoded: Record<string, unknown>) => unknown) | null;

export const nowIso = (): string => new Date().toISOString();

/**
 * The row to insert or set for a record. An absent optional field is written as null, so it clears.
 * The schemas take any text as an id or a timestamp, so a blank id or a date the column cannot hold
 * is refused here, by the field's name.
 */
export function encodeRecord<T extends Record<string, unknown>, TTable extends Table>(
  codec: EntityCodec<T, TTable>,
  record: T,
): InferInsertModel<TTable> {
  const row: Record<string, unknown> = {};
  if (String(record['id']).trim() === '') throw new RefusedWrite(400, 'The id is empty.');
  for (const [key, field] of Object.entries(codec.fields)) {
    const value = record[key];
    if (value === undefined) row[field.column] = null;
    else if (field.encoding === 'json') row[field.column] = JSON.stringify(value);
    else if (field.encoding === 'epochMs') {
      const time = Date.parse(String(value));
      if (Number.isNaN(time)) throw new RefusedWrite(400, `${key} is not a date.`);
      row[field.column] = time;
    } else row[field.column] = value;
  }
  // Every key written is a column of TTable (Field.column is keyof its row).
  return row as InferInsertModel<TTable>;
}

/**
 * The record a row holds, or null when the schema rejects it. A rejected row is logged with its
 * entity, id and the paths of the failing fields, never their values.
 */
export function decodeRow<T, TTable extends Table>(
  codec: EntityCodec<T, TTable>,
  row: Record<string, unknown>,
  supplied: Partial<T> = {},
): T | null {
  const raw: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(codec.fields)) {
    const stored = row[field.column];
    if (stored === null || stored === undefined) {
      if (field.ifNull) raw[key] = field.ifNull();
    } else if (field.encoding === 'json') {
      raw[key] = readJson(String(stored));
    } else if (field.encoding === 'epochMs') {
      raw[key] = new Date(Number(stored)).toISOString();
    } else {
      raw[key] = stored;
    }
  }
  for (const [key, fill] of Object.entries(codec.noColumn)) {
    if (fill) raw[key] = fill(raw);
  }

  const result = codec.schema.safeParse({ ...raw, ...supplied });
  if (result.success) return result.data;
  console.warn('[dal-server] Dropped an invalid row.', {
    entity: codec.entity,
    id: String(row['id']),
    paths: result.error.issues.map((issue) => issue.path.map(String).join('.')),
  });
  return null;
}

/** Unreadable JSON stays text, so the schema rejects the row and decodeRow logs it. */
function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
