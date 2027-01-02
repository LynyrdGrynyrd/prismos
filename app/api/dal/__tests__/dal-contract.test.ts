import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { eq } from 'drizzle-orm';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as schema from '@/db/schema';

const state = vi.hoisted(() => ({
  db: null as unknown,
}));

vi.mock('@/db/client', () => ({
  getDb: () => state.db,
  getDbClient: () => null,
}));

vi.mock('@/app/api/dal/_helpers', () => ({
  requirePermission: vi.fn(async () => ({
    user: { userId: 'u1', role: 'director' },
    error: null,
  })),
}));

import type { DataAccessLayer } from '@/composition/data/dal';
import { localStorageDAL } from '@/composition/data/dal-client';
import { migrateLocalStorageToDb } from '@/composition/data/migrate-localstorage';
import { COMPLETE_CANVAS } from '@/composition/testing/fixtures/canvas-fixtures';
import { createApiDAL } from '@/composition/data/dal-api';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import * as dbSchema from '@/db/schema';
import { DEMO_IDEAS, DEMO_PORTFOLIO, DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { PrismProjectSchema, type PrismProject } from '@/modules/projects/model/prism-project';
import { IdeaModelSchema, type IdeaModel } from '@/modules/ideas/model/idea-model';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { ScenarioSchema, type Scenario } from '@/modules/scenarios/model/scenario';
import { PostLaunchReviewSchema, type PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import { capturePortfolio } from '@/modules/portfolio/model/portfolio-snapshot';
import type { Objective, ScorecardRecord } from '@/modules/strategy/model';
import { GET as projectsGet, POST as projectsPost } from '@/app/api/dal/projects/route';
import {
  GET as projectGetById,
  PATCH as projectPatchById,
  DELETE as projectDeleteById,
} from '@/app/api/dal/projects/[id]/route';
import { POST as projectsBatchPost } from '@/app/api/dal/projects/batch/route';
import { GET as ideasGet, POST as ideasPost } from '@/app/api/dal/ideas/route';
import {
  PATCH as ideaPatchById,
  DELETE as ideaDeleteById,
} from '@/app/api/dal/ideas/[id]/route';
import { GET as gateReviewsGet, POST as gateReviewsPost } from '@/app/api/dal/gate-reviews/route';
import {
  PATCH as gateReviewPatchById,
  DELETE as gateReviewDeleteById,
} from '@/app/api/dal/gate-reviews/[id]/route';
import { GET as scenariosGet, POST as scenariosPost } from '@/app/api/dal/scenarios/route';
import {
  PATCH as scenarioPatchById,
  DELETE as scenarioDeleteById,
} from '@/app/api/dal/scenarios/[id]/route';
import {
  GET as postLaunchReviewsGet,
  POST as postLaunchReviewsPost,
} from '@/app/api/dal/post-launch-reviews/route';
import {
  PATCH as postLaunchReviewPatchById,
  DELETE as postLaunchReviewDeleteById,
} from '@/app/api/dal/post-launch-reviews/[id]/route';
import { GET as objectivesGet, POST as objectivesPost } from '@/app/api/dal/objectives/route';
import {
  GET as objectiveGetById,
  PATCH as objectivePatchById,
  DELETE as objectiveDeleteById,
} from '@/app/api/dal/objectives/[id]/route';
import { GET as scorecardsGet, POST as scorecardsPost } from '@/app/api/dal/scorecards/route';
import { newId } from '@/shared/lib/new-id';
import {
  GET as scorecardGetById,
  PATCH as scorecardPatchById,
  DELETE as scorecardDeleteById,
} from '@/app/api/dal/scorecards/[id]/route';
import { GET as portfolioGet, PUT as portfolioPut } from '@/app/api/dal/portfolio/route';
import { GET as settingsGet, PUT as settingsPut } from '@/app/api/dal/settings/route';
import { POST as replaceAllPost } from '@/app/api/dal/replace-all/route';

type Db = LibSQLDatabase<typeof schema>;
type AdapterHarness = { dal: DataAccessLayer; cleanup?: () => void | Promise<void> };

function clone<T>(value: T): T {
  return structuredClone(value);
}

function withProjectId(project: PrismProject, id: string, name: string): PrismProject {
  return {
    ...clone(project),
    id,
    name,
    createdAt: '2026-04-10T00:00:00.000Z',
    updatedAt: '2026-04-10T00:00:00.000Z',
  };
}

const projectA = withProjectId(DEMO_PROJECTS[0]!, 'contract-project-a', 'Contract Project A');
const projectB = withProjectId(DEMO_PROJECTS[1]!, 'contract-project-b', 'Contract Project B');

const ideaA: IdeaModel = {
  ...clone(DEMO_IDEAS[0]!),
  id: 'contract-idea-a',
  title: 'Contract Idea A',
  status: 'submitted',
  submittedAt: '2026-04-10T00:00:00.000Z',
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const gateReviewA: GateReviewRecord = {
  id: 'contract-gate-review-a',
  projectId: projectA.id,
  gateNumber: 3,
  reviewDate: '2026-04-10T00:00:00.000Z',
  attendees: [{ id: 'att-1', name: 'Alice', role: 'Director', signedOff: true }],
  deliverables: [{ id: 'del-1', label: 'Business case', required: true, complete: true }],
  decision: 'go',
  rationale: 'Ready to proceed',
  minutesSummary: 'Board agreed',
  mustMeet: [{ criterion: 'Business case complete', met: true, notes: 'signed' }],
  shouldMeet: [{ criterion: 'ECV positive', score: 8 }],
  resourcesCommitted: true,
  committedFtes: 2.5,
  committedBudget: 500_000,
  decidedBy: 'Portfolio Review Board',
  prismEvaluationId: 'eval-a',
  before: { stage: 'business-case', gateNumber: 2, status: 'active' },
  after: { stage: 'development', gateNumber: 3, status: 'active' },
  nextGateDate: '2026-09-01',
  snapshot: {
    gateNumber: 3,
    capturedAt: '2026-04-10T00:00:00.000Z',
    ecv: 1_112_500,
    formulaVariant: 'gate-specific',
    inputs: {
      payoff: 5_000_000,
      probabilityCommercialSuccess: 0.5,
      probabilityValidationSuccess: 0.9,
      probabilityDevelopmentSuccess: 0.8,
      probabilityFeasibilitySuccess: 1,
      commercializationCost: 500_000,
      validationCost: 200_000,
      devCost: 300_000,
      feasibilityCost: 0,
    },
    ps: 0.36,
    prismScore: 68,
    pi: 1.2,
    resourcesRemaining: 900_000,
  },
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const gateReviewB: GateReviewRecord = {
  ...clone(gateReviewA),
  id: 'contract-gate-review-b',
  projectId: projectB.id,
  decision: 'hold',
  rationale: 'Need more validation',
};

const scenarioA: Scenario = {
  id: 'contract-scenario-a',
  name: 'Contract Scenario A',
  includedProjectIds: [projectA.id],
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const postLaunchReviewA: PostLaunchReview = {
  id: 'contract-post-launch-a',
  projectId: projectA.id,
  reviewType: 'final',
  actualRevenue12m: 1_200_000,
  projectedRevenue12m: 1_000_000,
  actualTotalCost: 450_000,
  projectedTotalCost: 400_000,
  actualLaunchDate: '2026-03-01',
  targetLaunchDate: '2026-02-15',
  metFinancialObjectives: true,
  lessonsLearned: 'Strong launch planning helped.',
  lessonTags: ['launch', 'planning'],
  reviewedBy: 'Alice Director',
  reviewedAt: '2026-04-10T00:00:00.000Z',
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const postLaunchReviewB: PostLaunchReview = {
  ...clone(postLaunchReviewA),
  id: 'contract-post-launch-b',
  projectId: projectB.id,
  metFinancialObjectives: false,
  reviewedBy: 'Bob Evaluator',
};

const portfolioA: Portfolio = {
  ...clone(DEMO_PORTFOLIO),
  id: 'contract-portfolio-a',
  name: 'Contract Portfolio A',
  description: 'Portfolio used for DAL contract tests',
  snapshots: [capturePortfolio([{
    ...projectA, status: 'active',
    financials: { ...projectA.financials, plannedCostByStage: { launch: 450000 }, actualCostByStage: { launch: 0 } },
  }], 'Investment review', 'snapshot-a', '2026-04-10T00:00:00.000Z')],
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const objectiveA: Objective = {
  id: 'contract-objective-a',
  portfolioId: 'contract-portfolio-a',
  title: 'Grow circular-economy sales',
  owner: 'VP Sustainability',
  period: '2027',
  sortOrder: 0,
  keyResults: [
    { id: 'contract-kr-1', title: 'Recycled-content share of new-product sales', unit: '%', baseline: 8, target: 25, current: 14, dueDate: '2027-12-31' },
    { id: 'contract-kr-2', title: 'Certified recycled-content grades', unit: 'grades', baseline: null, target: null, current: null, dueDate: null },
  ],
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
};

const scorecardA: ScorecardRecord = {
  id: 'contract-scorecard-a',
  projectId: 'contract-project-a',
  kind: 'vbs-2023',
  gateNumber: 3,
  raters: [
    { id: 'contract-gk-1', name: 'Ana Ruiz', role: 'gatekeeper', scores: { S1: 8, S2: 7, R1: 0, W6: 10 }, scoredAt: '2026-12-02T10:00:00.000Z' },
    { id: 'contract-tm-1', name: 'Lee Park', role: 'team', scores: {}, scoredAt: '2026-12-02T11:00:00.000Z' },
  ],
  createdAt: '2026-12-02T09:00:00.000Z',
  updatedAt: '2026-12-02T11:00:00.000Z',
};

const proposal = {
  id: 'contract-request', gate: 3, after: null, at: '2026-04-08T09:00:00.000Z',
  author: { id: 'd', name: 'Director' },
  action: { kind: 'request', text: 'Approve a trial', to: { id: 'e', name: 'Evaluator' }, due: '2026-04-09' },
} as const;
const approval = {
  id: 'contract-answer', gate: 3, after: null, at: '2026-04-09T09:00:00.000Z',
  author: proposal.action.to,
  action: { kind: 'approve', text: 'Trial reviewed', requestId: proposal.id },
} as const;

// Every schema key set, each to a value its column must keep, so a dropped column shows.
const fullProject: PrismProject = {
  ...clone(projectA),
  id: 'contract-project-full',
  status: 'killed',
  sponsor: 'VP Materials',
  lead: 'Priya Nair',
  stakeholders: [{ id: 'sh-1', name: 'Plant manager', role: 'Operations', influence: 'high' }],
  vocEvidenceNotes: 'Twelve converter interviews',
  technologyNewness: 'familiar',
  marketNewness: 'new',
  killedAt: '2026-05-02T14:30:00.000Z',
  killReason: 'licensed-out',
  completedAt: '2026-05-03T09:15:00.000Z',
  startDate: '2025-11-03',
  stageChangedAt: '2026-04-20T09:00:00.000Z',
  nextGateDate: '2026-09-01',
  gateReviewRequestedAt: '2026-04-25',
  // A project copy carries the words, but importing it cannot authenticate the signers.
  gateDiscussion: [{ ...proposal, imported: true }, { ...approval, imported: true }],
  deliverables: [
    {
      id: 'del-contract-1',
      stage: 'development',
      title: 'Gate 3 Business Case',
      url: 'https://example.com/business-case',
      status: 'ready',
      owner: 'Ada',
      updatedAt: '2026-04-25T10:00:00.000Z',
    },
  ],
  targetLaunchDate: '2027-03-01',
  actualLaunchDate: '2027-03-15',
  projectedGateDates: { '4': '2026-09-01', '5': '2027-01-15' },
  hitRateMet: true,
  postLaunchReviewComplete: false,
  canvas: clone(COMPLETE_CANVAS),
  charter: {
    marketProblem: 'Film converters lose 4% to haze rejects',
    targetSegment: 'Food packaging converters',
    proposedSolution: 'Low-haze recycled-content grade',
    valueProposition: 'Recycled content at virgin clarity',
    estimatedResources: '2 FTE, $400k',
    pathToMarket: 'Direct to the top five converters',
    hseNotes: 'No new hazards',
  },
  customerQualifications: [
    {
      id: 'cq-1',
      customer: 'Tier 1 film converter',
      stage: 'plant-trial',
      trials: [{ id: 'lt-1', date: '2026-03-02', grade: 'Grade A', result: 'pass', note: 'Met haze spec' }],
      stageHistory: [
        { stage: 'sample-request', at: '2026-01-10T00:00:00.000Z', skipped: false },
        { stage: 'lab-trial', skipped: true },
      ],
    },
  ],
  assumptions: [
    {
      id: 'assumption-1',
      text: 'Converters pay the premium',
      test: 'Price interviews with 5 converters',
      owner: 'Sales lead',
      gate: 4,
      result: { held: false, note: '1 of 5 would', at: '2026-04-20T00:00:00.000Z' },
      createdAt: '2026-02-01T00:00:00.000Z',
    },
  ],
  risks: [
    {
      id: 'risk-1',
      title: 'Second-source resin fails the haze spec',
      category: 'supply',
      likelihood: 'medium',
      impact: 'high',
      owner: 'Purchasing lead',
      mitigation: 'Qualify a second grade in Q2',
      reviewDate: '2026-04-15',
      status: 'open',
      agent: 'Claude',
      createdAt: '2026-02-01T00:00:00.000Z',
    },
  ],
  mrl: 6,
  scaleUpStage: 'pilot',
  endMarkets: ['packaging', 'healthcare'],
  sustainability: ['recycled-content', 'design-for-recycling'],
  lcaStatus: 'preliminary',
  okrIds: ['okr-1'],
  keyResultIds: ['kr-1'],
};

const fullIdea: IdeaModel = {
  id: 'contract-idea-full',
  title: 'Low-haze recycled film',
  description: 'A recycled-content grade at virgin clarity',
  submittedBy: 'Lee Park',
  agent: 'Claude',
  submittedAt: '2026-04-01T08:00:00.000Z',
  status: 'declined',
  score: 7.5,
  promotedToProjectId: 'contract-project-full',
  declineReason: 'Overlaps an open project',
  prismEvaluationId: 'eval-idea-1',
  reviewNotes: 'Revisit after the pilot',
  promotion: { lead: 'Pat Lee', trackType: 'commercial', processVariant: 'lite', innovationType: 'adjacent' },
  reviewedAt: '2026-04-12T09:30:00.000Z',
  reviewedBy: 'Ana Ruiz',
  tags: ['film', 'recycled'],
  createdAt: '2026-04-01T08:00:00.000Z',
  updatedAt: '2026-04-12T09:30:00.000Z',
};

const fullPostLaunchReview: PostLaunchReview = {
  ...clone(postLaunchReviewA),
  id: 'contract-post-launch-full',
  retrospectiveNotes: 'The pilot ran two months long',
  teamDeliveredAsPromised: false,
  gateApprovedEcv: 1_112_500,
  gateApprovedAt: 3,
  ecoCheck: [{ item: 'ecological-benefits', answer: 'yes', note: 'LCA shows 30% less CO2e' }],
  updatedAt: '2026-04-15T16:45:00.000Z',
};

const fullScenario: Scenario = {
  ...clone(scenarioA),
  id: 'contract-scenario-full',
  optimizer: { budget: 4_539_999.99, method: 'exact' },
  updatedAt: '2026-04-15T16:45:00.000Z',
};

function normalizeProject(project: PrismProject | null) {
  if (!project) return null;
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    status: project.status,
    stage: project.stage,
    processVariant: project.processVariant,
    trackType: project.trackType,
    trl: project.trl,
    innovationType: project.innovationType,
    gateNumber: project.gateNumber,
    tags: project.tags,
    teamMembers: project.teamMembers,
  };
}

function normalizeIdea(idea: IdeaModel | null) {
  if (!idea) return null;
  return {
    id: idea.id,
    title: idea.title,
    description: idea.description,
    submittedBy: idea.submittedBy,
    status: idea.status,
    tags: idea.tags ?? [],
  };
}

/** Every field but the timestamps, which each adapter may write itself. */
function normalizeGateReview(review: GateReviewRecord | null) {
  if (!review) return null;
  const { createdAt: _createdAt, updatedAt: _updatedAt, ...fields } = review;
  return fields;
}

function normalizeScenario(scenario: Scenario | null) {
  if (!scenario) return null;
  return {
    id: scenario.id,
    name: scenario.name,
    includedProjectIds: scenario.includedProjectIds,
  };
}

function normalizePostLaunchReview(review: PostLaunchReview | null) {
  if (!review) return null;
  return {
    id: review.id,
    projectId: review.projectId,
    metFinancialObjectives: review.metFinancialObjectives,
    reviewedBy: review.reviewedBy,
    lessonTags: review.lessonTags ?? [],
    actualRevenue12m: review.actualRevenue12m,
    projectedRevenue12m: review.projectedRevenue12m,
  };
}

function normalizePortfolio(portfolio: Portfolio | null) {
  if (!portfolio) return null;
  return {
    id: portfolio.id,
    name: portfolio.name,
    description: portfolio.description,
    settings: portfolio.settings,
    strategicBuckets: portfolio.strategicBuckets,
    snapshots: portfolio.snapshots,
  };
}

const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pippin-dal-contract-'));
afterAll(() => fs.rmSync(dbDir, { recursive: true, force: true }));

/**
 * A fresh file database. Not ':memory:': libsql's local client gives its connection to a
 * transaction and opens a new one afterwards, and a new in-memory connection is empty.
 */
async function createTestDb(): Promise<Db> {
  const client = createClient({ url: `file:${path.join(dbDir, `${newId()}.db`)}` });
  const db = drizzle(client, { schema: dbSchema });
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  return db;
}

function routeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function dispatchApiRequest(input: RequestInfo | URL, init?: RequestInit) {
  const request =
    input instanceof Request
      ? input
      : new Request(new URL(typeof input === 'string' ? input : input.toString(), 'http://localhost'), init);

  const url = new URL(request.url);
  const { pathname } = url;

  if (pathname === '/api/dal/projects' && request.method === 'GET') return projectsGet(request);
  if (pathname === '/api/dal/projects' && request.method === 'POST') return projectsPost(request);
  if (pathname === '/api/dal/projects/batch' && request.method === 'POST') return projectsBatchPost(request);
  if (pathname.startsWith('/api/dal/projects/') && request.method === 'GET') {
    return projectGetById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/projects/') && request.method === 'PATCH') {
    return projectPatchById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/projects/') && request.method === 'DELETE') {
    return projectDeleteById(request, routeContext(pathname.split('/').pop() ?? ''));
  }

  if (pathname === '/api/dal/ideas' && request.method === 'GET') return ideasGet(request);
  if (pathname === '/api/dal/ideas' && request.method === 'POST') return ideasPost(request);
  if (pathname.startsWith('/api/dal/ideas/') && request.method === 'PATCH') {
    return ideaPatchById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/ideas/') && request.method === 'DELETE') {
    return ideaDeleteById(request, routeContext(pathname.split('/').pop() ?? ''));
  }

  if (pathname === '/api/dal/gate-reviews' && request.method === 'GET') return gateReviewsGet(request);
  if (pathname === '/api/dal/gate-reviews' && request.method === 'POST') return gateReviewsPost(request);
  if (pathname.startsWith('/api/dal/gate-reviews/') && request.method === 'PATCH') {
    return gateReviewPatchById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/gate-reviews/') && request.method === 'DELETE') {
    return gateReviewDeleteById(request, routeContext(pathname.split('/').pop() ?? ''));
  }

  if (pathname === '/api/dal/scenarios' && request.method === 'GET') return scenariosGet(request);
  if (pathname === '/api/dal/scenarios' && request.method === 'POST') return scenariosPost(request);
  if (pathname.startsWith('/api/dal/scenarios/') && request.method === 'PATCH') {
    return scenarioPatchById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/scenarios/') && request.method === 'DELETE') {
    return scenarioDeleteById(request, routeContext(pathname.split('/').pop() ?? ''));
  }

  if (pathname === '/api/dal/post-launch-reviews' && request.method === 'GET') {
    return postLaunchReviewsGet(request);
  }
  if (pathname === '/api/dal/post-launch-reviews' && request.method === 'POST') {
    return postLaunchReviewsPost(request);
  }
  if (pathname.startsWith('/api/dal/post-launch-reviews/') && request.method === 'PATCH') {
    return postLaunchReviewPatchById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/post-launch-reviews/') && request.method === 'DELETE') {
    return postLaunchReviewDeleteById(request, routeContext(pathname.split('/').pop() ?? ''));
  }

  if (pathname === '/api/dal/objectives' && request.method === 'GET') return objectivesGet(request);
  if (pathname === '/api/dal/objectives' && request.method === 'POST') return objectivesPost(request);
  if (pathname.startsWith('/api/dal/objectives/') && request.method === 'GET') {
    return objectiveGetById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/objectives/') && request.method === 'PATCH') {
    return objectivePatchById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/objectives/') && request.method === 'DELETE') {
    return objectiveDeleteById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname === '/api/dal/scorecards' && request.method === 'GET') return scorecardsGet(request);
  if (pathname === '/api/dal/scorecards' && request.method === 'POST') return scorecardsPost(request);
  if (pathname.startsWith('/api/dal/scorecards/') && request.method === 'GET') {
    return scorecardGetById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/scorecards/') && request.method === 'PATCH') {
    return scorecardPatchById(request, routeContext(pathname.split('/').pop() ?? ''));
  }
  if (pathname.startsWith('/api/dal/scorecards/') && request.method === 'DELETE') {
    return scorecardDeleteById(request, routeContext(pathname.split('/').pop() ?? ''));
  }

  if (pathname === '/api/dal/portfolio' && request.method === 'GET') return portfolioGet(request);
  if (pathname === '/api/dal/portfolio' && request.method === 'PUT') return portfolioPut(request);

  if (pathname === '/api/dal/settings' && request.method === 'GET') return settingsGet(request);
  if (pathname === '/api/dal/settings' && request.method === 'PUT') return settingsPut(request);

  if (pathname === '/api/dal/replace-all' && request.method === 'POST') return replaceAllPost(request);

  throw new Error(`Unhandled DAL API request: ${request.method} ${pathname}`);
}

const adapterFactories = [
  {
    name: 'localStorage DAL',
    create: async (): Promise<AdapterHarness> => {
      window.localStorage.clear();
      return {
        dal: localStorageDAL,
        cleanup: () => {
          window.localStorage.clear();
        },
      };
    },
  },
  {
    name: 'Drizzle DAL',
    create: async (): Promise<AdapterHarness> => ({
      dal: createDrizzleDAL(await createTestDb()),
    }),
  },
  {
    name: 'API DAL',
    create: async (): Promise<AdapterHarness> => {
      state.db = await createTestDb();
      vi.stubGlobal('fetch', vi.fn(dispatchApiRequest));
      return {
        dal: createApiDAL(),
        cleanup: () => {
          state.db = null;
          vi.unstubAllGlobals();
        },
      };
    },
  },
] as const;

/** Entities with a contract case, checked against the DataAccessLayer keys below. */
const covered = new Set<string>();

function contract(entity: keyof DataAccessLayer, name: string, run: () => Promise<void>) {
  covered.add(entity);
  it(name, run);
}

describe.each(adapterFactories)('$name contract', ({ name, create }) => {
  let harness: AdapterHarness;

  beforeEach(async () => {
    harness = await create();
  });

  afterEach(async () => {
    await harness.cleanup?.();
  });

  contract('projects', 'round-trips projects', async () => {
    const { dal } = harness;

    expect(await dal.projects.list()).toEqual([]);

    await dal.projects.create(clone(projectA));
    expect(normalizeProject(await dal.projects.get(projectA.id))).toEqual(normalizeProject(projectA));

    await dal.projects.update(projectA.id, { ...clone(projectA), name: 'Contract Project A Updated' });
    expect((await dal.projects.get(projectA.id))?.name).toBe('Contract Project A Updated');

    for (const project of [clone(projectB)]) await dal.projects.create(project);
    expect((await dal.projects.list()).map((project) => project.id)).toEqual([projectA.id, projectB.id]);

    await dal.projects.delete(projectA.id);
    expect(await dal.projects.get(projectA.id)).toBeNull();
    expect((await dal.projects.list()).map((project) => project.id)).toEqual([projectB.id]);
  });

  contract('projects', 'round-trips every field of a fully populated project, and clears an absent one', async () => {
    const { dal } = harness;
    expect(Object.keys(fullProject).sort()).toEqual(Object.keys(PrismProjectSchema.shape).sort());

    await dal.projects.create(clone(fullProject));
    expect(await dal.projects.get(fullProject.id)).toStrictEqual(fullProject);

    const { killedAt: _killedAt, killReason: _killReason, completedAt: _completedAt, ...revived } = { ...clone(fullProject), status: 'active' as const };
    await dal.projects.update(fullProject.id, revived);
    expect(await dal.projects.get(fullProject.id)).toStrictEqual(revived);
  });

  if (name === 'API DAL') {
    contract('projects', 'archives imported proposals and approvals and refuses to remove those marks through a project edit', async () => {
      const { projects } = harness.dal;
      const incoming = { ...clone(fullProject), gateDiscussion: [proposal, approval] };
      expect(await projects.create(incoming)).toStrictEqual(fullProject);
      await expect(projects.update(incoming.id, incoming)).rejects.toMatchObject({ status: 403 });
      expect(await projects.get(incoming.id)).toStrictEqual(fullProject);
    });
  }

  contract('projects', "round-trips an evaluation's criteria version, and its absence", async () => {
    const { dal } = harness;
    const [scored] = clone(projectA).prismEvaluations;
    if (!scored) throw new Error('Contract project A has no evaluation');
    const { criteriaVersion: _version, ...earlier } = { ...scored, id: 'eval-earlier-wording' };

    await dal.projects.create({ ...clone(projectA), prismEvaluations: [{ ...scored, criteriaVersion: 2 }, earlier] });
    const [current, older] = (await dal.projects.get(projectA.id))?.prismEvaluations ?? [];
    expect(current?.criteriaVersion).toBe(2);
    expect(older && 'criteriaVersion' in older).toBe(false);
  });

  contract('projects', 'round-trips a project canvas', async () => {
    const { dal } = harness;
    const withCanvas = { ...clone(projectA), canvas: clone(COMPLETE_CANVAS) };

    await dal.projects.create(withCanvas);
    expect((await dal.projects.get(projectA.id))?.canvas).toEqual(COMPLETE_CANVAS);
  });

  contract('projects', 'an update without an optional field clears it', async () => {
    const { dal } = harness;
    const withCanvas = { ...clone(projectA), canvas: clone(COMPLETE_CANVAS) };
    await dal.projects.create(withCanvas);

    const { canvas: _canvas, ...withoutCanvas } = withCanvas;
    await dal.projects.update(projectA.id, withoutCanvas);
    expect((await dal.projects.get(projectA.id))?.canvas).toBeUndefined();
  });

  contract('ideas', 'round-trips ideas', async () => {
    const { dal } = harness;

    await dal.ideas.create(clone(ideaA));
    expect(normalizeIdea(await dal.ideas.get(ideaA.id))).toEqual(normalizeIdea(ideaA));

    await dal.ideas.update(ideaA.id, { ...clone(ideaA), status: 'under-review', reviewNotes: 'Looks promising' });
    expect((await dal.ideas.get(ideaA.id))?.status).toBe('under-review');

    await dal.ideas.delete(ideaA.id);
    expect(await dal.ideas.get(ideaA.id)).toBeNull();
    expect(await dal.ideas.list()).toEqual([]);
  });

  contract('gateReviews', 'round-trips gate reviews, including listByProject and get', async () => {
    const { dal } = harness;

    for (const project of [clone(projectA), clone(projectB)]) await dal.projects.create(project);
    await dal.gateReviews.create(clone(gateReviewA));
    await dal.gateReviews.create(clone(gateReviewB));

    expect(normalizeGateReview(await dal.gateReviews.get(gateReviewA.id))).toEqual(
      normalizeGateReview(gateReviewA),
    );
    expect((await dal.gateReviews.list()).map((review) => review.id)).toEqual([
      gateReviewA.id,
      gateReviewB.id,
    ]);
    expect((await dal.gateReviews.listByProject(projectA.id)).map((review) => review.id)).toEqual([
      gateReviewA.id,
    ]);

    // A recorded decision itself stays as recorded (the API refuses a change to it); its notes can change.
    await dal.gateReviews.update(gateReviewA.id, { ...clone(gateReviewA), minutesSummary: 'Revised after the plant trial.' });
    expect((await dal.gateReviews.get(gateReviewA.id))?.minutesSummary).toBe('Revised after the plant trial.');

    await dal.gateReviews.delete(gateReviewA.id);
    expect(await dal.gateReviews.get(gateReviewA.id)).toBeNull();
  });

  contract('ideas', 'round-trips every field of a fully populated idea', async () => {
    const { dal } = harness;
    expect(Object.keys(fullIdea).sort()).toEqual(Object.keys(IdeaModelSchema.shape).sort());

    await dal.ideas.create(clone(fullIdea));
    expect(await dal.ideas.get(fullIdea.id)).toStrictEqual(fullIdea);
  });

  contract('scenarios', 'round-trips every field of a fully populated scenario', async () => {
    const { dal } = harness;
    expect(Object.keys(fullScenario).sort()).toEqual(Object.keys(ScenarioSchema.shape).sort());

    await dal.projects.create(clone(projectA));
    await dal.scenarios.create(clone(fullScenario));
    expect(await dal.scenarios.get(fullScenario.id)).toStrictEqual(fullScenario);
  });

  contract('scenarios', 'round-trips scenarios', async () => {
    const { dal } = harness;

    for (const project of [clone(projectA), clone(projectB)]) await dal.projects.create(project);
    await dal.scenarios.create(clone(scenarioA));
    expect(normalizeScenario(await dal.scenarios.get(scenarioA.id))).toEqual(normalizeScenario(scenarioA));

    await dal.scenarios.update(scenarioA.id, {
      ...clone(scenarioA),
      name: 'Contract Scenario A Updated',
      includedProjectIds: [projectA.id, projectB.id],
      optimizer: { budget: 4_540_000, method: 'pi' },
    });
    const updated = await dal.scenarios.get(scenarioA.id);
    expect(updated?.name).toBe('Contract Scenario A Updated');
    expect(updated?.includedProjectIds).toEqual([projectA.id, projectB.id]);
    expect(updated?.optimizer).toEqual({ budget: 4_540_000, method: 'pi' });

    await dal.scenarios.update(scenarioA.id, clone(scenarioA));
    expect(await dal.scenarios.get(scenarioA.id)).toStrictEqual(scenarioA);

    await dal.scenarios.delete(scenarioA.id);
    expect(await dal.scenarios.get(scenarioA.id)).toBeNull();
  });

  contract('objectives', 'round-trips objectives with their key results in order, empty numbers included', async () => {
    const { dal } = harness;
    const [first, second] = objectiveA.keyResults;
    if (!first || !second) throw new Error('Contract objective A needs two key results');

    expect(await dal.objectives.list()).toEqual([]);
    await dal.objectives.create(clone(objectiveA));
    expect(await dal.objectives.get(objectiveA.id)).toEqual(objectiveA);

    // A new title, the key results reordered, one of them moved on.
    const edited: Objective = { ...clone(objectiveA), title: 'Grow circular sales', keyResults: [clone(second), { ...clone(first), current: 18 }] };
    await dal.objectives.update(objectiveA.id, edited);
    expect(await dal.objectives.get(objectiveA.id)).toEqual(edited);

    // Key results are keyed within their objective, so B may reuse A's key-result id.
    const objectiveB: Objective = { ...clone(objectiveA), id: 'contract-objective-b', title: 'Win electrification programs', sortOrder: 1, keyResults: [clone(first)] };
    await dal.objectives.create(objectiveB);
    expect(await dal.objectives.list()).toEqual([edited, objectiveB]);

    await dal.objectives.delete(objectiveA.id);
    expect(await dal.objectives.get(objectiveA.id)).toBeNull();
    expect(await dal.objectives.list()).toEqual([objectiveB]);
  });

  contract('scorecards', "round-trips a scorecard with its raters' scores, in order, and lists it by project", async () => {
    const { dal } = harness;
    for (const project of [clone(projectA), clone(projectB)]) await dal.projects.create(project);

    expect(await dal.scorecards.list()).toEqual([]);
    await dal.scorecards.create(clone(scorecardA));
    expect(await dal.scorecards.get(scorecardA.id)).toEqual(scorecardA);
    expect(await dal.scorecards.listByProject(projectA.id)).toEqual([scorecardA]);
    expect(await dal.scorecards.listByProject(projectB.id)).toEqual([]);

    // The team member scores, the gatekeeper changes one item and drops another, and the raters swap places.
    const [gatekeeper, team] = scorecardA.raters;
    const { R1: _dropped, ...kept } = gatekeeper!.scores;
    const edited: ScorecardRecord = {
      ...clone(scorecardA),
      raters: [
        { ...clone(team!), scores: { S1: 3, W1: 9 } },
        { ...clone(gatekeeper!), scores: { ...kept, S1: 9 } },
      ],
      updatedAt: '2026-12-03T09:00:00.000Z',
    };
    await dal.scorecards.update(scorecardA.id, edited);
    expect(await dal.scorecards.get(scorecardA.id)).toEqual(edited);

    // Raters are keyed within their scorecard, so another may reuse their ids.
    const atGate4: ScorecardRecord = { ...clone(scorecardA), id: 'contract-scorecard-g4', gateNumber: 4 };
    await dal.scorecards.create(atGate4);
    expect(await dal.scorecards.list()).toEqual([edited, atGate4]);

    await dal.scorecards.delete(scorecardA.id);
    expect(await dal.scorecards.get(scorecardA.id)).toBeNull();
    expect(await dal.scorecards.list()).toEqual([atGate4]);
  });

  contract('scorecards', 'refuses a second scorecard for one project, kind and gate, and a stored id', async () => {
    const { dal } = harness;
    await dal.projects.create(clone(projectA));
    await dal.scorecards.create(clone(scorecardA));

    await expect(dal.scorecards.create({ ...clone(scorecardA), id: 'contract-scorecard-twin' })).rejects.toThrow();
    await expect(dal.scorecards.create({ ...clone(scorecardA), gateNumber: 4 })).rejects.toThrow();
    expect(await dal.scorecards.list()).toEqual([scorecardA]);
  });

  contract('objectives', 'refuses to create an id already stored, and keeps the stored record', async () => {
    const { dal } = harness;
    await dal.objectives.create(clone(objectiveA));

    await expect(dal.objectives.create({ ...clone(objectiveA), title: 'A second copy' })).rejects.toThrow();
    expect(await dal.objectives.list()).toEqual([objectiveA]);
  });

  contract('projects', "round-trips a project's objective and key-result links (okrIds, keyResultIds)", async () => {
    const { dal } = harness;
    await dal.projects.create({ ...clone(projectA), okrIds: ['okr-circular', 'okr-speed'], keyResultIds: ['okr-speed-kr-1'] });
    expect(await dal.projects.get(projectA.id)).toMatchObject({ okrIds: ['okr-circular', 'okr-speed'], keyResultIds: ['okr-speed-kr-1'] });

    const { okrIds: _links, keyResultIds: _results, ...unlinked } = clone(projectA);
    await dal.projects.update(projectA.id, unlinked);
    const stored = await dal.projects.get(projectA.id);
    expect(stored).not.toHaveProperty('okrIds');
    expect(stored).not.toHaveProperty('keyResultIds');
  });

  contract('postLaunchReviews', 'round-trips every field of a fully populated post-launch review', async () => {
    const { dal } = harness;
    expect(Object.keys(fullPostLaunchReview).sort()).toEqual(Object.keys(PostLaunchReviewSchema.shape).sort());

    await dal.projects.create(clone(projectA));
    await dal.postLaunchReviews.create(clone(fullPostLaunchReview));
    expect(await dal.postLaunchReviews.get(fullPostLaunchReview.id)).toStrictEqual(fullPostLaunchReview);
  });

  contract('postLaunchReviews', 'round-trips post-launch reviews, including listByProject and get', async () => {
    const { dal } = harness;

    for (const project of [clone(projectA), clone(projectB)]) await dal.projects.create(project);
    await dal.postLaunchReviews.create(clone(postLaunchReviewA));
    await dal.postLaunchReviews.create(clone(postLaunchReviewB));

    expect(normalizePostLaunchReview(await dal.postLaunchReviews.get(postLaunchReviewA.id))).toEqual(
      normalizePostLaunchReview(postLaunchReviewA),
    );
    expect((await dal.postLaunchReviews.list()).map((review) => review.id)).toEqual([
      postLaunchReviewA.id,
      postLaunchReviewB.id,
    ]);
    expect(
      (await dal.postLaunchReviews.listByProject(projectA.id)).map((review) => review.id),
    ).toEqual([postLaunchReviewA.id]);

    await dal.postLaunchReviews.update(postLaunchReviewA.id, { ...clone(postLaunchReviewA), metFinancialObjectives: false });
    expect((await dal.postLaunchReviews.get(postLaunchReviewA.id))?.metFinancialObjectives).toBe(
      false,
    );

    await dal.postLaunchReviews.delete(postLaunchReviewA.id);
    expect(await dal.postLaunchReviews.get(postLaunchReviewA.id)).toBeNull();
  });

  contract('postLaunchReviews', 'round-trips a post-launch review with only its required fields', async () => {
    const { dal } = harness;
    const minimal: PostLaunchReview = {
      id: 'contract-post-launch-minimal',
      projectId: projectA.id,
      reviewType: 'initial',
      metFinancialObjectives: true,
      reviewedBy: 'Alice Director',
      reviewedAt: '2026-04-10T00:00:00.000Z',
      createdAt: '2026-04-10T00:00:00.000Z',
      updatedAt: '2026-04-10T00:00:00.000Z',
    };

    for (const project of [clone(projectA)]) await dal.projects.create(project);
    await dal.postLaunchReviews.create(clone(minimal));
    expect(normalizePostLaunchReview(await dal.postLaunchReviews.get(minimal.id))).toEqual(normalizePostLaunchReview(minimal));
  });

  contract('projects', 'deleting a project deletes its gate reviews, post-launch reviews, scorecards and scenario links', async () => {
    const { dal } = harness;

    for (const project of [clone(projectA), clone(projectB)]) await dal.projects.create(project);
    await dal.gateReviews.create(clone(gateReviewA));
    await dal.gateReviews.create(clone(gateReviewB));
    await dal.postLaunchReviews.create(clone(postLaunchReviewA));
    await dal.postLaunchReviews.create(clone(postLaunchReviewB));
    await dal.scenarios.create({ ...clone(scenarioA), includedProjectIds: [projectA.id, projectB.id] });
    await dal.scorecards.create(clone(scorecardA));
    await dal.scorecards.create({ ...clone(scorecardA), id: 'contract-scorecard-b', projectId: projectB.id });

    await dal.projects.delete(projectA.id);
    expect((await dal.scorecards.list()).map((scorecard) => scorecard.id)).toEqual(['contract-scorecard-b']);

    expect((await dal.gateReviews.list()).map((review) => review.id)).toEqual([gateReviewB.id]);
    expect((await dal.postLaunchReviews.list()).map((review) => review.id)).toEqual([postLaunchReviewB.id]);
    expect((await dal.scenarios.get(scenarioA.id))?.includedProjectIds).toEqual([projectB.id]);
  });

  contract('portfolio', 'round-trips the portfolio singleton and its budget history', async () => {
    const { dal } = harness;

    expect(await dal.portfolio.get()).toBeNull();

    await dal.portfolio.upsert(clone(portfolioA));
    const loaded = await dal.portfolio.get();

    expect(normalizePortfolio(loaded)).toEqual(normalizePortfolio(portfolioA));
  });

  contract('replaceAll', 'replaces every shared entity and leaves settings alone', async () => {
    const { dal } = harness;
    await dal.projects.create(clone(projectB));
    await dal.postLaunchReviews.create(clone(postLaunchReviewB));
    await dal.objectives.create({ ...clone(objectiveA), id: 'contract-objective-old' });
    await dal.settings.set('prismos-migration-done', true);

    await dal.replaceAll({
      projects: [clone(projectA)],
      ideas: [clone(ideaA)],
      portfolio: clone(portfolioA),
      gateReviews: [clone(gateReviewA)],
      scenarios: [clone(scenarioA)],
      postLaunchReviews: [clone(postLaunchReviewA)],
      objectives: [clone(objectiveA)],
      scorecards: [clone(scorecardA)],
    });

    expect((await dal.projects.list()).map(normalizeProject)).toEqual([normalizeProject(projectA)]);
    expect((await dal.ideas.list()).map(normalizeIdea)).toEqual([normalizeIdea(ideaA)]);
    expect(normalizePortfolio(await dal.portfolio.get())).toEqual(normalizePortfolio(portfolioA));
    expect((await dal.gateReviews.list()).map(normalizeGateReview)).toEqual([normalizeGateReview(gateReviewA)]);
    expect((await dal.scenarios.list()).map(normalizeScenario)).toEqual([normalizeScenario(scenarioA)]);
    expect((await dal.postLaunchReviews.list()).map(normalizePostLaunchReview)).toEqual([
      normalizePostLaunchReview(postLaunchReviewA),
    ]);
    expect(await dal.objectives.list()).toEqual([objectiveA]);
    expect(await dal.scorecards.list()).toEqual([scorecardA]);
    expect(await dal.settings.get('prismos-migration-done')).toBe(true);
  });

  contract('projects', 'saveTogether changes, adds and removes several, and the writes the other way round put them back', async () => {
    const { projects } = harness.dal;
    const all = async () => (await projects.list()).map(({ id, name, updatedAt }) => [id, name, updatedAt]);
    await projects.create(projectA);
    await projects.create(projectB);
    const before = await all();
    const later = '2026-05-01T00:00:00.000Z';
    const changed = { ...projectB, name: 'Changed', updatedAt: later };
    const added = { ...projectA, id: 'contract-project-c', name: 'Added', updatedAt: later };

    await projects.saveTogether([
      { id: projectB.id, base: projectB.updatedAt, project: changed },
      { id: added.id, base: null, project: added },
    ]);
    expect(await all()).toEqual([before[0], [projectB.id, 'Changed', later], [added.id, 'Added', later]]);

    await projects.saveTogether([
      { id: projectB.id, base: later, project: projectB },
      { id: added.id, base: later, project: null },
    ]);
    expect(await all()).toEqual(before);
  });

  contract('projects', 'saveTogether stores nothing when one project has changed, is gone, or is to go and has records of its own', async () => {
    const { projects, scorecards } = harness.dal;
    await projects.create(projectA);
    await projects.create(projectB);
    await scorecards.create(scorecardA);
    const before = await projects.list();
    const later = '2026-05-01T00:00:00.000Z';
    const first = { id: projectB.id, base: projectB.updatedAt, project: { ...projectB, name: 'Changed', updatedAt: later } };

    await expect(projects.saveTogether([first, { id: projectA.id, base: '2026-04-09T00:00:00.000Z', project: { ...projectA, updatedAt: later } }])).rejects.toMatchObject({ status: 409 });
    await expect(projects.saveTogether([first, { id: 'gone', base: later, project: { ...projectA, id: 'gone' } }])).rejects.toMatchObject({ status: expect.toBeOneOf([404, 409]) });
    await expect(projects.saveTogether([first, { id: projectA.id, base: projectA.updatedAt, project: null }])).rejects.toMatchObject({ status: 409 });
    expect(await projects.list()).toEqual(before);
  });

  contract('settings', 'round-trips allowed settings values', async () => {
    const { dal } = harness;

    await dal.settings.set('prismos-migration-done', true);
    expect(await dal.settings.get('prismos-migration-done')).toBe(true);
  });
});

// An edit made while the write is on its way sits on the copies before it: the page must not send it as made on the new ones.
describe.each(adapterFactories.filter(({ name }) => name !== 'Drizzle DAL'))('$name saveTogether', ({ create }) => {
  it('leaves the page on the copies it has read: a save made from them is refused until it reads again', async () => {
    const { dal, cleanup } = await create();
    await dal.projects.create(projectA);
    await dal.projects.list();
    await dal.projects.saveTogether([{ id: projectA.id, base: projectA.updatedAt, project: { ...projectA, name: 'Changed', updatedAt: '2026-05-01T00:00:00.000Z' } }]);

    await expect(dal.projects.update(projectA.id, { ...projectA, sponsor: 'Typed meanwhile', updatedAt: '2026-05-02T00:00:00.000Z' })).rejects.toMatchObject({ status: 409, current: { name: 'Changed' } });
    await cleanup?.();
  });
});

describe('Drizzle DAL saveTogether', () => {
  const later = '2026-05-01T00:00:00.000Z';

  it('refuses to remove a project whose only record is one this server cannot read', async () => {
    const db = await createTestDb();
    const dal = createDrizzleDAL(db);
    await dal.projects.create(projectA);
    await dal.scorecards.create(scorecardA);
    await db.update(dbSchema.scorecards).set({ kind: 'from a newer version' });
    expect(await dal.scorecards.list()).toEqual([]);

    await expect(dal.projects.saveTogether([{ id: projectA.id, base: projectA.updatedAt, project: null }])).rejects.toMatchObject({ status: 409 });
    expect(await dal.projects.list()).toHaveLength(1);
  });

  it('stores 250 projects, new and changed, and removes them again', async () => {
    const dal = createDrizzleDAL(await createTestDb());
    const many = Array.from({ length: 250 }, (_, i) => ({ ...projectA, id: `many-${i}`, name: `Project ${i}` }));
    await dal.projects.saveTogether(many.map((project) => ({ id: project.id, base: null, project })));
    // One clears its TRL: absent has to reach the row as empty, not keep the old value.
    const { trl, ...cleared } = many[249]!;
    expect(trl).toBeDefined();
    await dal.projects.saveTogether([...many.slice(0, 249), cleared].map((project) => ({ id: project.id, base: project.updatedAt, project: { ...project, updatedAt: later } })));
    const stored = await dal.projects.list();
    expect(stored.map(({ id, updatedAt }) => [id, updatedAt])).toEqual(many.map(({ id }) => [id, later]));
    expect([stored[0]!.trl, stored[249]!.trl]).toEqual([trl, undefined]);
    await dal.projects.saveTogether(many.map(({ id }) => ({ id, base: later, project: null })));
    expect(await dal.projects.list()).toEqual([]);
  });
});

describe('contract coverage', () => {
  it('has a case for every DataAccessLayer entity', () => {
    // `team` reads the same routes; composition/providers/__tests__/watch-team.test.ts covers it.
    expect([...covered, 'team'].sort()).toEqual(Object.keys(createApiDAL()).sort());
  });
});

describe('ServerDAL.versions', () => {
  it('moves with every kind when a record is added, saved under an earlier date or deleted, and reads as the page counts it', async () => {
    const dal = createDrizzleDAL(await createTestDb());
    expect(new Set(Object.values(await dal.versions()))).toEqual(new Set(['0 0']));
    await dal.portfolio.upsert(clone(portfolioA));
    await dal.projects.create(clone(projectA));
    await dal.ideas.create(clone(ideaA));
    await dal.gateReviews.create(clone(gateReviewA));
    await dal.scenarios.create(clone(scenarioA));
    await dal.postLaunchReviews.create(clone(postLaunchReviewA));
    await dal.objectives.create(clone(objectiveA));
    await dal.scorecards.create(clone(scorecardA));
    const added = await dal.versions();
    const one = ({ updatedAt }: { updatedAt: string }) => `1 ${Date.parse(updatedAt)}`;
    expect(added).toEqual({
      projects: one(projectA), ideas: one(ideaA), portfolio: one(portfolioA), gateReviews: one(gateReviewA), scenarios: one(scenarioA),
      postLaunchReviews: one(postLaunchReviewA), objectives: one(objectiveA), scorecards: one(scorecardA),
    });

    // A colleague whose clock runs behind: the latest date stays where it was.
    await dal.ideas.create({ ...clone(ideaA), id: 'later', updatedAt: '2099-01-01T00:00:00.000Z' });
    const two = await dal.versions();
    await dal.ideas.update(ideaA.id, { ...clone(ideaA), updatedAt: '2020-01-01T00:00:00.000Z' });
    expect((await dal.versions()).ideas).not.toBe(two.ideas);
    await dal.projects.delete(projectA.id);
    expect(await dal.versions()).toMatchObject({ projects: '0 0', gateReviews: '0 0', postLaunchReviews: '0 0', scorecards: '0 0', scenarios: added.scenarios });
  });
});

describe('Drizzle DAL objectives', () => {
  it('deleting an objective leaves none of its key-result rows', async () => {
    const db = await createTestDb();
    const dal = createDrizzleDAL(db);
    await dal.objectives.create(clone(objectiveA));
    expect(await db.select().from(dbSchema.keyResults)).toHaveLength(2);

    await dal.objectives.delete(objectiveA.id);
    expect(await db.select().from(dbSchema.keyResults)).toEqual([]);
  });

  it('an update that fails part-way keeps the stored key results', async () => {
    const dal = createDrizzleDAL(await createTestDb());
    await dal.objectives.create(clone(objectiveA));
    const [first] = objectiveA.keyResults;
    // A key-result id twice: the second insert breaks the key, as the schema would have refused.
    await expect(dal.objectives.update(objectiveA.id, { ...clone(objectiveA), title: 'Changed', keyResults: [clone(first!), clone(first!)] })).rejects.toThrow();
    expect(await dal.objectives.get(objectiveA.id)).toEqual(objectiveA);
  });

  it('drops an objective whose key result no longer reads, so no save can delete the hidden row', async () => {
    const db = await createTestDb();
    const dal = createDrizzleDAL(db);
    await dal.objectives.create(clone(objectiveA));
    await db.update(dbSchema.keyResults).set({ dueDate: 'soon' }).where(eq(dbSchema.keyResults.id, 'contract-kr-1'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await dal.objectives.list()).toEqual([]);
    expect(await dal.objectives.get(objectiveA.id)).toBeNull();
    expect(warn).toHaveBeenCalledWith('[dal-server] Dropped an invalid row.', { entity: 'keyResults', id: 'contract-kr-1', paths: ['dueDate'] });
    expect(await db.select().from(dbSchema.keyResults)).toHaveLength(2);
  });

  it('the objective route refuses a PATCH whose record names another id', async () => {
    const db = await createTestDb();
    state.db = db;
    await createDrizzleDAL(db).objectives.create(clone(objectiveA));
    const response = await objectivePatchById(
      new Request('http://localhost/api/dal/objectives/contract-objective-a', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...clone(objectiveA), id: 'contract-objective-z' }) }),
      routeContext('contract-objective-a'),
    );
    expect(response.status).toBe(400);
    expect((await createDrizzleDAL(db).objectives.list()).map((o) => o.id)).toEqual(['contract-objective-a']);
    state.db = null;
  });

  it('the objectives route refuses a record the schema rejects, and stores nothing', async () => {
    const db = await createTestDb();
    state.db = db;
    const response = await objectivesPost(
      new Request('http://localhost/api/dal/objectives', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...clone(objectiveA), title: '  ' }) }),
    );
    expect(response.status).toBe(400);
    expect(await createDrizzleDAL(db).objectives.list()).toEqual([]);
    state.db = null;
  });
});

describe('Drizzle DAL scorecards', () => {
  it('deleting a scorecard leaves none of its rater or score rows', async () => {
    const db = await createTestDb();
    const dal = createDrizzleDAL(db);
    await dal.projects.create(clone(projectA));
    await dal.scorecards.create(clone(scorecardA));
    expect(await db.select().from(dbSchema.scorecardRaters)).toHaveLength(2);
    expect(await db.select().from(dbSchema.scorecardScores)).toHaveLength(4);

    await dal.scorecards.delete(scorecardA.id);
    expect(await db.select().from(dbSchema.scorecardRaters)).toEqual([]);
    expect(await db.select().from(dbSchema.scorecardScores)).toEqual([]);
  });

  it('an update that fails part-way keeps the stored raters and scores', async () => {
    const dal = createDrizzleDAL(await createTestDb());
    await dal.projects.create(clone(projectA));
    await dal.scorecards.create(clone(scorecardA));
    const [gatekeeper] = scorecardA.raters;
    // A rater id twice: the second insert breaks the key, as the schema would have refused.
    await expect(
      dal.scorecards.update(scorecardA.id, { ...clone(scorecardA), raters: [clone(gatekeeper!), clone(gatekeeper!)] }),
    ).rejects.toThrow();
    expect(await dal.scorecards.get(scorecardA.id)).toEqual(scorecardA);
  });

  it('drops a scorecard whose rater no longer reads, so no save can delete the hidden rows', async () => {
    const db = await createTestDb();
    const dal = createDrizzleDAL(db);
    await dal.projects.create(clone(projectA));
    await dal.scorecards.create(clone(scorecardA));
    await db.update(dbSchema.scorecardRaters).set({ role: 'observer' }).where(eq(dbSchema.scorecardRaters.id, 'contract-tm-1'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await dal.scorecards.list()).toEqual([]);
    expect(await dal.scorecards.get(scorecardA.id)).toBeNull();
    expect(warn).toHaveBeenCalledWith('[dal-server] Dropped an invalid row.', { entity: 'scorecardRaters', id: 'contract-tm-1', paths: ['role'] });
    expect(await db.select().from(dbSchema.scorecardRaters)).toHaveLength(2);
  });

  it('the scorecard route refuses a PATCH whose record names another id', async () => {
    const db = await createTestDb();
    state.db = db;
    await createDrizzleDAL(db).projects.create(clone(projectA));
    await createDrizzleDAL(db).scorecards.create(clone(scorecardA));
    const response = await scorecardPatchById(
      new Request('http://localhost/api/dal/scorecards/contract-scorecard-a', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...clone(scorecardA), id: 'contract-scorecard-z' }) }),
      routeContext('contract-scorecard-a'),
    );
    expect(response.status).toBe(400);
    expect((await createDrizzleDAL(db).scorecards.list()).map((s) => s.id)).toEqual(['contract-scorecard-a']);
    state.db = null;
  });

  it('the scorecards route refuses a VBS score on an item the VBS does not have, and stores nothing', async () => {
    const db = await createTestDb();
    state.db = db;
    await createDrizzleDAL(db).projects.create(clone(projectA));
    const [gatekeeper] = scorecardA.raters;
    const response = await scorecardsPost(
      new Request('http://localhost/api/dal/scorecards', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...clone(scorecardA), raters: [{ ...clone(gatekeeper!), scores: { S1: 8, X9: 4 } }] }),
      }),
    );
    expect(response.status).toBe(400);
    expect(await createDrizzleDAL(db).scorecards.list()).toEqual([]);
    state.db = null;
  });
});

describe('Drizzle DAL invalid rows', () => {
  it('list() drops a row the schema rejects and logs its entity, id and paths, never values', async () => {
    const db = await createTestDb();
    const dal = createDrizzleDAL(db);
    for (const project of [clone(projectA), clone(projectB)]) await dal.projects.create(project);
    await db
      .update(dbSchema.projects)
      .set({ stage: 'not-a-stage', financials: '{not json' })
      .where(eq(dbSchema.projects.id, projectB.id));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect((await dal.projects.list()).map((project) => project.id)).toEqual([projectA.id]);
    expect(warn).toHaveBeenCalledExactlyOnceWith('[dal-server] Dropped an invalid row.', {
      entity: 'projects',
      id: projectB.id,
      paths: ['stage', 'financials'],
    });
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/not-a-stage|not json/);
    warn.mockRestore();
  });
});

describe('Drizzle DAL replaceAll', () => {
  it('rolls back every delete and insert when one insert fails', async () => {
    const dal = createDrizzleDAL(await createTestDb());
    await dal.portfolio.upsert(clone(portfolioA));
    for (const project of [clone(projectA), clone(projectB)]) await dal.projects.create(project);
    await dal.gateReviews.create(clone(gateReviewA));

    await expect(
      dal.replaceAll({
        projects: [clone(projectB), clone(projectB)],
        ideas: [clone(ideaA)],
        portfolio: { ...clone(portfolioA), name: 'Replaced' },
        gateReviews: [],
        scenarios: [],
        postLaunchReviews: [],
        objectives: [],
        scorecards: [],
      }),
    ).rejects.toThrow();

    expect((await dal.projects.list()).map((project) => project.id)).toEqual([projectA.id, projectB.id]);
    expect((await dal.gateReviews.list()).map((review) => review.id)).toEqual([gateReviewA.id]);
    expect(await dal.ideas.list()).toEqual([]);
    expect((await dal.portfolio.get())?.name).toBe(portfolioA.name);
  });
});

// DB mode stores selected project columns only (docs/self-hosting.md), so these
// optional commercialization fields are a localStorage contract.
describe('localStorage DAL commercialization fields', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('round-trips qualifications, MRL, end markets, sustainability and OKRs', async () => {
    window.localStorage.clear();
    const project: PrismProject = {
      ...clone(projectA),
      customerQualifications: [
        {
          id: 'cq-1',
          customer: 'Tier 1 film converter',
          stage: 'plant-trial',
          trials: [{ id: 'lt-1', date: '2026-03-02', grade: 'Grade A', result: 'pass', note: 'Met haze spec' }],
        },
      ],
      mrl: 6,
      scaleUpStage: 'first-production',
      endMarkets: ['packaging'],
      sustainability: ['recycled-content'],
      okrIds: ['okr-1'],
    };
    const portfolio: Portfolio = {
      ...clone(portfolioA),
      settings: {
        ...clone(portfolioA.settings),
        okrs: [{ id: 'okr-1', objective: 'Grow circular revenue', keyResults: ['Two recycled-content launches'] }],
      },
    };

    await localStorageDAL.projects.create(project);
    await localStorageDAL.portfolio.upsert(portfolio);

    expect(await localStorageDAL.projects.get(project.id)).toMatchObject({
      customerQualifications: project.customerQualifications,
      mrl: 6,
      scaleUpStage: 'first-production',
      endMarkets: ['packaging'],
      sustainability: ['recycled-content'],
      okrIds: ['okr-1'],
    });
    expect((await localStorageDAL.portfolio.get())?.settings.okrs).toEqual(portfolio.settings.okrs);
  });
});
describe('large team portfolio history', () => {
  const api = adapterFactories[2];
  let harness: AdapterHarness;
  beforeEach(async () => { harness = await api.create(); });
  afterEach(async () => { await harness.cleanup?.(); });

  it('copies a compressed browser portfolio over 2 MiB only into an empty team', async () => {
    const { dal } = harness;
    window.localStorage.clear();
    const first = portfolioA.snapshots![0]!;
    const items = Array.from({ length: 300 }, (_, i) => ({ ...first.items[0]!, id: 'project-' + i }));
    const snapshots = Array.from({ length: 12 }, (_, i) => ({ ...first, id: 'capture-' + i, items }));
    const portfolio = { ...portfolioA, snapshots };
    try {
      await localStorageDAL.portfolio.upsert(portfolio);
      expect(window.localStorage.getItem('prismos-prism-portfolio')).toContain('zlib:');
      await expect(dal.portfolio.upsert(portfolio)).rejects.toMatchObject({ status: 413 });
      expect(await migrateLocalStorageToDb(dal)).toMatchObject({ migrated: 1, failed: 0 });
      expect((await dal.portfolio.get())?.snapshots).toEqual(snapshots);
      // Another director can finish setup between the existence check and the copy.
      await expect(dal.portfolio.createFromBrowser!({ ...portfolioA, name: 'Replacement' })).rejects.toMatchObject({ status: 409 });
      expect((await dal.portfolio.overview!())?.snapshotIndex).toHaveLength(12);
      expect(await migrateLocalStorageToDb(dal)).toMatchObject({ migrated: 0, failed: 0 });
    } finally {
      window.localStorage.clear();
    }
  }, 30_000);

  it('saves 25 monthly captures of 300 projects, changes settings and restores a complete backup', async () => {
    const { dal } = harness;
    const { snapshots: seed, ...portfolio } = clone(portfolioA);
    const first = seed![0]!;
    const items = Array.from({ length: 300 }, (_, i) => ({ ...first.items[0]!, id: 'project-' + i }));
    const snapshots = Array.from({ length: 25 }, (_, i) => ({
      ...first, id: 'm-' + i, capturedAt: new Date(Date.UTC(2027, i, 1)).toISOString(), items,
    }));
    await dal.portfolio.upsert(portfolio);
    for (const add of snapshots) {
      portfolio.updatedAt = add.capturedAt;
      await dal.portfolio.changeHistory!(portfolio, { add });
    }
    const index = await dal.portfolio.overview!();
    expect(index?.snapshotIndex).toHaveLength(25);
    expect(JSON.stringify(index)).not.toContain('"items"');
    expect(await dal.portfolio.snapshot!(first.id)).toBeNull();
    expect(await dal.portfolio.snapshot!('m-0')).toEqual(snapshots[0]);
    expect(await dal.portfolio.snapshot!('m-24')).toEqual(snapshots[24]);
    const updated = { ...portfolio, name: 'Changed', updatedAt: '2030-01-01T00:00:00.000Z' };
    await dal.portfolio.upsert(updated);
    const backup = await dal.portfolio.get();
    expect(backup?.name).toBe(updated.name);
    expect(backup?.snapshots).toEqual(snapshots);
    const empty = { projects: [], ideas: [], scenarios: [], objectives: [], scorecards: [], gateReviews: [], postLaunchReviews: [] };
    await dal.replaceAll({ ...empty, portfolio });
    expect(await dal.portfolio.snapshot!('m-0')).toBeNull();
    await dal.replaceAll({ ...empty, portfolio: backup! });
    expect((await dal.portfolio.get())?.snapshots).toEqual(snapshots);
  }, 30_000);

  it('keeps snapshots and settings together on a conflict or rejected removal', async () => {
    const { dal } = harness;
    await dal.portfolio.upsert(clone(portfolioA));
    const stale = createApiDAL();
    const previous = await stale.portfolio.overview!();
    const { snapshots, ...settings } = portfolioA;
    const updated = { ...settings, updatedAt: '2027-01-01T00:00:00.000Z' };
    await dal.portfolio.upsert(updated);
    const remove = { remove: snapshots![0]!.id };
    await expect(stale.portfolio.changeHistory!(previous!, remove)).rejects.toMatchObject({ status: 409 });
    await expect(dal.portfolio.changeHistory!({ ...updated, name: 'Rejected' }, { remove: 'missing' })).rejects.toMatchObject({ status: 409 });
    expect(await dal.portfolio.get()).toMatchObject({ ...updated, snapshots });
    await dal.portfolio.changeHistory!({ ...updated, updatedAt: '2028-01-01T00:00:00.000Z' }, remove);
    expect((await dal.portfolio.get())?.snapshots).toEqual([]);
  });
});
