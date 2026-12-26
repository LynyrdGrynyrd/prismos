/**
 * Drizzle/libsql DAL implementation — server-side only.
 *
 * Never import this file in 'use client' components. DB-mode client code
 * should call Next.js API routes (app/api/dal/) which wrap this module.
 *
 * Entity rows are read, created and updated only through the field maps in
 * ./db-codec (JSON text for arrays and objects; Zod validates every row read).
 */

import { and, eq, getTableColumns, inArray, sql, type Table } from 'drizzle-orm';
import type { ResultSet } from '@libsql/client';
import type { BaseSQLiteDatabase, SQLiteTable } from 'drizzle-orm/sqlite-core';
import * as schema from '@/db/schema';
import type { DataAccessLayer } from './dal';
import type { ProjectWrite } from './project-write';
import { mergeOwnRater, mergeOwnScores, type Scorer } from './api/own-scores';
import { RefusedWrite } from './api/refused-write';
import type { SharedData } from './shared-data';
import { decodeRow, encodeRecord, type EntityCodec } from './db-codec/codec';
import { projectCodec } from './db-codec/project';
import { ideaCodec } from './db-codec/idea';
import { portfolioCodec } from './db-codec/portfolio';
import { scenarioCodec } from './db-codec/scenario';
import { gateReviewCodec } from './db-codec/gate-review';
import { postLaunchReviewCodec } from './db-codec/post-launch-review';
import { keyResultCodec, objectiveCodec } from './db-codec/objective';
import { scorecardCodec, scorecardRaterCodec } from './db-codec/scorecard';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { byRecorded, type GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { IdeaModel } from '@/modules/ideas/model';
import type { Portfolio } from '@/modules/portfolio/model';
import { editRefusal, type PrismProject } from '@/modules/projects/model';
import type { KeyResult, Objective, ScorecardRater, ScorecardRecord } from '@/modules/strategy/model';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A setting's value; a value that is not JSON reads as null. */
function jsonRead<T>(text: string | null | undefined): T | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/** The tables whose record is its one row, with nothing stored outside it. */
type FlatTable = typeof schema.projects | typeof schema.ideas | ReviewTable;

/** The flat tables whose rows belong to a project. */
type ReviewTable = typeof schema.gateReviews | typeof schema.postLaunchReviews;

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}

/** Each kind's own table. */
const KIND_TABLES = {
  projects: schema.projects,
  ideas: schema.ideas,
  portfolio: schema.portfolios,
  gateReviews: schema.gateReviews,
  scenarios: schema.scenarios,
  postLaunchReviews: schema.postLaunchReviews,
  objectives: schema.objectives,
  scorecards: schema.scorecards,
} satisfies Record<SharedData, SQLiteTable>;

const CHANGED = 'The record changed since it was loaded';

/** SQLite takes 32,766 values in one statement, and a project has dozens. */
const ROWS_PER_INSERT = 100;

/** A write that matched no row: the record was never stored, or someone deleted it. */
function requireRow({ rowsAffected }: ResultSet): void {
  if (rowsAffected === 0) throw new RefusedWrite(404, 'Not found');
}

/**
 * Whether `sent` is back in the stage the project left with its latest decision: the first half of an
 * Undo, which then deletes the decision. One already put back may still have its review on the way out.
 */
async function undoesDecision(dal: ServerDAL, stored: PrismProject, sent: PrismProject): Promise<boolean> {
  const latestFirst = (await dal.gateReviews.listByProject(stored.id)).toSorted(byRecorded).reverse();
  const last = latestFirst.find(({ before }) => before?.stage !== stored.stage);
  return last?.before?.stage === sent.stage;
}

/**
 * The DAL as the routes use it. A write to a record that is not stored rejects with a 404
 * (`RefusedWrite`), and the methods added here check, in one transaction with the write, what a
 * browser cannot be trusted to.
 */
export interface ServerDAL extends DataAccessLayer {
  /** How many stored records this DAL has left out of its lists because their schema rejects them (decodeRow logs each). */
  unreadRecords(): number;
  /**
   * Each kind's number of records and the sum of their `updatedAt`s: another text once one is added, saved
   * or deleted. The latest `updatedAt` would miss a save from a computer whose clock runs behind.
   */
  versions(): Promise<Record<SharedData, string>>;
  projects: DataAccessLayer['projects'] & {
    /** With `base`, writes only while the stored project still carries that `updatedAt`; a 409 with the stored project otherwise. So do the others that take one. */
    update(id: string, project: PrismProject, base?: string): Promise<void>;
    /** Saves a project edited from the copy stamped `base`, as far as the person may change it (`mergeOwnScores`). */
    save(id: string, sent: PrismProject, base: string, scorer: Scorer): Promise<void>;
  };
  gateReviews: DataAccessLayer['gateReviews'] & {
    update(id: string, review: GateReviewRecord, base?: string): Promise<void>;
    /** Stores a gate decision with the project it moved, or neither: a 409 when the project changed since `base`. */
    record(review: GateReviewRecord, project: PrismProject, base?: string): Promise<void>;
  };
  ideas: DataAccessLayer['ideas'] & { update(id: string, idea: IdeaModel, base?: string): Promise<void> };
  postLaunchReviews: DataAccessLayer['postLaunchReviews'] & { update(id: string, review: PostLaunchReview, base?: string): Promise<void> };
  scenarios: DataAccessLayer['scenarios'] & { update(id: string, scenario: Scenario, base?: string): Promise<void> };
  objectives: DataAccessLayer['objectives'] & { update(id: string, objective: Objective, base?: string): Promise<void> };
  portfolio: DataAccessLayer['portfolio'] & {
    /** With `base` (null when the sender had read no portfolio), a 409 when another portfolio is stored, or a newer copy of this one. */
    upsert(portfolio: Portfolio, base?: string | null): Promise<void>;
  };
  scorecards: DataAccessLayer['scorecards'] & {
    /** Replaces the scorecard, every row of it: a 409 when it changed since `base`. */
    update(id: string, scorecard: ScorecardRecord, base?: string): Promise<void>;
    /** Saves the person's own row of a stored scorecard and leaves the others as stored. */
    saveOwn(id: string, sent: ScorecardRecord, scorer: Scorer): Promise<void>;
  };
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/** Takes the database or a transaction on it, so replaceAll can run the same writes in one transaction. */
export function createDrizzleDAL(db: BaseSQLiteDatabase<'async', ResultSet, typeof schema>): ServerDAL {
  let unread = 0;

  /** The records that decoded, counting those that did not: a list goes out short, and must say so. */
  function readable<T>(records: (T | null)[]): T[] {
    const kept = records.filter(isPresent);
    unread += records.length - kept.length;
    return kept;
  }

  /** The records the rows hold; a row the schema rejects is left out (decodeRow logs it). */
  function decodeRows<T, TTable extends Table>(codec: EntityCodec<T, TTable>, rows: Record<string, unknown>[]): T[] {
    return readable(rows.map((row) => decodeRow(codec, row)));
  }

  /**
   * List, get, create, update and delete on a flat table, each by its `id` column. Writes see the
   * table as a plain SQLiteTable: Drizzle cannot relate a generic table's insert row to its own
   * `values()` and `set()` types. The call site still ties the codec to its table.
   */
  function flatRecords<T extends Record<string, unknown>, TTable extends FlatTable>(table: TTable, codec: EntityCodec<T, TTable>) {
    const target: SQLiteTable = table;
    /** Why an update matched no row: the record is gone, or no longer the copy it was made from. */
    async function refuse(id: string): Promise<never> {
      const rows = await db.select().from(table).where(eq(table.id, id));
      if (!rows[0]) throw new RefusedWrite(404, 'Not found');
      throw new RefusedWrite(409, CHANGED, decodeRow(codec, rows[0]) ?? undefined);
    }
    return {
      list: async (): Promise<T[]> => decodeRows(codec, await db.select().from(table)),
      get: async (id: string): Promise<T | null> => {
        const rows = await db.select().from(table).where(eq(table.id, id));
        return rows[0] ? decodeRow(codec, rows[0]) : null;
      },
      create: async (record: T): Promise<T> => {
        const row: Record<string, unknown> = encodeRecord(codec, record);
        await db.insert(target).values(row);
        return record;
      },
      update: async (id: string, record: T, base?: string): Promise<void> => {
        const row: Record<string, unknown> = encodeRecord(codec, record);
        const { id: _id, ...values } = row;
        // The version is part of the statement, so no save can land between the check and the write.
        const version = base === undefined ? undefined : eq(table.updatedAt, Date.parse(base));
        const { rowsAffected } = await db.update(target).set(values).where(and(eq(table.id, id), version));
        if (rowsAffected === 0) await refuse(id);
      },
      delete: async (id: string): Promise<void> => {
        requireRow(await db.delete(table).where(eq(table.id, id)));
      },
    };
  }

  /** One project's rows of a review table. */
  async function listByProject<T, TTable extends ReviewTable>(
    table: TTable,
    codec: EntityCodec<T, TTable>,
    projectId: string,
  ): Promise<T[]> {
    return decodeRows(codec, await db.select().from(table).where(eq(table.projectId, projectId)));
  }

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

  async function linkProjects(
    tx: BaseSQLiteDatabase<'async', ResultSet, typeof schema>,
    scenarioId: string,
    projectIds: readonly string[],
  ): Promise<void> {
    if (projectIds.length === 0) return;
    await tx.insert(schema.scenarioProjects).values(projectIds.map((projectId) => ({ scenarioId, projectId })));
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
    return readable(rows.map((row) => decodeScorecard(row, raterRows, scoreRows)));
  }

  const projects = flatRecords(schema.projects, projectCodec);

  return {
    unreadRecords: () => unread,

    async versions() {
      const version = ([kind, table]: [string, SQLiteTable]) =>
        sql`(select count(*) || ' ' || coalesce(sum("updatedAt"), 0) from ${table}) as ${sql.identifier(kind)}`;
      return db.get<Record<SharedData, string>>(sql`select ${sql.join(Object.entries(KIND_TABLES).map(version), sql`, `)}`);
    },

    // -----------------------------------------------------------------------
    // Projects and Ideas
    // -----------------------------------------------------------------------
    projects: {
      ...projects,

      async save(id, sent, base, scorer) {
        await db.transaction(async (tx) => {
          const dal = createDrizzleDAL(tx);
          const stored = await dal.projects.get(id);
          if (!stored) throw new RefusedWrite(404, 'Not found');
          const fresh = Date.parse(stored.updatedAt) === Date.parse(base);
          if (scorer.mayEdit && fresh) {
            // One save can hold two edits: a change of process, then a move the new process opens no gate for.
            const refused =
              editRefusal(sent, stored) &&
              editRefusal(sent, { stage: stored.stage, processVariant: sent.processVariant }, { viaGateDecision: await undoesDecision(dal, stored, sent) });
            if (refused) throw new RefusedWrite(400, refused);
            return dal.projects.update(id, sent, base);
          }
          const psModel = (await dal.portfolio.get())?.settings.psModel ?? DEFAULT_PS_MODEL;
          const merged = mergeOwnScores(stored, sent, { scorer, fresh, psModel });
          if (merged !== stored) await dal.projects.update(id, merged, stored.updatedAt);
        });
      },

      // A few statements however many projects: Turso ends a transaction after 5 seconds, and each is a round trip.
      async saveTogether(writes) {
        const { projects: table, scenarioProjects, scorecards, gateReviews, postLaunchReviews } = schema;
        await db.transaction(async (tx) => {
          const { id: rowId, updatedAt, stage, processVariant } = table;
          const rowsNow = await tx.select({ id: rowId, updatedAt, stage, processVariant }).from(table).where(inArray(rowId, writes.map(({ id }) => id)));
          const stored = new Map(rowsNow.map((row) => [row.id, row]));
          const isCurrent = ({ id, base }: ProjectWrite) => (base === null ? !stored.has(id) : stored.get(id)?.updatedAt === Date.parse(base));
          if (!writes.every(isCurrent)) throw new RefusedWrite(409, CHANGED);

          const moved = writes.flatMap(({ id, project }) => {
            const row = stored.get(id);
            return project && row && (row.stage !== project.stage || row.processVariant !== project.processVariant) ? [project] : [];
          });
          if (moved.length > 0) {
            const before = new Map(decodeRows(projectCodec, await tx.select().from(table).where(inArray(rowId, moved.map(({ id }) => id)))).map((project) => [project.id, project]));
            for (const project of moved) {
              const from = before.get(project.id);
              const refused = from && editRefusal(project, from);
              // An update's Undo goes back the way the update came, through stages no gate closes.
              if (refused && editRefusal(from, project)) throw new RefusedWrite(400, refused);
            }
          }

          const removed = writes.filter(({ project }) => project === null).map(({ id }) => id);
          if (removed.length > 0) {
            for (const records of [scenarioProjects, scorecards, gateReviews, postLaunchReviews]) {
              // Not decoded: a record this server cannot read counts too.
              const [record] = await tx.select({ projectId: records.projectId }).from(records).where(inArray(records.projectId, removed)).limit(1);
              if (record) throw new RefusedWrite(409, CHANGED);
            }
            await tx.delete(table).where(inArray(table.id, removed));
          }

          const rows = writes.flatMap(({ project }) => (project ? [encodeRecord(projectCodec, project)] : []));
          const written = Object.entries(getTableColumns(table)).filter(([key]) => key in (rows[0] ?? {}));
          const set = Object.fromEntries(written.map(([key, column]) => [key, sql`excluded.${sql.identifier(column.name)}`]));
          for (let at = 0; at < rows.length; at += ROWS_PER_INSERT) {
            await tx.insert(table).values(rows.slice(at, at + ROWS_PER_INSERT)).onConflictDoUpdate({ target: table.id, set });
          }
        });
      },
    },
    ideas: flatRecords(schema.ideas, ideaCodec),

    // -----------------------------------------------------------------------
    // Portfolio (single-row model)
    // -----------------------------------------------------------------------
    portfolio: {
      async get() {
        const [row] = await db.select().from(schema.portfolios);
        return row ? (decodeRows(portfolioCodec, [row])[0] ?? null) : null;
      },

      async upsert(portfolio: Portfolio, base?: string | null) {
        const { id: _id, ...values } = encodeRecord(portfolioCodec, portfolio);
        await db.transaction(async (tx) => {
          // An import or Clear All stores another portfolio: a save made before it must not go in beside that one, where nobody reads it.
          const [stored] = await tx.select().from(schema.portfolios);
          const same = stored?.id === portfolio.id && (stored.updatedAt === null || (typeof base === 'string' && stored.updatedAt === Date.parse(base)));
          if (base !== undefined && stored && !same) throw new RefusedWrite(409, CHANGED, decodeRow(portfolioCodec, stored) ?? undefined);
          const { rowsAffected } = await tx.update(schema.portfolios).set(values).where(eq(schema.portfolios.id, portfolio.id));
          if (rowsAffected === 0) await tx.insert(schema.portfolios).values(encodeRecord(portfolioCodec, portfolio));
        });
      },
    },

    // -----------------------------------------------------------------------
    // Scenarios (with scenarioProjects junction)
    // -----------------------------------------------------------------------
    scenarios: {
      async list() {
        const rows = await db.select().from(schema.scenarios);
        const junctionRows = await db.select().from(schema.scenarioProjects);

        return readable(
          rows.map((row) =>
            decodeRow(scenarioCodec, row, {
              includedProjectIds: junctionRows.filter((j) => j.scenarioId === row.id).map((j) => j.projectId),
            }),
          ),
        );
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

      // Each write is one transaction: a project that is not stored fails its link, and nothing of the scenario lands.
      async create(scenario) {
        await db.transaction(async (tx) => {
          await tx.insert(schema.scenarios).values(encodeRecord(scenarioCodec, scenario));
          await linkProjects(tx, scenario.id, scenario.includedProjectIds);
        });
        return scenario;
      },

      async update(id: string, scenario: Scenario, base?: string) {
        await db.transaction(async (tx) => {
          const { id: _id, ...values } = encodeRecord(scenarioCodec, scenario);
          const version = base === undefined ? undefined : eq(schema.scenarios.updatedAt, Date.parse(base));
          const { rowsAffected } = await tx.update(schema.scenarios).set(values).where(and(eq(schema.scenarios.id, id), version));
          if (rowsAffected === 0) {
            const current = await createDrizzleDAL(tx).scenarios.get(id);
            if (!current) throw new RefusedWrite(404, 'Not found');
            throw new RefusedWrite(409, CHANGED, current);
          }
          await tx.delete(schema.scenarioProjects).where(eq(schema.scenarioProjects.scenarioId, id));
          await linkProjects(tx, id, scenario.includedProjectIds);
        });
      },

      async delete(id) {
        // scenarioProjects FK cascade handles junction cleanup
        requireRow(await db.delete(schema.scenarios).where(eq(schema.scenarios.id, id)));
      },
    },

    // -----------------------------------------------------------------------
    // Objectives, each with its keyResults rows in order
    // -----------------------------------------------------------------------
    objectives: {
      async list() {
        const rows = await db.select().from(schema.objectives);
        const krRows = await db.select().from(schema.keyResults);
        return readable(rows.map((row) => decodeObjective(row, krRows)));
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

      async update(id: string, objective: Objective, base?: string) {
        await db.transaction(async (tx) => {
          const { id: _id, ...values } = encodeRecord(objectiveCodec, objective);
          const version = base === undefined ? undefined : eq(schema.objectives.updatedAt, Date.parse(base));
          const { rowsAffected } = await tx.update(schema.objectives).set(values).where(and(eq(schema.objectives.id, id), version));
          if (rowsAffected === 0) {
            const current = await createDrizzleDAL(tx).objectives.get(id);
            if (!current) throw new RefusedWrite(404, 'Not found');
            throw new RefusedWrite(409, CHANGED, current);
          }
          await tx.delete(schema.keyResults).where(eq(schema.keyResults.objectiveId, id));
          await insertKeyResults(tx, id, objective.keyResults);
        });
      },

      async delete(id) {
        await db.transaction(async (tx) => {
          // The foreign key cascades too; deleting the rows first does not depend on it being enforced.
          await tx.delete(schema.keyResults).where(eq(schema.keyResults.objectiveId, id));
          requireRow(await tx.delete(schema.objectives).where(eq(schema.objectives.id, id)));
        });
      },
    },

    // -----------------------------------------------------------------------
    // Scorecards, each with its raters and their scores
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

      async update(id: string, scorecard: ScorecardRecord, base?: string) {
        await db.transaction(async (tx) => {
          const { id: _id, ...values } = encodeRecord(scorecardCodec, scorecard);
          const version = base === undefined ? undefined : eq(schema.scorecards.updatedAt, Date.parse(base));
          const { rowsAffected } = await tx.update(schema.scorecards).set(values).where(and(eq(schema.scorecards.id, id), version));
          if (rowsAffected === 0) {
            const current = await createDrizzleDAL(tx).scorecards.get(id);
            if (!current) throw new RefusedWrite(404, 'Not found');
            throw new RefusedWrite(409, CHANGED, current);
          }
          await tx.delete(schema.scorecardScores).where(eq(schema.scorecardScores.scorecardId, id));
          await tx.delete(schema.scorecardRaters).where(eq(schema.scorecardRaters.scorecardId, id));
          await insertRaters(tx, id, scorecard.raters);
        });
      },

      async saveOwn(id, sent, scorer) {
        await db.transaction(async (tx) => {
          const { scorecards } = createDrizzleDAL(tx);
          const stored = await scorecards.get(id);
          if (!stored) throw new RefusedWrite(404, 'Not found');
          await scorecards.update(id, mergeOwnRater(stored, sent, scorer));
        });
      },

      async delete(id) {
        await db.transaction(async (tx) => {
          // The foreign keys cascade too; deleting the rows first does not depend on them being enforced.
          await tx.delete(schema.scorecardScores).where(eq(schema.scorecardScores.scorecardId, id));
          await tx.delete(schema.scorecardRaters).where(eq(schema.scorecardRaters.scorecardId, id));
          requireRow(await tx.delete(schema.scorecards).where(eq(schema.scorecards.id, id)));
        });
      },
    },

    // -----------------------------------------------------------------------
    // Gate Reviews and Post-Launch Reviews
    // -----------------------------------------------------------------------
    gateReviews: {
      ...flatRecords(schema.gateReviews, gateReviewCodec),
      listByProject: async (projectId) => listByProject(schema.gateReviews, gateReviewCodec, projectId),
      async record(review: GateReviewRecord, project: PrismProject, base?: string) {
        await db.transaction(async (tx) => {
          const dal = createDrizzleDAL(tx);
          await dal.projects.update(project.id, project, base);
          await dal.gateReviews.create(review);
        });
      },
    },

    postLaunchReviews: {
      ...flatRecords(schema.postLaunchReviews, postLaunchReviewCodec),
      listByProject: async (projectId) => listByProject(schema.postLaunchReviews, postLaunchReviewCodec, projectId),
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
        return jsonRead(rows[0]?.value);
      },

      async set(key, value) {
        const existing = await db
          .select()
          .from(schema.settings)
          .where(eq(schema.settings.key, key));

        const serialized = JSON.stringify(value);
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

    /** One transaction: delete every shared row, and what agents changed in them, then insert the snapshot. Users, invites and settings stay. */
    async replaceAll(snapshot, _previous, readAt) {
      await db.transaction(async (tx) => {
        const dal = createDrizzleDAL(tx);
        if (readAt !== undefined && JSON.stringify(await dal.versions()) !== readAt) throw new RefusedWrite(409, 'The data changed since it was read');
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
        // Its records are gone, so there is nothing to undo, and the same idea sent again is a new one.
        await tx.delete(schema.agentChanges);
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
