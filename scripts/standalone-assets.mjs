// The standalone server serves neither public/ nor .next/static/ until they sit beside it (next.config.ts `output: 'standalone'`).
import { cpSync } from 'node:fs';

cpSync('public', '.next/standalone/public', { recursive: true });
cpSync('.next/static', '.next/standalone/.next/static', { recursive: true });
