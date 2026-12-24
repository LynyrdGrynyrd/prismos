import { execSync } from 'node:child_process';
import type { NextConfig } from 'next';
import packageJson from './package.json';

// Next compiles this file to CommonJS, which provides __dirname (import.meta would make Node load it as ESM).

/** The commit being built: the host's variable, else git's. A build outside a repository has none. */
function commit(): string | undefined {
  const given = process.env.NEXT_PUBLIC_GIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_SHA;
  if (given) return given;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return undefined;
  }
}
const sha = commit();
// One id per build, which the service worker's address carries. The build's workers inherit it, so all agree.
const buildId = (process.env.NEXT_PUBLIC_BUILD_ID ??= Date.now().toString(36));

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
    NEXT_PUBLIC_BUILD_ID: buildId,
    ...(sha && { NEXT_PUBLIC_GIT_SHA: sha }),
  },
  output: 'standalone',
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
      ],
    },
  ],
  outputFileTracingRoot: __dirname,
  // next/image is unused. Turning the optimizer off lets the output drop sharp and its LGPL libvips binaries.
  images: { unoptimized: true },
  // register() (instrumentation.ts) migrates from ./drizzle as the server starts. Nothing imports the
  // folder, so tracing would leave it out of the standalone output and Vercel's functions.
  outputFileTracingIncludes: {
    '/*': ['./drizzle/*.sql', './drizzle/meta/_journal.json'],
  },
  outputFileTracingExcludes: {
    '/*': ['./node_modules/@img/**/*', './node_modules/sharp/**/*'],
    'next-server': ['./node_modules/@img/**/*', './node_modules/sharp/**/*'],
  },
  // Upgrades follow PLAN-style steps, not reminders that `next dev` writes into AGENTS.md.
  experimental: { agentUpgrade: false },
};

export default nextConfig;
