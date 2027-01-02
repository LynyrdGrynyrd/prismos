/**
 * Pippin Drizzle ORM schema — SQLite (libsql/Turso).
 *
 * Better Auth tables match Better Auth 1.7 with the passkey and two-factor plugins; it checks them
 * on the first auth request and refuses to run on a mismatch.
 * Pippin entity tables mirror the Zod schemas in each module's model/ folder with JSON columns for
 * nested objects/arrays.
 */

import { sqliteTable, text, integer, real, primaryKey, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

// ---------------------------------------------------------------------------
// Better Auth tables
// ---------------------------------------------------------------------------

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').unique().notNull(),
  emailVerified: integer('emailVerified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  role: text('role').default('viewer'),
  twoFactorEnabled: integer('twoFactorEnabled', { mode: 'boolean' }).default(false),
  createdAt: integer('createdAt', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updatedAt', { mode: 'timestamp_ms' }).notNull(),
});

export const session = sqliteTable('session', {
  id: text('id').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  token: text('token').unique().notNull(),
  expiresAt: integer('expiresAt', { mode: 'timestamp_ms' }).notNull(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  createdAt: integer('createdAt', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updatedAt', { mode: 'timestamp_ms' }).notNull(),
});

export const account = sqliteTable('account', {
  id: text('id').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: integer('accessTokenExpiresAt', { mode: 'timestamp_ms' }),
  refreshTokenExpiresAt: integer('refreshTokenExpiresAt', { mode: 'timestamp_ms' }),
  scope: text('scope'),
  password: text('password'),
  createdAt: integer('createdAt', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updatedAt', { mode: 'timestamp_ms' }).notNull(),
});

export const verification = sqliteTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: integer('expiresAt', { mode: 'timestamp_ms' }).notNull(),
  createdAt: integer('createdAt', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updatedAt', { mode: 'timestamp_ms' }).notNull(),
});

export const passkey = sqliteTable('passkey', {
  id: text('id').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  name: text('name'),
  publicKey: text('publicKey').notNull(),
  credentialID: text('credentialID').unique().notNull(),
  counter: integer('counter').notNull().default(0),
  deviceType: text('deviceType').notNull(),
  backedUp: integer('backedUp', { mode: 'boolean' }).notNull(),
  transports: text('transports'),
  aaguid: text('aaguid'),
  createdAt: integer('createdAt', { mode: 'timestamp_ms' }),
});

/** Better Auth's rate-limit counters (rateLimit storage 'database'), shared by every instance. */
export const rateLimit = sqliteTable('rateLimit', {
  id: text('id').primaryKey(),
  key: text('key').unique().notNull(),
  count: integer('count').notNull(),
  /** Epoch ms of the window's last request. */
  lastRequest: integer('lastRequest').notNull(),
});

export const twoFactor = sqliteTable('twoFactor', {
  id: text('id').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  secret: text('secret').notNull(),
  backupCodes: text('backupCodes').notNull(),
  verified: integer('verified', { mode: 'boolean' }).default(true),
  failedVerificationCount: integer('failedVerificationCount').default(0),
  lockedUntil: integer('lockedUntil', { mode: 'timestamp_ms' }),
});

// ---------------------------------------------------------------------------
// The sole SQLite writer sets the actor inside its transaction and clears it before commit.
export const auditContext = sqliteTable('auditContext', {
  id: integer('id').primaryKey(),
  actor: text('actor').notNull(),
});

export const auditEvents = sqliteTable('auditEvents', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  at: integer('at').notNull(),
  actor: text('actor').notNull(),
  entity: text('entity').notNull(),
  recordId: text('recordId').notNull(),
  action: text('action').notNull(),
  fields: text('fields').notNull(),
}, (event) => [index('audit_record_history').on(event.recordId, event.id)]);

// Pippin entity tables
// ---------------------------------------------------------------------------

export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  portfolioId: text('portfolioId'),
  name: text('name').notNull(),
  description: text('description'),
  status: text('status').notNull().default('active'),
  stage: text('stage').notNull().default('discovery'),
  processVariant: text('processVariant'),
  trackType: text('trackType'),
  trl: integer('trl'),
  innovationType: text('innovationType'),
  gateNumber: integer('gateNumber'),
  /** JSON: ProjectFinancials */
  financials: text('financials'),
  /** JSON: PrismEvaluationModel[] */
  prismEvaluations: text('prismEvaluations'),
  /** JSON: ProjectCanvas */
  canvas: text('canvas'),
  /** JSON: TeamMember[] */
  team: text('team'),
  /** JSON: string[] */
  tags: text('tags'),
  /** YYYY-MM-DD, a gate review requested between gates */
  gateReviewRequestedAt: text('gateReviewRequestedAt'),
  /** LcaStatus, the life-cycle assessment's status */
  lcaStatus: text('lcaStatus'),
  /** JSON: string[], the objectives the project serves */
  okrIds: text('okrIds'),
  /** JSON: string[], the key results the project serves */
  keyResultIds: text('keyResultIds'),
  /** ISO 8601, when the project was killed */
  killedAt: text('killedAt'),
  /** KillReason, why it was killed */
  killReason: text('killReason'),
  /** ISO 8601, when the project was completed */
  completedAt: text('completedAt'),
  sponsor: text('sponsor'),
  lead: text('lead'),
  /** JSON: PrismStakeholder[] */
  stakeholders: text('stakeholders'),
  vocEvidenceNotes: text('vocEvidenceNotes'),
  /** TechnologyNewness */
  technologyNewness: text('technologyNewness'),
  /** MarketNewness */
  marketNewness: text('marketNewness'),
  /** YYYY-MM-DD, the day work began */
  startDate: text('startDate'),
  /** ISO 8601, the last stage change */
  stageChangedAt: text('stageChangedAt'),
  /** YYYY-MM-DD */
  nextGateDate: text('nextGateDate'),
  /** YYYY-MM-DD */
  targetLaunchDate: text('targetLaunchDate'),
  /** YYYY-MM-DD */
  actualLaunchDate: text('actualLaunchDate'),
  /** JSON: gate number to YYYY-MM-DD */
  projectedGateDates: text('projectedGateDates'),
  hitRateMet: integer('hitRateMet', { mode: 'boolean' }),
  postLaunchReviewComplete: integer('postLaunchReviewComplete', { mode: 'boolean' }),
  /** JSON: ProjectCharter */
  charter: text('charter'),
  /** JSON: CustomerQualification[] */
  customerQualifications: text('customerQualifications'),
  /** JSON: ProjectRisk[] */
  risks: text('risks'),
  /** JSON: ProjectAssumption[] */
  assumptions: text('assumptions'),
  gateDiscussion: text('gateDiscussion'),
  /** JSON: ProjectDeliverable[] */
  deliverables: text('deliverables'),
  /** Manufacturing Readiness Level, 1-10 */
  mrl: integer('mrl'),
  /** ScaleUpStage */
  scaleUpStage: text('scaleUpStage'),
  /** JSON: EndMarket[] */
  endMarkets: text('endMarkets'),
  /** JSON: SustainabilityAttribute[] */
  sustainability: text('sustainability'),
  createdAt: integer('createdAt'),
  updatedAt: integer('updatedAt'),
});

export const ideas = sqliteTable('ideas', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  status: text('status').default('submitted'),
  submittedBy: text('submittedBy'),
  /** The name of the token an AI agent sent it with */
  agent: text('agent'),
  submittedAt: integer('submittedAt'),
  promotedToProjectId: text('promotedToProjectId'),
  /** JSON: string[] */
  tags: text('tags'),
  /** Quick triage score, 0-10 */
  score: real('score'),
  declineReason: text('declineReason'),
  prismEvaluationId: text('prismEvaluationId'),
  reviewNotes: text('reviewNotes'),
  /** JSON: IdeaPromotion */
  promotion: text('promotion'),
  /** ISO 8601 */
  reviewedAt: text('reviewedAt'),
  reviewedBy: text('reviewedBy'),
  createdAt: integer('createdAt'),
  updatedAt: integer('updatedAt'),
});

export const portfolios = sqliteTable('portfolios', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  snapshots: text('snapshots'),
  /** JSON: PortfolioSettings */
  settings: text('settings'),
  createdAt: integer('createdAt'),
  updatedAt: integer('updatedAt'),
});

/** Immutable captures, in insertion order. The index view reads only the summary column. */
export const portfolioSnapshots = sqliteTable('portfolioSnapshots', {
  id: text('id').primaryKey(),
  portfolioId: text('portfolioId').notNull().references(() => portfolios.id, { onDelete: 'cascade' }),
  summary: text('summary').notNull(),
  capture: text('capture').notNull(),
});

export const gateReviews = sqliteTable('gateReviews', {
  id: text('id').primaryKey(),
  projectId: text('projectId')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  gateNumber: integer('gateNumber').notNull(),
  decision: text('decision'),
  rationale: text('rationale'),
  reviewDate: text('reviewDate'),
  /** JSON: GateReviewAttendee[] */
  attendees: text('attendees'),
  /** JSON: GateDeliverable[] */
  deliverables: text('deliverables'),
  /** JSON: GateCondition[], a Conditional Go's conditions */
  conditions: text('conditions'),
  /** JSON: SupplyCheckEntry[], the supply and vulnerability answers */
  supplyCheck: text('supplyCheck'),
  /** JSON: EcoCheckEntry[], the eco-design answers */
  ecoCheck: text('ecoCheck'),
  minutesSummary: text('minutesSummary'),
  /** JSON: MustMeetCriterion[] */
  mustMeet: text('mustMeet'),
  /** JSON: ShouldMeetCriterion[] */
  shouldMeet: text('shouldMeet'),
  resourcesCommitted: integer('resourcesCommitted', { mode: 'boolean' }),
  committedFtes: real('committedFtes'),
  committedBudget: real('committedBudget'),
  decidedBy: text('decidedBy'),
  /** The name of the account that recorded the decision */
  recordedBy: text('recordedBy'),
  prismEvaluationId: text('prismEvaluationId'),
  /** JSON: GateProjectState, the project just before the decision */
  beforeState: text('beforeState'),
  /** JSON: GateProjectState, the project just after it */
  afterState: text('afterState'),
  nextGateDate: text('nextGateDate'),
  /** JSON: GateSnapshot */
  snapshot: text('snapshot'),
  createdAt: integer('createdAt'),
  updatedAt: integer('updatedAt'),
});

export const scenarios = sqliteTable('scenarios', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** JSON: OptimizerSettings */
  optimizer: text('optimizer'),
  createdAt: integer('createdAt'),
  updatedAt: integer('updatedAt'),
});

export const scenarioProjects = sqliteTable(
  'scenarioProjects',
  {
    scenarioId: text('scenarioId')
      .notNull()
      .references(() => scenarios.id, { onDelete: 'cascade' }),
    projectId: text('projectId')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.scenarioId, t.projectId] }),
  }),
);

/** Portfolio objectives; their key results are rows of keyResults. */
export const objectives = sqliteTable('objectives', {
  id: text('id').primaryKey(),
  portfolioId: text('portfolioId').notNull(),
  title: text('title').notNull(),
  owner: text('owner').notNull().default(''),
  period: text('period').notNull().default(''),
  sortOrder: integer('sortOrder').notNull().default(0),
  createdAt: integer('createdAt'),
  updatedAt: integer('updatedAt'),
});

/** An objective's key results, in order, keyed within their objective; deleting the objective deletes them. */
export const keyResults = sqliteTable(
  'keyResults',
  {
    id: text('id').notNull(),
    objectiveId: text('objectiveId')
      .notNull()
      .references(() => objectives.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    unit: text('unit').notNull().default(''),
    baseline: real('baseline'),
    target: real('target'),
    current: real('current'),
    /** YYYY-MM-DD */
    dueDate: text('dueDate'),
    sortOrder: integer('sortOrder').notNull().default(0),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.objectiveId, t.id] }),
  }),
);

/** A project's scorecard at one gate: one per project, kind and gate. */
export const scorecards = sqliteTable(
  'scorecards',
  {
    id: text('id').primaryKey(),
    projectId: text('projectId')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    /** 'vbs-2023' | 'spark-2025' */
    kind: text('kind').notNull(),
    gateNumber: integer('gateNumber').notNull(),
    createdAt: integer('createdAt'),
    updatedAt: integer('updatedAt'),
  },
  (t) => ({
    onePerGate: uniqueIndex('scorecards_project_kind_gate').on(t.projectId, t.kind, t.gateNumber),
  }),
);

/** A scorecard's raters, in order, keyed within their scorecard; deleting the scorecard deletes them. */
export const scorecardRaters = sqliteTable(
  'scorecardRaters',
  {
    id: text('id').notNull(),
    scorecardId: text('scorecardId')
      .notNull()
      .references(() => scorecards.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** 'gatekeeper' | 'team' */
    role: text('role').notNull(),
    /** The account the row belongs to; no foreign key, so scores outlive a removed member */
    userId: text('userId'),
    scoredAt: text('scoredAt').notNull(),
    sortOrder: integer('sortOrder').notNull().default(0),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.scorecardId, t.id] }),
  }),
);

/** One rater's score on one item, 0-10, keyed by its scorecard, rater and item. */
export const scorecardScores = sqliteTable(
  'scorecardScores',
  {
    scorecardId: text('scorecardId')
      .notNull()
      .references(() => scorecards.id, { onDelete: 'cascade' }),
    raterId: text('raterId').notNull(),
    itemId: text('itemId').notNull(),
    score: integer('score').notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.scorecardId, t.raterId, t.itemId] }),
  }),
);

export const postLaunchReviews = sqliteTable('postLaunchReviews', {
  id: text('id').primaryKey(),
  projectId: text('projectId')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  /** 'initial' | 'final'. */
  reviewType: text('reviewType'),
  actualRevenue12m: real('actualRevenue12m'),
  projectedRevenue12m: real('projectedRevenue12m'),
  actualCost: real('actualCost'),
  projectedCost: real('projectedCost'),
  actualTimeline: text('actualTimeline'),
  projectedTimeline: text('projectedTimeline'),
  metFinancialObjectives: integer('metFinancialObjectives', { mode: 'boolean' }),
  reviewerName: text('reviewerName'),
  lessonsLearned: text('lessonsLearned'),
  /** JSON: string[] */
  lessonTags: text('lessonTags'),
  /** JSON: EcoCheckEntry[], the eco-design answers */
  ecoCheck: text('ecoCheck'),
  reviewDate: text('reviewDate'),
  createdAt: integer('createdAt'),
  updatedAt: integer('updatedAt'),
  retrospectiveNotes: text('retrospectiveNotes'),
  teamDeliveredAsPromised: integer('teamDeliveredAsPromised', { mode: 'boolean' }),
  /** The ECV the approving gate saw */
  gateApprovedEcv: real('gateApprovedEcv'),
  /** The gate number (1-5) that approved that ECV */
  gateApprovedAt: integer('gateApprovedAt'),
});

export const settings = sqliteTable('settings', {
  id: text('id').primaryKey(),
  key: text('key').unique().notNull(),
  /** JSON: arbitrary value */
  value: text('value'),
});

/** A member's tokens for the API. Revoking one deletes its row, and so does removing the member. */
export const apiTokens = sqliteTable('apiTokens', {
  id: text('id').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  /** SHA-256 (hex) of the token; the token itself is shown once and never stored. */
  tokenHash: text('tokenHash').unique().notNull(),
  createdAt: integer('createdAt').notNull(),
  expiresAt: integer('expiresAt').notNull(),
  lastUsedAt: integer('lastUsedAt'),
  /** Whether it may also add things, as far as its member's role may. Chosen as the token is made, never later. */
  mayWrite: integer('mayWrite', { mode: 'boolean' }).notNull().default(false),
  /** The rate limit's current minute: when it began, and the calls since. */
  windowStart: integer('windowStart').notNull().default(0),
  windowCount: integer('windowCount').notNull().default(0),
});

/**
 * What agents changed: the list people see, what Undo takes back, and what a repeated call is answered
 * from. A row outlives its token, its member and its record, so it names all three itself.
 */
export const agentChanges = sqliteTable('agentChanges', {
  id: text('id').primaryKey(),
  /** SHA-256 (hex) of the token's id, the tool and its input: the same call again adds nothing. */
  requestKey: text('requestKey').unique().notNull(),
  /** Epoch ms */
  at: integer('at').notNull(),
  userId: text('userId').references(() => user.id, { onDelete: 'set null' }),
  memberName: text('memberName').notNull(),
  tokenName: text('tokenName').notNull(),
  tool: text('tool').notNull(),
  /** The project or the idea */
  recordId: text('recordId').notNull(),
  recordName: text('recordName').notNull(),
  /** JSON: FieldChange[] */
  changes: text('changes').notNull(),
  /** Epoch ms */
  undoneAt: integer('undoneAt'),
  undoneBy: text('undoneBy'),
});

export const inviteTokens = sqliteTable('inviteTokens', {
  id: text('id').primaryKey(),
  /** SHA-256 (hex) of the invite token; the token itself is shown once and never stored. */
  token: text('token').unique().notNull(),
  role: text('role').notNull().default('evaluator'),
  createdBy: text('createdBy').references(() => user.id),
  usedBy: text('usedBy').references(() => user.id),
  expiresAt: integer('expiresAt'),
  /** Epoch ms, when the invite was redeemed; claimed before usedBy exists */
  usedAt: integer('usedAt'),
  /** Epoch ms, when a director revoked it */
  revokedAt: integer('revokedAt'),
  createdAt: integer('createdAt'),
});
