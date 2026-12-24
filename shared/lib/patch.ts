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
