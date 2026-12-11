import type { NextConfig } from 'next';

// Next compiles this file to CommonJS, which provides __dirname (import.meta would make Node load it as ESM).

const nextConfig: NextConfig = {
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
  outputFileTracingExcludes: {
    '/*': ['./node_modules/@img/**/*', './node_modules/sharp/**/*'],
    'next-server': ['./node_modules/@img/**/*', './node_modules/sharp/**/*'],
  },
  // Upgrades follow PLAN-style steps, not reminders that `next dev` writes into AGENTS.md.
  experimental: { agentUpgrade: false },
};

export default nextConfig;
