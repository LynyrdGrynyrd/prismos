import { expect, it, vi } from 'vitest';

// Zod probes for eval with `new Function` when it builds an object schema. Under the app's CSP that
// probe is a reported violation on every page, even though Zod catches the error.
it('builds and parses an object schema without calling Function', async () => {
  const spy = vi.spyOn(globalThis, 'Function');
  const { z } = await import('../zod');

  const schema = z.object({ name: z.string(), count: z.number() });

  expect(schema.parse({ name: 'a', count: 1 })).toEqual({ name: 'a', count: 1 });
  expect(spy).not.toHaveBeenCalled();
});
