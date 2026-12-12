// The standalone server serves neither public/ nor .next/static/ until they sit beside it (next.config.ts `output: 'standalone'`).
// It chdirs to its own folder, so register() (instrumentation.ts) finds the DB-mode migrations only in drizzle/ beside it.
import { cpSync } from 'node:fs';

cpSync('public', '.next/standalone/public', { recursive: true });
cpSync('.next/static', '.next/standalone/.next/static', { recursive: true });
cpSync('drizzle', '.next/standalone/drizzle', { recursive: true });
