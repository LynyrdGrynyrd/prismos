// eslint-disable-next-line no-restricted-imports -- the one file that imports zod; everything else imports z from here
import { z } from 'zod';

// Zod probes for eval with `new Function` when it builds an object schema, and the app's CSP reports
// that probe as a violation on every page. jitless skips the probe; it must run before any schema is built.
z.config({ jitless: true });

export { z };
