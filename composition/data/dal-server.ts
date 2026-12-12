/**
 * Drizzle/libsql DAL implementation — server-side only.
 *
 * Never import this file in 'use client' components. DB-mode client code
 * should call Next.js API routes (app/api/dal/) which wrap this module.
 *
 * Entity rows are read, created and updated only through the field maps in
 * ./db-codec (JSON text for arrays and objects; Zod validates every row read).
 */

import { eq, inArray } from 'drizzle-orm';
import type { ResultSet } from '@libsql/client';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import * as schema from '@/db/schema';
import type { DataAccessLayer } from './dal';
import { decodeRow, encodeRecord } from './db-codec/codec';
import { projectCodec } from './db-codec/project';
import { ideaCodec } from './db-codec/idea';
import { portfolioCodec } from './db-codec/portfolio';
import { scenarioCodec } from './db-codec/scenario';
import { gateReviewCodec } from './db-codec/gate-review';
import { postLaunchReviewCodec } from './db-codec/post-launch-review';
import { keyResultCodec, objectiveCodec } from './db-codec/objective';
import { scorecardCodec, scorecardRaterCodec } from './db-codec/scorecard';
import type { KeyResult, Objective, ScorecardRater, ScorecardRecord } from '@/modules/strategy/model';

// ---------------------------------------------------------------------------
// Helpers (settings values; entity rows go through ./db-codec)
// ---------------------------------------------------------------------------

function jsonWrite(value: unknown): string {
  return JSON.stringify(value);
}

function jsonRead<T>(text: string | null | undefined): T | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/** Takes the database or a transaction on it, so replaceAll can run the same writes in one transaction. */
export function createDrizzleDAL(db: BaseSQLiteDatabase<'async', ResultSet, typeof schema>): DataAccessLayer {
  /**
   * An objective from its row and its key-result rows, in their stored order. One unreadable key
   * result drops the whole objective (decodeRow logs it), as any invalid row is dropped: returning
   * it short would let the next save delete the hidden row for good.
   */
  function decodeObjective(
    row: typeof schema.objectives.$inferSelect,
    krRows: (typeof schema.keyResults.$inferSelect)[],
  ): Objective | null {
    const keyResults = krRows
      .filter((kr) => kr.objectiveId === row.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((kr) => decodeRow(keyResultCodec, kr));
    if (!keyResults.every(isPresent)) return null;
    return decodeRow(objectiveCodec, row, { keyResults });
  }

  async function insertKeyResults(
    tx: BaseSQLiteDatabase<'async', ResultSet, typeof schema>,
    objectiveId: string,
    keyResults: readonly KeyResult[],
  ): Promise<void> {
    if (keyResults.length === 0) return;
    await tx
      .insert(schema.keyResults)
      .values(keyResults.map((kr, sortOrder) => ({ ...encodeRecord(keyResultCodec, kr), objectiveId, sortOrder })));
  }

  /**
   * A scorecard from its row and its rater and score rows, raters in their stored order. One
   * unreadable rater drops the whole scorecard, as an unreadable key result drops its objective.
   */
  function decodeScorecard(
    row: typeof schema.scorecards.$inferSelect,
    raterRows: (typeof schema.scorecardRaters.$inferSelect)[],
    scoreRows: (typeof schema.scorecardScores.$inferSelect)[],
  ): ScorecardRecord | null {
    const raters = raterRows
      .filter((rater) => rater.scorecardId === row.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((rater) => {
        const scores = Object.fromEntries(
          scoreRows.filter((s) => s.scorecardId === row.id && s.raterId === rater.id).map((s) => [s.itemId, s.score]),
        );
        return decodeRow(scorecardRaterCodec, rater, { scores });
      });
    if (!raters.every(isPresent)) return null;
    return decodeRow(scorecardCodec, row, { raters });
  }

  async function insertRaters(
    tx: BaseSQLiteDatabase<'async', ResultSet, typeof schema>,
    scorecardId: string,
    raters: readonly ScorecardRater[],
  ): Promise<void> {
    if (raters.length === 0) return;
    await tx
      .insert(schema.scorecardRaters)
      .values(raters.map((rater, sortOrder) => ({ ...encodeRecord(scorecardRaterCodec, rater), scorecardId, sortOrder })));
    const scores = raters.flatMap((rater) =>
      Object.entries(rater.scores).map(([itemId, score]) => ({ scorecardId, raterId: rater.id, itemId, score })),
    );
    if (scores.length > 0) await tx.insert(schema.scorecardScores).values(scores);
  }

  /** Some scorecards with their rows; `every` reads all rater and score rows instead of binding every id. */
  async function loadScorecards(rows: (typeof schema.scorecards.$inferSelect)[], every = false): Promise<ScorecardRecord[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);
    const raterRows = every
      ? await db.select().from(schema.scorecardRaters)
      : await db.select().from(schema.scorecardRaters).where(inArray(schema.scorecardRaters.scorecardId, ids));
    const scoreRows = every
      ? await db.select().from(schema.scorecardScores)
      : await db.select().from(schema.scorecardScores).where(inArray(schema.scorecardScores.scorecardId, ids));
    return rows.map((row) => decodeScorecard(row, raterRows, scoreRows)).filter(isPresent);
  }

  return {
    // -----------------------------------------------------------------------
    // Projects
    // -----------------------------------------------------------------------
    projects: {
      async list() {
        const rows = await db.select().from(schema.projects);
        return rows.map((row) => decodeRow(projectCodec, row)).filter(isPresent);
      },

      async get(id) {
        const rows = await db.select().from(schema.projects).where(eq(schema.projects.id, id));
        return rows[0] ? decodeRow(projectCodec, rows[0]) : null;
      },

      async create(project) {
        await db.insert(schema.projects).values(encodeRecord(projectCodec, project));
        return project;
      },

      async bulkCreate(projects) {
        for (const project of projects) {
          await this.create(project);
        }
      },

      async update(id, project) {
        const { id: _id, ...values } = encodeRecord(projectCodec, project);
        await db.update(schema.projects).set(values).where(eq(schema.projects.id, id));
      },

      async delete(id) {
        await db.delete(schema.projects).where(eq(schema.projects.id, id));
      },
    },

    // -----------------------------------------------------------------------
    // Ideas
    // -----------------------------------------------------------------------
    ideas: {
      async list() {
        const rows = await db.select().from(schema.ideas);
        return rows.map((row) => decodeRow(ideaCodec, row)).filter(isPresent);
      },

      async get(id) {
        const rows = await db.select().from(schema.ideas).where(eq(schema.ideas.id, id));
        return rows[0] ? decodeRow(ideaCodec, rows[0]) : null;
      },

      async create(idea) {
        await db.insert(schema.ideas).values(encodeRecord(ideaCodec, idea));
        return idea;
      },

      async update(id, idea) {
        const { id: _id, ...values } = encodeRecord(ideaCodec, idea);
        await db.update(schema.ideas).set(values).where(eq(schema.ideas.id, id));
      },

      async delete(id) {
        await db.delete(schema.ideas).where(eq(schema.ideas.id, id));
      },
    },

    // -----------------------------------------------------------------------
    // Portfolio (single-row model)
    // -----------------------------------------------------------------------
    portfolio: {
      async get() {
        const rows = await db.select().from(schema.portfolios);
        return rows[0] ? decodeRow(portfolioCodec, rows[0]) : null;
      },

      async upsert(portfolio) {
        const existing = await db
          .select()
          .from(schema.portfolios)
          .where(eq(schema.portfolios.id, portfolio.id));
        const { id: _id, ...values } = encodeRecord(portfolioCodec, portfolio);

        if (existing[0]) {
          await db.update(schema.portfolios).set(values).where(eq(schema.portfolios.id, portfolio.id));
        } else {
          await db.insert(schema.portfolios).values(encodeRecord(portfolioCodec, portfolio));
        }
      },
    },

    // -----------------------------------------------------------------------
    // Scenarios (with scenarioProjects junction)
    // -----------------------------------------------------------------------
    scenarios: {
      async list() {
        const rows = await db.select().from(schema.scenarios);
        const junctionRows = await db.select().from(schema.scenarioProjects);

        return rows
          .map((row) =>
            decodeRow(scenarioCodec, row, {
              includedProjectIds: junctionRows.filter((j) => j.scenarioId === row.id).map((j) => j.projectId),
            }),
          )
          .filter(isPresent);
      },

      async get(id) {
        const rows = await db.select().from(schema.scenarios).where(eq(schema.scenarios.id, id));
        if (!rows[0]) return null;

        const junctionRows = await db
          .select()
          .from(schema.scenarioProjects)
          .where(eq(schema.scenarioProjects.scenarioId, id));
        return decodeRow(scenarioCodec, rows[0], { includedProjectIds: junctionRows.map((j) => j.projectId) });
      },

      async create(scenario) {
        await db.insert(schema.scenarios).values(encodeRecord(scenarioCodec, scenario));

        if (scenario.includedProjectIds.length > 0) {
          await db.insert(schema.scenarioProjects).values(
            scenario.includedProjectIds.map((projectId) => ({
              scenarioId: scenario.id,
              projectId,
            })),
          );
        }
        return scenario;
      },

      async update(id, scenario) {
        const existing = await db.select().from(schema.scenarios).where(eq(schema.scenarios.id, id));
        if (!existing[0]) return;

        const { id: _id, ...values } = encodeRecord(scenarioCodec, scenario);
        await db.update(schema.scenarios).set(values).where(eq(schema.scenarios.id, id));

        await db
          .delete(schema.scenarioProjects)
          .where(eq(schema.scenarioProjects.scenarioId, id));
        if (scenario.includedProjectIds.length > 0) {
          await db.insert(schema.scenarioProjects).values(
            scenario.includedProjectIds.map((projectId) => ({
              scenarioId: id,
              projectId,
            })),
          );
        }
      },

      async delete(id) {
        // scenarioProjects FK cascade handles junction cleanup
        await db.delete(schema.scenarios).where(eq(schema.scenarios.id, id));
      },
    },

    // -----------------------------------------------------------------------
    // Objectives (S-04), each with its keyResults rows in order
    // -----------------------------------------------------------------------
    objectives: {
      async list() {
        const rows = await db.select().from(schema.objectives);
        const krRows = await db.select().from(schema.keyResults);
        return rows.map((row) => decodeObjective(row, krRows)).filter(isPresent);
      },

      async get(id) {
        const rows = await db.select().from(schema.objectives).where(eq(schema.objectives.id, id));
        if (!rows[0]) return null;
        const krRows = await db.select().from(schema.keyResults).where(eq(schema.keyResults.objectiveId, id));
        return decodeObjective(rows[0], krRows);
      },

      // Each write is one transaction: the objective and its key results land, or none of it does.
      async create(objective) {
        await db.transaction(async (tx) => {
          await tx.insert(schema.objectives).values(encodeRecord(objectiveCodec, objective));
          await insertKeyResults(tx, objective.id, objective.keyResults);
        });
        return objective;
      },

      async update(id, objective) {
        await db.transaction(async (tx) => {
          const existing = await tx.select().from(schema.objectives).where(eq(schema.objectives.id, id));
          if (!existing[0]) return;
          const { id: _id, ...values } = encodeRecord(objectiveCodec, objective);
          await tx.update(schema.objectives).set(values).where(eq(schema.objectives.id, id));
          await tx.delete(schema.keyResults).where(eq(schema.keyResults.objectiveId, id));
          await insertKeyResults(tx, id, objective.keyResults);
        });
      },

      async delete(id) {
        await db.transaction(async (tx) => {
          // The foreign key cascades too; deleting the rows first does not depend on it being enforced.
          await tx.delete(schema.keyResults).where(eq(schema.keyResults.objectiveId, id));
          await tx.delete(schema.objectives).where(eq(schema.objectives.id, id));
        });
      },
    },

    // -----------------------------------------------------------------------
    // Scorecards (S-09), each with its raters and their scores
    // -----------------------------------------------------------------------
    scorecards: {
      async list() {
        return loadScorecards(await db.select().from(schema.scorecards), true);
      },

      async listByProject(projectId) {
        return loadScorecards(await db.select().from(schema.scorecards).where(eq(schema.scorecards.projectId, projectId)));
      },

      async get(id) {
        const [scorecard] = await loadScorecards(await db.select().from(schema.scorecards).where(eq(schema.scorecards.id, id)));
        return scorecard ?? null;
      },

      // Each write is one transaction: the scorecard, its raters and their scores land, or none of it does.
      async create(scorecard) {
        await db.transaction(async (tx) => {
          await tx.insert(schema.scorecards).values(encodeRecord(scorecardCodec, scorecard));
          await insertRaters(tx, scorecard.id, scorecard.raters);
        });
        return scorecard;
      },

      async update(id, scorecard) {
        await db.transaction(async (tx) => {
          const existing = await tx.select().from(schema.scorecards).where(eq(schema.scorecards.id, id));
          if (!existing[0]) return;
          const { id: _id, ...values } = encodeRecord(scorecardCodec, scorecard);
          await tx.update(schema.scorecards).set(values).where(eq(schema.scorecards.id, id));
          await tx.delete(schema.scorecardScores).where(eq(schema.scorecardScores.scorecardId, id));
          await tx.delete(schema.scorecardRaters).where(eq(schema.scorecardRaters.scorecardId, id));
          await insertRaters(tx, id, scorecard.raters);
        });
      },

      async delete(id) {
        await db.transaction(async (tx) => {
          // The foreign keys cascade too; deleting the rows first does not depend on them being enforced.
          await tx.delete(schema.scorecardScores).where(eq(schema.scorecardScores.scorecardId, id));
          await tx.delete(schema.scorecardRaters).where(eq(schema.scorecardRaters.scorecardId, id));
          await tx.delete(schema.scorecards).where(eq(schema.scorecards.id, id));
        });
      },
    },

    // -----------------------------------------------------------------------
    // Gate Reviews
    // -----------------------------------------------------------------------
    gateReviews: {
      async list() {
        const rows = await db.select().from(schema.gateReviews);
        return rows.map((row) => decodeRow(gateReviewCodec, row)).filter(isPresent);
      },

      async listByProject(projectId) {
        const rows = await db
          .select()
          .from(schema.gateReviews)
          .where(eq(schema.gateReviews.projectId, projectId));
        return rows.map((row) => decodeRow(gateReviewCodec, row)).filter(isPresent);
      },

      async get(id) {
        const rows = await db.select().from(schema.gateReviews).where(eq(schema.gateReviews.id, id));
        return rows[0] ? decodeRow(gateReviewCodec, rows[0]) : null;
      },

      async create(review) {
        await db.insert(schema.gateReviews).values(encodeRecord(gateReviewCodec, review));
        return review;
      },

      async update(id, review) {
        const { id: _id, ...values } = encodeRecord(gateReviewCodec, review);
        await db.update(schema.gateReviews).set(values).where(eq(schema.gateReviews.id, id));
      },

      async delete(id) {
        await db.delete(schema.gateReviews).where(eq(schema.gateReviews.id, id));
      },
    },

    // -----------------------------------------------------------------------
    // Post-Launch Reviews
    // -----------------------------------------------------------------------
    postLaunchReviews: {
      async list() {
        const rows = await db.select().from(schema.postLaunchReviews);
        return rows.map((row) => decodeRow(postLaunchReviewCodec, row)).filter(isPresent);
      },

      async listByProject(projectId) {
        const rows = await db
          .select()
          .from(schema.postLaunchReviews)
          .where(eq(schema.postLaunchReviews.projectId, projectId));
        return rows.map((row) => decodeRow(postLaunchReviewCodec, row)).filter(isPresent);
      },

      async get(id) {
        const rows = await db
          .select()
          .from(schema.postLaunchReviews)
          .where(eq(schema.postLaunchReviews.id, id));
        return rows[0] ? decodeRow(postLaunchReviewCodec, rows[0]) : null;
      },

      async create(review) {
        await db.insert(schema.postLaunchReviews).values(encodeRecord(postLaunchReviewCodec, review));
        return review;
      },

      async update(id, review) {
        const { id: _id, ...values } = encodeRecord(postLaunchReviewCodec, review);
        await db
          .update(schema.postLaunchReviews)
          .set(values)
          .where(eq(schema.postLaunchReviews.id, id));
      },

      async delete(id) {
        await db.delete(schema.postLaunchReviews).where(eq(schema.postLaunchReviews.id, id));
      },
    },

    // -----------------------------------------------------------------------
    // Settings (key/value store, JSON values)
    // -----------------------------------------------------------------------
    settings: {
      async get(key) {
        const rows = await db
          .select()
          .from(schema.settings)
          .where(eq(schema.settings.key, key));
        if (!rows[0]?.value) return null;
        return jsonRead(rows[0].value);
      },

      async set(key, value) {
        const existing = await db
          .select()
          .from(schema.settings)
          .where(eq(schema.settings.key, key));

        const serialized = jsonWrite(value);
        if (existing[0]) {
          await db
            .update(schema.settings)
            .set({ value: serialized })
            .where(eq(schema.settings.key, key));
        } else {
          await db.insert(schema.settings).values({
            id: `setting-${key}`,
            key,
            value: serialized,
          });
        }
      },
    },

    /** One transaction: delete every shared row, then insert the snapshot. Users, invites and settings stay. */
    async replaceAll(snapshot) {
      await db.transaction(async (tx) => {
        await tx.delete(schema.scorecardScores);
        await tx.delete(schema.scorecardRaters);
        await tx.delete(schema.scorecards);
        await tx.delete(schema.keyResults);
        await tx.delete(schema.objectives);
        await tx.delete(schema.postLaunchReviews);
        await tx.delete(schema.gateReviews);
        await tx.delete(schema.scenarios);
        await tx.delete(schema.ideas);
        await tx.delete(schema.projects);
        await tx.delete(schema.portfolios);
        const dal = createDrizzleDAL(tx);
        await dal.portfolio.upsert(snapshot.portfolio);
        for (const project of snapshot.projects) await dal.projects.create(project);
        for (const idea of snapshot.ideas) await dal.ideas.create(idea);
        for (const scenario of snapshot.scenarios) await dal.scenarios.create(scenario);
        for (const review of snapshot.gateReviews) await dal.gateReviews.create(review);
        for (const review of snapshot.postLaunchReviews) await dal.postLaunchReviews.create(review);
        for (const objective of snapshot.objectives) await dal.objectives.create(objective);
        for (const scorecard of snapshot.scorecards) await dal.scorecards.create(scorecard);
      });
    },
  };
}
