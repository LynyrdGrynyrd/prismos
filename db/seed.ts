/**
 * PrismOS demo data seeder.
 *
 * Inserts the Cooper case-study demo portfolio, projects, gate reviews and ideas into the
 * configured libsql/SQLite database via the Drizzle DAL. Idempotent — skips
 * insertion if demo portfolio already exists.
 *
 * Usage: npm run db:seed
 * Requires: PRISMOS_DB env var pointing to a migrated database.
 */

import { getDb } from './client';
import { isDbMode } from '@/platform/runtime/env-check';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { DEMO_GATE_REVIEWS, DEMO_PORTFOLIO, DEMO_PROJECTS, DEMO_IDEAS } from '@/composition/demo/demo-portfolio';

async function seed(): Promise<void> {
  if (!isDbMode()) {
    console.error('PRISMOS_DB is not set. Seed requires a database (localStorage mode does not need seeding).');
    process.exit(1);
  }

  const db = getDb();
  if (!db) {
    console.error('Failed to connect to database.');
    process.exit(1);
  }

  const dal = createDrizzleDAL(db);

  // Idempotency check — skip if demo portfolio already exists
  const existing = await dal.portfolio.get();
  if (existing?.id === DEMO_PORTFOLIO.id) {
    console.log('Demo data already present. Nothing to do.');
    return;
  }

  console.log('Seeding demo portfolio...');
  await dal.portfolio.upsert(DEMO_PORTFOLIO);
  console.log(`  portfolio: ${DEMO_PORTFOLIO.name}`);

  console.log('Seeding demo projects...');
  for (const project of DEMO_PROJECTS) {
    await dal.projects.create(project);
    console.log(`  project: ${project.name}`);
  }

  console.log('Seeding demo gate reviews...');
  for (const review of DEMO_GATE_REVIEWS) {
    await dal.gateReviews.create(review);
  }
  console.log(`  gate reviews: ${DEMO_GATE_REVIEWS.length}`);

  console.log('Seeding demo ideas...');
  for (const idea of DEMO_IDEAS) {
    await dal.ideas.create(idea);
    console.log(`  idea: ${idea.title}`);
  }

  console.log('\nSeed complete.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
