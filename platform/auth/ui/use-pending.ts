import { useRef, useState } from 'react';

/** Dims a button that is aria-disabled, as `disabled` would. */
export const PENDING_CLASS = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

/**
 * One request at a time from buttons that keep keyboard focus while it runs (D-11): `disabled`
 * drops focus to <body>, so a busy button takes `aria-disabled={pending}` and PENDING_CLASS, and a
 * second press while the first runs does nothing.
 */
export function usePending() {
  const running = useRef(false);
  const [pending, setPending] = useState(false);

  async function run(task: () => Promise<void>): Promise<void> {
    if (running.current) return;
    running.current = true;
    setPending(true);
    try {
      await task();
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return { pending, run };
}
