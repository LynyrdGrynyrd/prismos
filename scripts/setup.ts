/**
 * Pippin first-run setup script.
 * Generates .env.local with a random BETTER_AUTH_SECRET and creates the data/ directory.
 *
 * Usage: npm run setup
 */

import { randomBytes } from 'crypto';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

const envPath = join(process.cwd(), '.env.local');

if (existsSync(envPath)) {
  console.log('.env.local already exists. Skipping setup.');
  process.exit(0);
}

const secret = randomBytes(32).toString('base64');
const envContent = `# Pippin local development
PIPPIN_DB=file:./data/portfolio.db
BETTER_AUTH_SECRET=${secret}
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_AUTH_ENABLED=true
PIPPIN_OWNER_EMAIL=owner@example.com
`;

const dataDir = join(process.cwd(), 'data');
if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });

writeFileSync(envPath, envContent);
console.log('Created .env.local with:');
console.log('  PIPPIN_DB=file:./data/portfolio.db');
console.log('  BETTER_AUTH_SECRET=(generated)');
console.log('  BETTER_AUTH_URL=http://localhost:3000');
console.log('  NEXT_PUBLIC_AUTH_ENABLED=true');
console.log('  PIPPIN_OWNER_EMAIL=owner@example.com (the first account must use it; change it before signing up)');
console.log('\nRun: npm run dev');
