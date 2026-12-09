#!/usr/bin/env node

/**
 * Custom entry point for Docker deployment.
 * Validates env → runs migrations → starts Next.js standalone server.
 */

async function main() {
  // 1. Validate environment
  const { validateEnv } = require('./platform/runtime/env-check');
  validateEnv();

  // 2. Run migrations if DB mode
  const { runMigrations } = require('./db/migrate');
  await runMigrations();

  // 3. Start Next.js
  require('./.next/standalone/server.js');
}

main().catch((err) => {
  console.error('Failed to start PrismOS:', err);
  process.exit(1);
});
