/**
 * A change to a record. A key left out keeps its value. An optional key set to
 * `undefined` is removed; a required key cannot be `undefined`.
 */
export type Patch<T> = {
  [K in keyof T]?: Record<never, never> extends Pick<T, K> ? T[K] | undefined : T[K];
};

/**
 * Writes `patch` into `target` (a plain copy or an Immer draft) and returns it:
 * `undefined` deletes the key, so a cleared field is absent rather than undefined.
 */
export function applyPatch<T extends object>(target: T, patch: Patch<T>): T {
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) Reflect.deleteProperty(target, key);
    else Reflect.set(target, key, value);
  }
  return target;
}

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * What a form changed: the keys of `after` whose value is not the one the form opened with. Saving
 * only those leaves alone what was changed elsewhere (another tab) while the form was open.
 */
export function changesBetween<T extends object>(before: T, after: T): Partial<T> {
  const changes: Partial<T> = {};
  for (const key of Object.keys(after) as (keyof T)[]) {
    if (!same(before[key], after[key])) changes[key] = after[key];
  }
  return changes;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** A list's row by its id, or by what stands for one: a cash flow's year, a stakeholder's name. A plain value is its own. */
const rowKey = (row: unknown): string => String(isRecord(row) ? (row['id'] ?? row['year'] ?? row['name'] ?? JSON.stringify(row)) : JSON.stringify(row));

function mergeValue(before: unknown, mine: unknown, theirs: unknown, clash: () => void): unknown {
  if (same(before, mine) || same(mine, theirs)) return theirs;
  if (same(before, theirs)) return mine;
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const rowsOf = (rows: readonly unknown[]) => new Map(rows.map((row) => [rowKey(row), row]));
    const [was, my, their] = [rowsOf(Array.isArray(before) ? before : []), rowsOf(mine), rowsOf(theirs)];
    // Two rows with one key cannot be told apart, and merging would drop one.
    if (my.size < mine.length || their.size < theirs.length) {
      clash();
      return mine;
    }
    /** Added since `before`, or changed: the other side's removal must not take it. */
    const edited = (key: string, row: unknown) => !was.has(key) || !same(was.get(key), row);
    const kept = [...their].filter(([key, row]) => my.has(key) || edited(key, row));
    const added = [...my].filter(([key, row]) => !their.has(key) && edited(key, row));
    return [...kept.map(([key, row]) => (my.has(key) ? mergeValue(was.get(key), my.get(key), row, clash) : row)), ...added.map(([, row]) => row)];
  }
  if (isRecord(mine) && isRecord(theirs)) {
    const from = isRecord(before) ? before : {};
    const fields = [...new Set([...Object.keys(theirs), ...Object.keys(mine)])].map((key) => [key, mergeValue(from[key], mine[key], theirs[key], clash)]);
    // A field one side cleared is absent, not undefined.
    return Object.fromEntries(fields.filter(([, value]) => value !== undefined));
  }
  clash();
  return mine;
}

/**
 * Two people's edits of one form's values, both made from `before`: theirs, with what I changed on
 * top. Lists merge row by row (by `id`), so a row added on each side stays. A field both changed
 * keeps mine and is named in `clashes`, for its owner to decide.
 */
export function mergeEdits<T extends object>(before: T, mine: T, theirs: T): { merged: T; clashes: (keyof T)[] } {
  const merged = { ...theirs };
  const clashes: (keyof T)[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(mine)]) as Set<keyof T>) {
    let clashed = false;
    // Each value comes from the same key of one of the three.
    const value = mergeValue(before[key], mine[key], theirs[key], () => (clashed = true)) as T[keyof T];
    if (value === undefined && !(key in mine)) delete merged[key];
    else merged[key] = value;
    if (clashed) clashes.push(key);
  }
  return { merged, clashes };
}
