// eslint-disable-next-line no-restricted-imports -- the one file that imports zod; everything else imports z from here
import { config } from 'zod';

// Zod probes for eval with `new Function` when it builds an object schema, and the app's CSP reports
// that probe as a violation on every page. jitless skips the probe; it must run before any schema is built.
config({ jitless: true });

// Re-exported name by name for `import * as z`: an exported `z` object carries every Zod language pack
// (about 57 KB gzip) into each page, because a bundler can't drop the parts of an object.
// eslint-disable-next-line no-restricted-imports -- as above
export * from 'zod';
