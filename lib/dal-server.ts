/**
 * Drizzle/libsql DAL implementation — server-side only.
 *
 * Never import this file in 'use client' components. DB-mode client code
 * should call Next.js API routes (app/api/dal/) which wrap this module.
 *
 * JSON columns: every TEXT column storing structured data requires
 * JSON.stringify on write and JSON.parse on read (libsql stores TEXT, not
 * native JSON). Zod safeParse is applied after JSON.parse for validation.
 */

import { eq } from 'drizzle-orm';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from '@/db/schema';
import type { PrismProject } from '@/types/prism-project';
import { PrismProjectSchema } from '@/types/prism-project';
import type { IdeaModel } from '@/types/idea-model';
import { IdeaModelSchema } from '@/types/idea-model';
import type { Portfolio, PortfolioSettings } from '@/types/prism-portfolio';
import { PortfolioSchema, PortfolioSettingsSchema } from '@/types/prism-portfolio';
import type { Scenario } from '@/types/scenario';
import { ScenarioSchema } from '@/types/scenario';
import type { GateReviewRecord } from '@/types/gate-review';
import { GateReviewRecordSchema } from '@/types/gate-review';
import type { PostLaunchReview } from '@/types/post-launch-review';
import { PostLaunchReviewSchema } from '@/types/post-launch-review';

// ---------------------------------------------------------------------------
// DAL interface (inline — dal.ts does not yet exist)
// ---------------------------------------------------------------------------

export interface DataAccessLayer {
  projects: {
    list(): Promise<PrismProject[]>;
    get(id: string): Promise<PrismProject | null>;
    create(project: PrismProject): Promise<PrismProject>;
    update(id: string, project: Partial<PrismProject>): Promise<PrismProject | null>;
    delete(id: string): Promise<void>;
  };
  ideas: {
    list(): Promise<IdeaModel[]>;
    get(id: string): Promise<IdeaModel | null>;
    create(idea: IdeaModel): Promise<IdeaModel>;
    update(id: string, idea: Partial<IdeaModel>): Promise<IdeaModel | null>;
    delete(id: string): Promise<void>;
  };
  portfolio: {
    get(): Promise<Portfolio | null>;
    upsert(portfolio: Portfolio): Promise<Portfolio>;
  };
  scenarios: {
    list(): Promise<Scenario[]>;
    get(id: string): Promise<Scenario | null>;
    create(scenario: Scenario): Promise<Scenario>;
    update(id: string, scenario: Partial<Scenario>): Promise<Scenario | null>;
    delete(id: string): Promise<void>;
  };
  gateReviews: {
    listByProject(projectId: string): Promise<GateReviewRecord[]>;
    get(id: string): Promise<GateReviewRecord | null>;
    create(review: GateReviewRecord): Promise<GateReviewRecord>;
    update(id: string, review: Partial<GateReviewRecord>): Promise<GateReviewRecord | null>;
    delete(id: string): Promise<void>;
  };
  postLaunchReviews: {
    listByProject(projectId: string): Promise<PostLaunchReview[]>;
    get(id: string): Promise<PostLaunchReview | null>;
    create(review: PostLaunchReview): Promise<PostLaunchReview>;
    update(id: string, review: Partial<PostLaunchReview>): Promise<PostLaunchReview | null>;
    delete(id: string): Promise<void>;
  };
  settings: {
    get(key: string): Promise<unknown>;
    set(key: string, value: unknown): Promise<void>;
  };
}

// ---------------------------------------------------------------------------
// Helpers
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

function nowMs(): number {
  return Date.now();
}

// ---------------------------------------------------------------------------
// Row → domain mappers
// ---------------------------------------------------------------------------

type ProjectRow = typeof schema.projects.$inferSelect;

function rowToProject(row: ProjectRow): PrismProject | null {
  const raw = {
    ...row,
    // Scalar fields that differ in schema vs type
    portfolioId: row.portfolioId ?? '',
    description: row.description ?? '',
    stage: row.stage,
    gateNumber: row.gateNumber ?? 1,
    innovationType: row.innovationType ?? 'incremental',
    status: row.status,
    trl: row.trl ?? 1,
    processVariant: row.processVariant ?? 'full',
    trackType: row.trackType ?? 'commercial',
    sponsor: '',
    lead: '',
    teamMembers: jsonRead(row.team) ?? [],
    stakeholders: [],
    prismEvaluations: jsonRead(row.prismEvaluations) ?? [],
    financials: jsonRead(row.financials) ?? {},
    gateDecisions: jsonRead(row.gateDecisions) ?? [],
    canvas: jsonRead(row.canvas) ?? undefined,
    tags: jsonRead<string[]>(row.tags) ?? [],
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
  };

  const result = PrismProjectSchema.safeParse(raw);
  if (!result.success) return null;
  return result.data;
}

type IdeaRow = typeof schema.ideas.$inferSelect;

function rowToIdea(row: IdeaRow): IdeaModel | null {
  const raw = {
    ...row,
    description: row.description ?? '',
    submittedBy: row.submittedBy ?? '',
    submittedAt: row.submittedAt ? new Date(row.submittedAt).toISOString() : new Date().toISOString(),
    status: row.status ?? 'submitted',
    tags: jsonRead<string[]>(row.tags) ?? undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const result = IdeaModelSchema.safeParse(raw);
  if (!result.success) return null;
  return result.data;
}

type PortfolioRow = typeof schema.portfolios.$inferSelect;

function rowToPortfolio(row: PortfolioRow): Portfolio | null {
  const raw = {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    settings: jsonRead<PortfolioSettings>(row.settings) ?? {},
    strategicBuckets: (jsonRead<PortfolioSettings>(row.settings) as PortfolioSettings | null)?.strategicBuckets ?? [],
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
  };
  const result = PortfolioSchema.safeParse(raw);
  if (!result.success) return null;
  return result.data;
}

type GateReviewRow = typeof schema.gateReviews.$inferSelect;

function rowToGateReview(row: GateReviewRow): GateReviewRecord | null {
  const raw = {
    id: row.id,
    projectId: row.projectId,
    gateNumber: row.gateNumber,
    reviewDate: row.reviewDate ?? new Date().toISOString(),
    decision: row.decision ?? 'hold',
    rationale: row.rationale ?? '',
    attendees: jsonRead(row.attendees) ?? [],
    deliverables: jsonRead(row.deliverables) ?? [],
    conditions: jsonRead<string[]>(row.conditions) ?? undefined,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
  };
  const result = GateReviewRecordSchema.safeParse(raw);
  if (!result.success) return null;
  return result.data;
}

type PostLaunchRow = typeof schema.postLaunchReviews.$inferSelect;

function rowToPostLaunchReview(row: PostLaunchRow): PostLaunchReview | null {
  const raw = {
    id: row.id,
    projectId: row.projectId,
    actualRevenue12m: row.actualRevenue12m ?? undefined,
    projectedRevenue12m: row.projectedRevenue12m ?? undefined,
    actualTotalCost: row.actualCost ?? undefined,
    projectedTotalCost: row.projectedCost ?? undefined,
    actualLaunchDate: row.actualTimeline ?? undefined,
    targetLaunchDate: row.projectedTimeline ?? undefined,
    metFinancialObjectives: row.metFinancialObjectives ?? false,
    lessonsLearned: row.lessonsLearned ?? undefined,
    lessonTags: jsonRead<string[]>(row.lessonTags) ?? undefined,
    reviewedBy: row.reviewerName ?? '',
    reviewedAt: row.reviewDate ?? new Date().toISOString(),
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
  };
  const result = PostLaunchReviewSchema.safeParse(raw);
  if (!result.success) return null;
  return result.data;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createDrizzleDAL(db: LibSQLDatabase<typeof schema>): DataAccessLayer {
  return {
    // -----------------------------------------------------------------------
    // Projects
    // -----------------------------------------------------------------------
    projects: {
      async list() {
        const rows = await db.select().from(schema.projects);
        return rows.map(rowToProject).filter((p): p is PrismProject => p !== null);
      },

      async get(id) {
        const rows = await db
          .select()
          .from(schema.projects)
          .where(eq(schema.projects.id, id));
        if (!rows[0]) return null;
        return rowToProject(rows[0]);
      },

      async create(project) {
        const now = nowMs();
        await db.insert(schema.projects).values({
          id: project.id,
          portfolioId: project.portfolioId,
          name: project.name,
          description: project.description,
          status: project.status,
          stage: project.stage,
          processVariant: project.processVariant,
          trackType: project.trackType,
          trl: project.trl,
          innovationType: project.innovationType,
          gateNumber: project.gateNumber,
          financials: jsonWrite(project.financials),
          prismEvaluations: jsonWrite(project.prismEvaluations),
          gateDecisions: jsonWrite(project.gateDecisions),
          canvas: project.canvas ? jsonWrite(project.canvas) : null,
          team: jsonWrite(project.teamMembers),
          tags: jsonWrite(project.tags),
          createdAt: now,
          updatedAt: now,
        });
        return project;
      },

      async update(id, project) {
        const existing = await db
          .select()
          .from(schema.projects)
          .where(eq(schema.projects.id, id));
        if (!existing[0]) return null;

        const now = nowMs();
        const updates: Partial<typeof schema.projects.$inferInsert> = { updatedAt: now };
        if (project.name !== undefined) updates.name = project.name;
        if (project.description !== undefined) updates.description = project.description;
        if (project.status !== undefined) updates.status = project.status;
        if (project.stage !== undefined) updates.stage = project.stage;
        if (project.processVariant !== undefined) updates.processVariant = project.processVariant;
        if (project.trackType !== undefined) updates.trackType = project.trackType;
        if (project.trl !== undefined) updates.trl = project.trl;
        if (project.innovationType !== undefined) updates.innovationType = project.innovationType;
        if (project.gateNumber !== undefined) updates.gateNumber = project.gateNumber;
        if (project.financials !== undefined) updates.financials = jsonWrite(project.financials);
        if (project.prismEvaluations !== undefined) updates.prismEvaluations = jsonWrite(project.prismEvaluations);
        if (project.gateDecisions !== undefined) updates.gateDecisions = jsonWrite(project.gateDecisions);
        if (project.canvas !== undefined) updates.canvas = jsonWrite(project.canvas);
        if (project.teamMembers !== undefined) updates.team = jsonWrite(project.teamMembers);
        if (project.tags !== undefined) updates.tags = jsonWrite(project.tags);

        await db.update(schema.projects).set(updates).where(eq(schema.projects.id, id));
        const updated = await db
          .select()
          .from(schema.projects)
          .where(eq(schema.projects.id, id));
        return updated[0] ? rowToProject(updated[0]) : null;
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
        return rows.map(rowToIdea).filter((i): i is IdeaModel => i !== null);
      },

      async get(id) {
        const rows = await db
          .select()
          .from(schema.ideas)
          .where(eq(schema.ideas.id, id));
        if (!rows[0]) return null;
        return rowToIdea(rows[0]);
      },

      async create(idea) {
        await db.insert(schema.ideas).values({
          id: idea.id,
          title: idea.title,
          description: idea.description,
          status: idea.status,
          submittedBy: idea.submittedBy,
          submittedAt: idea.submittedAt ? new Date(idea.submittedAt).getTime() : nowMs(),
          promotedToProjectId: idea.promotedToProjectId ?? null,
          tags: idea.tags ? jsonWrite(idea.tags) : null,
        });
        return idea;
      },

      async update(id, idea) {
        const existing = await db
          .select()
          .from(schema.ideas)
          .where(eq(schema.ideas.id, id));
        if (!existing[0]) return null;

        const updates: Partial<typeof schema.ideas.$inferInsert> = {};
        if (idea.title !== undefined) updates.title = idea.title;
        if (idea.description !== undefined) updates.description = idea.description;
        if (idea.status !== undefined) updates.status = idea.status;
        if (idea.submittedBy !== undefined) updates.submittedBy = idea.submittedBy;
        if (idea.promotedToProjectId !== undefined) updates.promotedToProjectId = idea.promotedToProjectId;
        if (idea.tags !== undefined) updates.tags = jsonWrite(idea.tags);

        await db.update(schema.ideas).set(updates).where(eq(schema.ideas.id, id));
        const updated = await db
          .select()
          .from(schema.ideas)
          .where(eq(schema.ideas.id, id));
        return updated[0] ? rowToIdea(updated[0]) : null;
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
        if (!rows[0]) return null;
        return rowToPortfolio(rows[0]);
      },

      async upsert(portfolio) {
        const now = nowMs();
        const existing = await db
          .select()
          .from(schema.portfolios)
          .where(eq(schema.portfolios.id, portfolio.id));

        const values = {
          id: portfolio.id,
          name: portfolio.name,
          description: portfolio.description,
          settings: jsonWrite(portfolio.settings),
          createdAt: now,
          updatedAt: now,
        };

        if (existing[0]) {
          await db
            .update(schema.portfolios)
            .set({ ...values, createdAt: existing[0].createdAt })
            .where(eq(schema.portfolios.id, portfolio.id));
        } else {
          await db.insert(schema.portfolios).values(values);
        }
        return portfolio;
      },
    },

    // -----------------------------------------------------------------------
    // Scenarios (with scenarioProjects junction)
    // -----------------------------------------------------------------------
    scenarios: {
      async list() {
        const rows = await db.select().from(schema.scenarios);
        const junctionRows = await db.select().from(schema.scenarioProjects);

        return rows.map((row): Scenario => {
          const includedProjectIds = junctionRows
            .filter((j) => j.scenarioId === row.id)
            .map((j) => j.projectId);
          const raw = {
            id: row.id,
            name: row.name,
            resourceConstraint: row.resourceConstraint ?? undefined,
            resourceUnit: (row.resourceUnit as Scenario['resourceUnit']) ?? undefined,
            includedProjectIds,
            createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
            updatedAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
          };
          const result = ScenarioSchema.safeParse(raw);
          return result.success ? result.data : raw as Scenario;
        });
      },

      async get(id) {
        const rows = await db
          .select()
          .from(schema.scenarios)
          .where(eq(schema.scenarios.id, id));
        if (!rows[0]) return null;

        const junctionRows = await db
          .select()
          .from(schema.scenarioProjects)
          .where(eq(schema.scenarioProjects.scenarioId, id));

        const includedProjectIds = junctionRows.map((j) => j.projectId);
        const raw = {
          id: rows[0].id,
          name: rows[0].name,
          resourceConstraint: rows[0].resourceConstraint ?? undefined,
          resourceUnit: (rows[0].resourceUnit as Scenario['resourceUnit']) ?? undefined,
          includedProjectIds,
          createdAt: rows[0].createdAt ? new Date(rows[0].createdAt).toISOString() : new Date().toISOString(),
          updatedAt: rows[0].createdAt ? new Date(rows[0].createdAt).toISOString() : new Date().toISOString(),
        };
        const result = ScenarioSchema.safeParse(raw);
        return result.success ? result.data : raw as Scenario;
      },

      async create(scenario) {
        const now = nowMs();
        await db.insert(schema.scenarios).values({
          id: scenario.id,
          name: scenario.name,
          resourceUnit: scenario.resourceUnit ?? null,
          resourceConstraint: scenario.resourceConstraint ?? null,
          createdAt: now,
        });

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
        const existing = await db
          .select()
          .from(schema.scenarios)
          .where(eq(schema.scenarios.id, id));
        if (!existing[0]) return null;

        const updates: Partial<typeof schema.scenarios.$inferInsert> = {};
        if (scenario.name !== undefined) updates.name = scenario.name;
        if (scenario.resourceUnit !== undefined) updates.resourceUnit = scenario.resourceUnit ?? null;
        if (scenario.resourceConstraint !== undefined) updates.resourceConstraint = scenario.resourceConstraint ?? null;

        if (Object.keys(updates).length > 0) {
          await db.update(schema.scenarios).set(updates).where(eq(schema.scenarios.id, id));
        }

        if (scenario.includedProjectIds !== undefined) {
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
        }

        return this.get(id);
      },

      async delete(id) {
        // scenarioProjects FK cascade handles junction cleanup
        await db.delete(schema.scenarios).where(eq(schema.scenarios.id, id));
      },
    },

    // -----------------------------------------------------------------------
    // Gate Reviews
    // -----------------------------------------------------------------------
    gateReviews: {
      async listByProject(projectId) {
        const rows = await db
          .select()
          .from(schema.gateReviews)
          .where(eq(schema.gateReviews.projectId, projectId));
        return rows.map(rowToGateReview).filter((r): r is GateReviewRecord => r !== null);
      },

      async get(id) {
        const rows = await db
          .select()
          .from(schema.gateReviews)
          .where(eq(schema.gateReviews.id, id));
        if (!rows[0]) return null;
        return rowToGateReview(rows[0]);
      },

      async create(review) {
        const now = nowMs();
        await db.insert(schema.gateReviews).values({
          id: review.id,
          projectId: review.projectId,
          gateNumber: review.gateNumber,
          decision: review.decision,
          rationale: review.rationale,
          reviewDate: review.reviewDate,
          attendees: jsonWrite(review.attendees),
          deliverables: jsonWrite(review.deliverables),
          conditions: null,
          createdAt: now,
        });
        return review;
      },

      async update(id, review) {
        const existing = await db
          .select()
          .from(schema.gateReviews)
          .where(eq(schema.gateReviews.id, id));
        if (!existing[0]) return null;

        const updates: Partial<typeof schema.gateReviews.$inferInsert> = {};
        if (review.gateNumber !== undefined) updates.gateNumber = review.gateNumber;
        if (review.decision !== undefined) updates.decision = review.decision;
        if (review.rationale !== undefined) updates.rationale = review.rationale;
        if (review.reviewDate !== undefined) updates.reviewDate = review.reviewDate;
        if (review.attendees !== undefined) updates.attendees = jsonWrite(review.attendees);
        if (review.deliverables !== undefined) updates.deliverables = jsonWrite(review.deliverables);

        await db.update(schema.gateReviews).set(updates).where(eq(schema.gateReviews.id, id));
        const updated = await db
          .select()
          .from(schema.gateReviews)
          .where(eq(schema.gateReviews.id, id));
        return updated[0] ? rowToGateReview(updated[0]) : null;
      },

      async delete(id) {
        await db.delete(schema.gateReviews).where(eq(schema.gateReviews.id, id));
      },
    },

    // -----------------------------------------------------------------------
    // Post-Launch Reviews
    // -----------------------------------------------------------------------
    postLaunchReviews: {
      async listByProject(projectId) {
        const rows = await db
          .select()
          .from(schema.postLaunchReviews)
          .where(eq(schema.postLaunchReviews.projectId, projectId));
        return rows.map(rowToPostLaunchReview).filter((r): r is PostLaunchReview => r !== null);
      },

      async get(id) {
        const rows = await db
          .select()
          .from(schema.postLaunchReviews)
          .where(eq(schema.postLaunchReviews.id, id));
        if (!rows[0]) return null;
        return rowToPostLaunchReview(rows[0]);
      },

      async create(review) {
        const now = nowMs();
        await db.insert(schema.postLaunchReviews).values({
          id: review.id,
          projectId: review.projectId,
          actualRevenue12m: review.actualRevenue12m ?? null,
          projectedRevenue12m: review.projectedRevenue12m ?? null,
          actualCost: review.actualTotalCost ?? null,
          projectedCost: review.projectedTotalCost ?? null,
          actualTimeline: review.actualLaunchDate ?? null,
          projectedTimeline: review.targetLaunchDate ?? null,
          metFinancialObjectives: review.metFinancialObjectives,
          reviewerName: review.reviewedBy,
          lessonsLearned: review.lessonsLearned ?? null,
          lessonTags: review.lessonTags ? jsonWrite(review.lessonTags) : null,
          reviewDate: review.reviewedAt,
          createdAt: now,
        });
        return review;
      },

      async update(id, review) {
        const existing = await db
          .select()
          .from(schema.postLaunchReviews)
          .where(eq(schema.postLaunchReviews.id, id));
        if (!existing[0]) return null;

        const updates: Partial<typeof schema.postLaunchReviews.$inferInsert> = {};
        if (review.actualRevenue12m !== undefined) updates.actualRevenue12m = review.actualRevenue12m ?? null;
        if (review.projectedRevenue12m !== undefined) updates.projectedRevenue12m = review.projectedRevenue12m ?? null;
        if (review.actualTotalCost !== undefined) updates.actualCost = review.actualTotalCost ?? null;
        if (review.projectedTotalCost !== undefined) updates.projectedCost = review.projectedTotalCost ?? null;
        if (review.actualLaunchDate !== undefined) updates.actualTimeline = review.actualLaunchDate ?? null;
        if (review.targetLaunchDate !== undefined) updates.projectedTimeline = review.targetLaunchDate ?? null;
        if (review.metFinancialObjectives !== undefined) updates.metFinancialObjectives = review.metFinancialObjectives;
        if (review.reviewedBy !== undefined) updates.reviewerName = review.reviewedBy;
        if (review.lessonsLearned !== undefined) updates.lessonsLearned = review.lessonsLearned ?? null;
        if (review.lessonTags !== undefined) updates.lessonTags = review.lessonTags ? jsonWrite(review.lessonTags) : null;
        if (review.reviewedAt !== undefined) updates.reviewDate = review.reviewedAt;

        await db.update(schema.postLaunchReviews).set(updates).where(eq(schema.postLaunchReviews.id, id));
        const updated = await db
          .select()
          .from(schema.postLaunchReviews)
          .where(eq(schema.postLaunchReviews.id, id));
        return updated[0] ? rowToPostLaunchReview(updated[0]) : null;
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
  };
}
