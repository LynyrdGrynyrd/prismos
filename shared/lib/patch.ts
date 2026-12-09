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
