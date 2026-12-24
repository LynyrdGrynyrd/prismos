import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    // next.config.ts writes this into a build.
    env: { NEXT_PUBLIC_APP_VERSION: packageJson.version },
    setupFiles: ['./vitest.setup.ts'],
    // Agent worktrees inside the repo hold whole copies of it.
    exclude: ['node_modules', 'e2e/**', '.claude/worktrees/**'],
  },
  resolve: {
    alias: {
      '@': path.dirname(fileURLToPath(import.meta.url)),
    },
  },
});
