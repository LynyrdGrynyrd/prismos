import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { asc, eq } from 'drizzle-orm';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as dbSchema from '@/db/schema';
import { decodeRow } from '../db-codec/codec';
import { gateReviewCodec } from '../db-codec/gate-review';
import { fromLegacyGateDecision, LegacyGateDecisionSchema } from '@/modules/gates/model/legacy-gate-decision';

const MIGRATION = '0002_gate_decisions_to_reviews';

/** Decisions as a project stored them before G-01: one full, one bare with blank notes. */
const LEGACY = [
  {
    id: 'gd-a-g3',
    projectId: 'proj-a',
    gate: 3,
    date: '2025-08-15',
    decision: 'go',
    mustMeetCriteria: [{ criterion: 'Prototype meets spec', met: true, notes: 'bench data' }],
    shouldMeetCriteria: [{ criterion: 'ECV above hurdle', score: 8 }],
    resourcesCommitted: true,
    committedFTEs: 8,
    committedBudget: 1_800_000,
    notes: 'Approved for Development.',
    ecvSnapshot: {
      gateNumber: 3,
      capturedAt: '2025-08-15T14:00:00Z',
      ecv: 1_791_000,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: 14_290_000,
        probabilityCommercialSuccess: 0.65,
        probabilityValidationSuccess: 0.85,
        probabilityDevelopmentSuccess: 0.7,
        probabilityFeasibilitySuccess: 1,
        commercializationCost: 2_200_000,
        validationCost: 900_000,
        devCost: 1_800_000,
        feasibilityCost: 250_000,
      },
    },
    prismEvaluationId: 'eval-a',
    decidedBy: 'Portfolio Review Board',
  },
  {
    id: 'gd-a-g4',
    projectId: 'proj-a',
    gate: 4,
    date: '2026-02-01',
    decision: 'recycle',
    mustMeetCriteria: [],
    shouldMeetCriteria: [],
    resourcesCommitted: false,
    notes: ' ',
  },
];

let dir: string;
let client: Client;
let db: LibSQLDatabase<typeof dbSchema>;

/**
 * An older database (migrated up to the migration before this one) holding a project with legacy
 * decisions and a review saved before `updatedAt` had a column, then migrated to the current schema.
 */
beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prismos-migration-'));
  const older = path.join(dir, 'older');
  fs.cpSync(path.resolve(process.cwd(), 'drizzle'), older, { recursive: true });
  fs.rmSync(path.join(older, `${MIGRATION}.sql`));
  const journalPath = path.join(older, 'meta', '_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf-8')) as { entries: { tag: string }[] };
  journal.entries = journal.entries.filter((entry) => entry.tag !== MIGRATION);
  fs.writeFileSync(journalPath, JSON.stringify(journal));

  client = createClient({ url: `file:${path.join(dir, 'older.db')}` });
  db = drizzle(client, { schema: dbSchema });
  await migrate(db, { migrationsFolder: older });
  await client.execute({
    sql: 'INSERT INTO projects (id, name, gateDecisions) VALUES (?, ?, ?), (?, ?, NULL)',
    args: ['proj-a', 'A', JSON.stringify(LEGACY), 'proj-b', 'B'],
  });
  await client.execute({
    sql: 'INSERT INTO gateReviews (id, projectId, gateNumber, decision, rationale, reviewDate, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
    args: ['gr-saved', 'proj-b', 2, 'hold', 'Wait for data', '2026-01-10', Date.parse('2026-01-10T09:00:00Z')],
  });

  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
});

afterAll(() => {
  client.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe(`migration ${MIGRATION} (G-01)`, () => {
  it('turns each legacy decision into the review fromLegacyGateDecision gives', async () => {
    // Read as the Drizzle DAL reads (dal-server.ts), so the boolean column maps.
    const rows = await db
      .select()
      .from(dbSchema.gateReviews)
      .where(eq(dbSchema.gateReviews.projectId, 'proj-a'))
      .orderBy(asc(dbSchema.gateReviews.gateNumber));
    const decoded = rows.map((row) => decodeRow(gateReviewCodec, row));
    const expected = LEGACY.map((d) => fromLegacyGateDecision('proj-a', LegacyGateDecisionSchema.parse(d)));
    // The DB keeps createdAt and updatedAt as epoch milliseconds: compare them as instants.
    const instant = (review: (typeof expected)[number] | null) =>
      review && { ...review, createdAt: Date.parse(review.createdAt), updatedAt: Date.parse(review.updatedAt) };
    expect(decoded.map(instant)).toEqual(expected.map(instant));
  });

  it('gives a review saved before the column its creation time as updatedAt', async () => {
    const { rows } = await client.execute("SELECT createdAt, updatedAt FROM gateReviews WHERE id = 'gr-saved'");
    expect(rows[0]?.['updatedAt']).toBe(rows[0]?.['createdAt']);
  });

  it('drops the projects.gateDecisions column', async () => {
    const { rows } = await client.execute('PRAGMA table_info(projects)');
    expect(rows.map((row) => row['name'])).not.toContain('gateDecisions');
  });
});
