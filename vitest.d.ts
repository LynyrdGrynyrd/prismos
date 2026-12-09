import 'vitest';

// vitest-axe 0.1.0 still augments the global `Vi` namespace, which Vitest 5 no longer reads.
declare module 'vitest' {
  interface Matchers<R, T> {
    toHaveNoViolations: () => R;
  }
}
