/**
 * Authorization matrix for all DAL API routes.
 *
 * Each route/method combination is tested against every role (director,
 * evaluator, viewer) and an unauthenticated caller (anon). The expected HTTP
 * status codes are derived directly from platform/auth/permissions.ts:
 *
 *   director  – all permissions
 *   evaluator – view:all, run:prism, submit:ideas, export:reports
 *   viewer    – view:all, submit:ideas, export:reports
 *
 * Reads (GET) require only authentication → all three roles: 200, anon: 401.
 * Mutations check a specific permission → roles without that permission: 403.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '@/platform/auth/auth-user';
import type { UserRole } from '@/platform/auth/permissions';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';

// ---------------------------------------------------------------------------
// Hoist the auth mock so the mock factory can reference it.
// ---------------------------------------------------------------------------
const { mockGetAuthenticatedUser } = vi.hoisted(() => ({
  mockGetAuthenticatedUser: vi.fn(),
}));

vi.mock('@/platform/auth/auth-session', () => ({
  getAuthenticatedUser: mockGetAuthenticatedUser,
}));

vi.mock('@/db/client', () => ({
  getDb: vi.fn(() => ({})),
  getDbClient: () => null,
}));

vi.mock('@/db/audit-history', () => ({ auditHistory: async () => ({ entries: [], next: null }) }));

// Invites run on the database; stubbed so status codes come from auth checks alone.
vi.mock('@/platform/auth/invites', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/platform/auth/invites')>()),
  createInvite: vi.fn().mockResolvedValue({ id: 'inv1', token: 't', role: 'evaluator', expiresAt: 0, createdAt: 0 }),
  listOpenInvites: vi.fn().mockResolvedValue([]),
  revokeInvite: vi.fn().mockResolvedValue(true),
}));

// API tokens too.
vi.mock('@/platform/auth/api-tokens', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/platform/auth/api-tokens')>()),
  createApiToken: vi.fn().mockResolvedValue({ id: 't1', name: 'Reports', token: 't', expiresAt: 0, createdAt: 0 }),
  listApiTokens: vi.fn().mockResolvedValue([]),
  revokeApiToken: vi.fn().mockResolvedValue(true),
}));

// So is what agents changed: which role may undo what is in app/api/v1/__tests__/agent-writes.test.ts.
vi.mock('@/composition/public-api/undo-change', () => ({
  listChanges: vi.fn().mockResolvedValue({ changes: [], older: false }),
  undoChange: vi.fn().mockResolvedValue({ kept: [] }),
}));

// Members too.
vi.mock('@/platform/auth/members', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/platform/auth/members')>()),
  listMembers: vi.fn().mockResolvedValue([]),
  setMemberRole: vi.fn().mockResolvedValue('done'),
  removeMember: vi.fn().mockResolvedValue('done'),
  createPasswordLink: vi.fn().mockResolvedValue({ token: 't', expiresAt: 0 }),
  turnOffTwoFactor: vi.fn().mockResolvedValue('done'),
}));

// Minimal DAL stub – every method succeeds with an empty/stub value so
// status codes come from auth checks alone, not from DAL errors.
vi.mock('@/composition/data/dal-server', () => ({
  createDrizzleDAL: vi.fn(() => ({
    unreadRecords: () => 0,
    projects: {
      list: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 'p1' }),
      get: vi.fn().mockResolvedValue({ id: 'p1' }),
      save: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      saveTogether: vi.fn().mockResolvedValue(undefined),
      discuss: vi.fn().mockResolvedValue(undefined),
    },
    ideas: {
      list: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 'i1' }),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    },
    gateReviews: {
      listByProject: vi.fn().mockResolvedValue([{ id: 'gr1', createdAt: '2026-01-01T00:00:00.000Z' }]),
      get: vi.fn().mockResolvedValue({ ...DEMO_GATE_REVIEWS[0]!, id: 'gr1' }),
      create: vi.fn().mockResolvedValue({ id: 'gr1' }),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    },
    scenarios: {
      list: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 's1' }),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    },
    postLaunchReviews: {
      listByProject: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 'pl1' }),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    },
    objectives: {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue({ id: 'o1' }),
      create: vi.fn().mockResolvedValue({ id: 'o1' }),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    },
    scorecards: {
      list: vi.fn().mockResolvedValue([]),
      listByProject: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue({ id: 's1' }),
      create: vi.fn().mockResolvedValue({ id: 's1' }),
      update: vi.fn().mockResolvedValue(undefined),
      saveOwn: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    },
    portfolio: {
      get: vi.fn().mockResolvedValue({}),
      upsert: vi.fn().mockResolvedValue(undefined),
    },
    settings: {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue(undefined),
    },
    replaceAll: vi.fn().mockResolvedValue(undefined),
    versions: vi.fn().mockResolvedValue({}),
  })),
}));

// ---------------------------------------------------------------------------
// Route handler imports (after mocks are declared).
// ---------------------------------------------------------------------------
import { GET as projectsGET, POST as projectsPOST } from '@/app/api/dal/projects/route';
import { POST as projectsBatchPOST } from '@/app/api/dal/projects/batch/route';
import {
  GET as projectByIdGET,
  PATCH as projectByIdPATCH,
  DELETE as projectByIdDELETE,
} from '@/app/api/dal/projects/[id]/route';
import { GET as ideasGET, POST as ideasPOST } from '@/app/api/dal/ideas/route';
import {
  PATCH as ideaByIdPATCH,
  DELETE as ideaByIdDELETE,
} from '@/app/api/dal/ideas/[id]/route';
import {
  GET as gateReviewsGET,
  POST as gateReviewsPOST,
} from '@/app/api/dal/gate-reviews/route';
import {
  PATCH as gateReviewByIdPATCH,
  DELETE as gateReviewByIdDELETE,
} from '@/app/api/dal/gate-reviews/[id]/route';
import {
  GET as scenariosGET,
  POST as scenariosPOST,
} from '@/app/api/dal/scenarios/route';
import {
  PATCH as scenarioByIdPATCH,
  DELETE as scenarioByIdDELETE,
} from '@/app/api/dal/scenarios/[id]/route';
import {
  GET as postLaunchReviewsGET,
  POST as postLaunchReviewsPOST,
} from '@/app/api/dal/post-launch-reviews/route';
import {
  PATCH as postLaunchReviewByIdPATCH,
  DELETE as postLaunchReviewByIdDELETE,
} from '@/app/api/dal/post-launch-reviews/[id]/route';
import {
  GET as portfolioGET,
  PUT as portfolioPUT,
} from '@/app/api/dal/portfolio/route';
import { GET as objectivesGET, POST as objectivesPOST } from '@/app/api/dal/objectives/route';
import {
  GET as objectiveByIdGET,
  PATCH as objectiveByIdPATCH,
  DELETE as objectiveByIdDELETE,
} from '@/app/api/dal/objectives/[id]/route';
import { GET as scorecardsGET, POST as scorecardsPOST } from '@/app/api/dal/scorecards/route';
import {
  GET as scorecardByIdGET,
  PATCH as scorecardByIdPATCH,
  DELETE as scorecardByIdDELETE,
} from '@/app/api/dal/scorecards/[id]/route';
import {
  GET as invitesGET,
  POST as invitesPOST,
} from '@/app/api/dal/invites/route';
import { DELETE as inviteByIdDELETE } from '@/app/api/dal/invites/[id]/route';
import { GET as auditGET } from '@/app/api/dal/audit/route';
import { GET as apiTokensGET, POST as apiTokensPOST } from '@/app/api/dal/api-tokens/route';
import { DELETE as apiTokenByIdDELETE } from '@/app/api/dal/api-tokens/[id]/route';
import { GET as agentChangesGET } from '@/app/api/dal/agent-changes/route';
import { POST as undoChangePOST } from '@/app/api/dal/agent-changes/[id]/undo/route';
import { GET as membersGET } from '@/app/api/dal/members/route';
import { DELETE as memberByIdDELETE, PATCH as memberByIdPATCH } from '@/app/api/dal/members/[id]/route';
import { POST as passwordLinkPOST } from '@/app/api/dal/members/[id]/password-link/route';
import { DELETE as twoFactorDELETE } from '@/app/api/dal/members/[id]/two-factor/route';
import {
  GET as settingsGET,
  PUT as settingsPUT,
} from '@/app/api/dal/settings/route';
import { POST as replaceAllPOST } from '@/app/api/dal/replace-all/route';
import { GET as versionsGET } from '@/app/api/dal/versions/route';
import { DEMO_GATE_REVIEWS, DEMO_IDEAS, DEMO_PORTFOLIO, DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
type AnonOrRole = UserRole | 'anon';

const USERS: Record<AnonOrRole, AuthenticatedUser | null> = {
  director: { userId: 'dir-1', name: 'Director', role: 'director' },
  evaluator: { userId: 'eval-1', name: 'Evaluator', role: 'evaluator' },
  viewer: { userId: 'view-1', name: 'Viewer', role: 'viewer' },
  anon: null,
};

type Expected = Record<AnonOrRole, number>;
type RouteContext = { params: Promise<{ id: string }> };
type RouteHandler =
  | ((req: Request) => Promise<Response>)
  | ((req: Request, ctx: RouteContext) => Promise<Response>);

type RouteCase = {
  label: string;
  handler: RouteHandler;
  buildReq: () => Request;
  // second argument for [id] route handlers
  ctx?: RouteContext;
  expected: Expected;
};

/** A record the objectives routes accept, so a director's call reaches the DAL. */
const OBJECTIVE = {
  id: 'o1', portfolioId: 'p1', title: 'Grow circular sales', owner: '', period: '2027', sortOrder: 0,
  keyResults: [], createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
};

/** A record the scorecards routes accept, so a call that has the permission reaches the DAL. */
const SCORECARD = {
  id: 's1', projectId: 'p1', kind: 'vbs-2023', gateNumber: 3,
  raters: [{ id: 'r1', name: 'Ana Ruiz', role: 'gatekeeper', scores: { S1: 8 }, scoredAt: '2026-12-01T00:00:00.000Z' }],
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
};

// Records the other write routes accept (every body is parsed), so a call that has the permission reaches the DAL.
const PROJECT = makeProject();
const IDEA = DEMO_IDEAS[0]!;
const GATE_REVIEW = DEMO_GATE_REVIEWS[0]!;
const POST_LAUNCH_REVIEW = {
  id: 'r1', projectId: 'p1', reviewType: 'final', metFinancialObjectives: true, reviewedBy: 'Ana Ruiz',
  reviewedAt: '2026-12-01T00:00:00.000Z', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
};
const SCENARIO = { id: 's1', name: 'Scenario A', includedProjectIds: [], createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };

function makeCtx(id = 'test-id') {
  return { params: Promise.resolve({ id }) };
}

function json(body: unknown = {}) {
  return JSON.stringify(body);
}

// ---------------------------------------------------------------------------
// Matrix definition
// ---------------------------------------------------------------------------
const MATRIX: RouteCase[] = [
  // ── projects ──────────────────────────────────────────────────────────────
  {
    label: 'GET /projects',
    handler: projectsGET,
    buildReq: () => new Request('http://localhost/api/dal/projects'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'POST /projects  (requires edit:projects)',
    handler: projectsPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/projects', {
        method: 'POST',
        body: json(PROJECT),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'POST /projects/batch  (requires edit:projects)',
    handler: projectsBatchPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/projects/batch', {
        method: 'POST',
        body: json([{ id: PROJECT.id, base: null, project: PROJECT }]),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'GET /projects/[id]',
    handler: projectByIdGET,
    buildReq: () => new Request('http://localhost/api/dal/projects/p1'),
    ctx: makeCtx('p1'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    // An evaluator saves their own PRISM scores this way; the DAL's save decides what else is refused (own-scores.test.ts).
    label: 'PATCH /projects/[id]  (requires run:prism)',
    handler: projectByIdPATCH,
    buildReq: () =>
      new Request('http://localhost/api/dal/projects/p1', {
        method: 'PATCH',
        body: json({ ...PROJECT, id: 'p1' }),
        headers: { 'Content-Type': 'application/json', 'x-base-version': PROJECT.updatedAt },
      }),
    ctx: makeCtx('p1'),
    expected: { director: 200, evaluator: 200, viewer: 403, anon: 401 },
  },
  {
    label: 'PATCH /projects/[id]?discussion',
    handler: projectByIdPATCH,
    buildReq: () => new Request('http://localhost/api/dal/projects/p1?discussion', {
      method: 'PATCH',
      body: json({ id: 'c1', gate: 4, after: null, at: PROJECT.updatedAt,
        author: { id: 'u1', name: 'Eli' }, action: { kind: 'comment', text: 'Check the sample' } }),
      headers: { 'Content-Type': 'application/json', 'x-base-version': PROJECT.updatedAt },
    }),
    ctx: makeCtx('p1'),
    expected: { director: 200, evaluator: 200, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /projects/[id]  (requires edit:projects)',
    handler: projectByIdDELETE,
    buildReq: () =>
      new Request('http://localhost/api/dal/projects/p1', { method: 'DELETE' }),
    ctx: makeCtx('p1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── ideas ─────────────────────────────────────────────────────────────────
  {
    label: 'GET /ideas',
    handler: ideasGET,
    buildReq: () => new Request('http://localhost/api/dal/ideas'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    // viewer has submit:ideas → all authenticated roles are allowed
    label: 'POST /ideas  (requires submit:ideas)',
    handler: ideasPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/ideas', {
        method: 'POST',
        body: json(IDEA),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 201, viewer: 201, anon: 401 },
  },
  {
    label: 'PATCH /ideas/[id]  (requires manage:ideas)',
    handler: ideaByIdPATCH,
    buildReq: () =>
      new Request('http://localhost/api/dal/ideas/i1', {
        method: 'PATCH',
        body: json({ ...IDEA, id: 'i1' }),
        headers: { 'Content-Type': 'application/json', 'x-base-version': IDEA.updatedAt },
      }),
    ctx: makeCtx('i1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /ideas/[id]  (requires manage:ideas)',
    handler: ideaByIdDELETE,
    buildReq: () =>
      new Request('http://localhost/api/dal/ideas/i1', { method: 'DELETE' }),
    ctx: makeCtx('i1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── gate-reviews ──────────────────────────────────────────────────────────
  {
    label: 'GET /gate-reviews',
    handler: gateReviewsGET,
    buildReq: () =>
      new Request('http://localhost/api/dal/gate-reviews?projectId=p1'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    // A gate review is a decision that moves the project: only edit:projects records one.
    label: 'POST /gate-reviews  (requires edit:projects)',
    handler: gateReviewsPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/gate-reviews', {
        method: 'POST',
        body: json(GATE_REVIEW),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'PATCH /gate-reviews/[id]  (requires edit:projects)',
    handler: gateReviewByIdPATCH,
    buildReq: () =>
      new Request('http://localhost/api/dal/gate-reviews/gr1', {
        method: 'PATCH',
        body: json({ ...GATE_REVIEW, id: 'gr1' }),
        headers: { 'Content-Type': 'application/json', 'x-base-version': GATE_REVIEW.updatedAt },
      }),
    ctx: makeCtx('gr1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /gate-reviews/[id]  (requires edit:projects)',
    handler: gateReviewByIdDELETE,
    buildReq: () =>
      new Request('http://localhost/api/dal/gate-reviews/gr1', {
        method: 'DELETE',
      }),
    ctx: makeCtx('gr1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── scenarios ─────────────────────────────────────────────────────────────
  {
    label: 'GET /scenarios',
    handler: scenariosGET,
    buildReq: () => new Request('http://localhost/api/dal/scenarios'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'POST /scenarios  (requires edit:projects)',
    handler: scenariosPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/scenarios', {
        method: 'POST',
        body: json(SCENARIO),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'PATCH /scenarios/[id]  (requires edit:projects)',
    handler: scenarioByIdPATCH,
    buildReq: () =>
      new Request('http://localhost/api/dal/scenarios/s1', {
        method: 'PATCH',
        body: json(SCENARIO),
        headers: { 'Content-Type': 'application/json', 'x-base-version': SCENARIO.updatedAt },
      }),
    ctx: makeCtx('s1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /scenarios/[id]  (requires edit:projects)',
    handler: scenarioByIdDELETE,
    buildReq: () =>
      new Request('http://localhost/api/dal/scenarios/s1', {
        method: 'DELETE',
      }),
    ctx: makeCtx('s1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── post-launch-reviews ───────────────────────────────────────────────────
  {
    label: 'GET /post-launch-reviews',
    handler: postLaunchReviewsGET,
    buildReq: () =>
      new Request(
        'http://localhost/api/dal/post-launch-reviews?projectId=p1',
      ),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'POST /post-launch-reviews  (requires edit:projects)',
    handler: postLaunchReviewsPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/post-launch-reviews', {
        method: 'POST',
        body: json(POST_LAUNCH_REVIEW),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'PATCH /post-launch-reviews/[id]  (requires edit:projects)',
    handler: postLaunchReviewByIdPATCH,
    buildReq: () =>
      new Request('http://localhost/api/dal/post-launch-reviews/pl1', {
        method: 'PATCH',
        body: json({ ...POST_LAUNCH_REVIEW, id: 'pl1' }),
        headers: { 'Content-Type': 'application/json', 'x-base-version': POST_LAUNCH_REVIEW.updatedAt },
      }),
    ctx: makeCtx('pl1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /post-launch-reviews/[id]  (requires edit:projects)',
    handler: postLaunchReviewByIdDELETE,
    buildReq: () =>
      new Request('http://localhost/api/dal/post-launch-reviews/pl1', {
        method: 'DELETE',
      }),
    ctx: makeCtx('pl1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── portfolio ─────────────────────────────────────────────────────────────
  {
    label: 'GET /portfolio',
    handler: portfolioGET,
    buildReq: () => new Request('http://localhost/api/dal/portfolio'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'PUT /portfolio  (requires edit:portfolio-config)',
    handler: portfolioPUT,
    buildReq: () =>
      new Request('http://localhost/api/dal/portfolio', {
        method: 'PUT',
        body: json(DEMO_PORTFOLIO),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── objectives ────────────────────────────────────────────────────────────
  {
    label: 'GET /objectives',
    handler: objectivesGET,
    buildReq: () => new Request('http://localhost/api/dal/objectives'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'POST /objectives  (requires edit:portfolio-config)',
    handler: objectivesPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/objectives', {
        method: 'POST',
        body: json(OBJECTIVE),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'GET /objectives/[id]',
    handler: objectiveByIdGET,
    buildReq: () => new Request('http://localhost/api/dal/objectives/o1'),
    ctx: makeCtx('o1'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'PATCH /objectives/[id]  (requires edit:portfolio-config)',
    handler: objectiveByIdPATCH,
    buildReq: () =>
      new Request('http://localhost/api/dal/objectives/o1', {
        method: 'PATCH',
        body: json(OBJECTIVE),
        headers: { 'Content-Type': 'application/json', 'x-base-version': OBJECTIVE.updatedAt },
      }),
    ctx: makeCtx('o1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /objectives/[id]  (requires edit:portfolio-config)',
    handler: objectiveByIdDELETE,
    buildReq: () => new Request('http://localhost/api/dal/objectives/o1', { method: 'DELETE' }),
    ctx: makeCtx('o1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── scorecards ────────────────────────────────────────────────────────────
  {
    label: 'GET /scorecards',
    handler: scorecardsGET,
    buildReq: () => new Request('http://localhost/api/dal/scorecards?projectId=p1'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'POST /scorecards  (requires run:prism)',
    handler: scorecardsPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/scorecards', {
        method: 'POST',
        body: json(SCORECARD),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 201, viewer: 403, anon: 401 },
  },
  {
    label: 'GET /scorecards/[id]',
    handler: scorecardByIdGET,
    buildReq: () => new Request('http://localhost/api/dal/scorecards/s1'),
    ctx: makeCtx('s1'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'PATCH /scorecards/[id]  (requires run:prism)',
    handler: scorecardByIdPATCH,
    buildReq: () =>
      new Request('http://localhost/api/dal/scorecards/s1', {
        method: 'PATCH',
        body: json(SCORECARD),
        headers: { 'Content-Type': 'application/json', 'x-base-version': SCORECARD.updatedAt },
      }),
    ctx: makeCtx('s1'),
    expected: { director: 200, evaluator: 200, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /scorecards/[id]  (requires edit:projects)',
    handler: scorecardByIdDELETE,
    buildReq: () => new Request('http://localhost/api/dal/scorecards/s1', { method: 'DELETE' }),
    ctx: makeCtx('s1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  {
    label: 'GET /audit  (director only)',
    handler: auditGET,
    buildReq: () => new Request('http://localhost/api/dal/audit'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  // ── invites ───────────────────────────────────────────────────────────────
  {
    label: 'GET /invites  (director only)',
    handler: invitesGET,
    buildReq: () => new Request('http://localhost/api/dal/invites'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'POST /invites  (director only)',
    handler: invitesPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/invites', {
        method: 'POST',
        body: json({ role: 'evaluator' }),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /invites/[id]  (director only)',
    handler: inviteByIdDELETE,
    buildReq: () => new Request('http://localhost/api/dal/invites/inv1', { method: 'DELETE' }),
    ctx: makeCtx('inv1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── API tokens: every member has their own ───────────────────────────────
  {
    label: 'GET /agent-changes  (all authenticated)',
    handler: agentChangesGET,
    buildReq: () => new Request('http://localhost/api/dal/agent-changes'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'POST /agent-changes/[id]/undo  (what undoing that change by hand requires)',
    handler: undoChangePOST,
    buildReq: () => new Request('http://localhost/api/dal/agent-changes/c1/undo', { method: 'POST' }),
    ctx: makeCtx('c1'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'GET /api-tokens  (all authenticated)',
    handler: apiTokensGET,
    buildReq: () => new Request('http://localhost/api/dal/api-tokens'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'POST /api-tokens  (all authenticated)',
    handler: apiTokensPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/api-tokens', {
        method: 'POST',
        body: json({ name: 'Reports', days: 30 }),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 201, evaluator: 201, viewer: 201, anon: 401 },
  },
  {
    label: 'DELETE /api-tokens/[id]  (all authenticated)',
    handler: apiTokenByIdDELETE,
    buildReq: () => new Request('http://localhost/api/dal/api-tokens/t1', { method: 'DELETE' }),
    ctx: makeCtx('t1'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },

  // ── members ────────────────────────────────────────────────────────
  {
    label: 'GET /members?reviewers',
    handler: membersGET,
    buildReq: () => new Request('http://localhost/api/dal/members?reviewers'),
    expected: { director: 200, evaluator: 200, viewer: 403, anon: 401 },
  },
  {
    label: 'GET /members  (director only)',
    handler: membersGET,
    buildReq: () => new Request('http://localhost/api/dal/members'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'PATCH /members/[id]  (director only)',
    handler: memberByIdPATCH,
    buildReq: () =>
      new Request('http://localhost/api/dal/members/m1', {
        method: 'PATCH',
        body: json({ role: 'viewer' }),
        headers: { 'Content-Type': 'application/json' },
      }),
    ctx: makeCtx('m1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /members/[id]  (director only)',
    handler: memberByIdDELETE,
    buildReq: () => new Request('http://localhost/api/dal/members/m1', { method: 'DELETE' }),
    ctx: makeCtx('m1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  {
    label: 'POST /members/[id]/password-link  (director only)',
    handler: passwordLinkPOST,
    buildReq: () => new Request('http://localhost/api/dal/members/m1/password-link', { method: 'POST' }),
    ctx: makeCtx('m1'),
    expected: { director: 201, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'DELETE /members/[id]/two-factor  (director only)',
    handler: twoFactorDELETE,
    buildReq: () => new Request('http://localhost/api/dal/members/m1/two-factor', { method: 'DELETE' }),
    ctx: makeCtx('m1'),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── replace-all ───────────────────────────────────────────────────────────
  {
    label: 'POST /replace-all  (director only)',
    handler: replaceAllPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/replace-all', {
        method: 'POST',
        body: json({
          projects: DEMO_PROJECTS,
          ideas: DEMO_IDEAS,
          portfolio: DEMO_PORTFOLIO,
          gateReviews: [],
          postLaunchReviews: [],
          scenarios: [],
        }),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'POST /replace-all  (invalid snapshot → 400)',
    handler: replaceAllPOST,
    buildReq: () =>
      new Request('http://localhost/api/dal/replace-all', {
        method: 'POST',
        body: json({ projects: [{ id: 42 }] }),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 400, evaluator: 403, viewer: 403, anon: 401 },
  },

  // ── versions ──────────────────────────────────────────────────────────────
  {
    label: 'GET /versions',
    handler: versionsGET,
    buildReq: () => new Request('http://localhost/api/dal/versions'),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },

  // ── settings ──────────────────────────────────────────────────────────────
  {
    label: 'GET /settings?key=prismos-migration-done  (allowlisted key)',
    handler: settingsGET,
    buildReq: () =>
      new Request(
        'http://localhost/api/dal/settings?key=prismos-migration-done',
      ),
    expected: { director: 200, evaluator: 200, viewer: 200, anon: 401 },
  },
  {
    label: 'GET /settings?key=arbitrary-key  (non-allowlisted → 403)',
    handler: settingsGET,
    buildReq: () =>
      new Request('http://localhost/api/dal/settings?key=arbitrary-key'),
    expected: { director: 403, evaluator: 403, viewer: 403, anon: 401 },
  },
  {
    label: 'PUT /settings  (requires manage:settings)',
    handler: settingsPUT,
    buildReq: () =>
      new Request('http://localhost/api/dal/settings', {
        method: 'PUT',
        body: json({ key: 'prismos-migration-done', value: true }),
        headers: { 'Content-Type': 'application/json' },
      }),
    expected: { director: 200, evaluator: 403, viewer: 403, anon: 401 },
  },
];

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
const ROLES: AnonOrRole[] = ['director', 'evaluator', 'viewer', 'anon'];

describe('DAL API authorization matrix', () => {
  beforeEach(() => {
    mockGetAuthenticatedUser.mockReset();
  });

  it('covers every DAL route, so none answers without its role check under test', () => {
    const root = path.join(process.cwd(), 'app/api/dal');
    const routes = fs
      .readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => path.basename(file) === 'route.ts')
      .map((file) => '/' + path.dirname(file).split(path.sep).join('/'));
    const covered = new Set(MATRIX.map(({ label }) => label.split(' ')[1]!.split('?')[0]));
    expect(routes.filter((route) => !covered.has(route))).toEqual([]);
  });

  for (const { label, handler, buildReq, ctx, expected } of MATRIX) {
    describe(label, () => {
      for (const role of ROLES) {
        it(`${role} → HTTP ${expected[role]}`, async () => {
          mockGetAuthenticatedUser.mockResolvedValue(USERS[role]);

          const req = buildReq();
          const response = ctx
            ? await (handler as (req: Request, ctx: RouteContext) => Promise<Response>)(req, ctx)
            : await (handler as (req: Request) => Promise<Response>)(req);

          expect(response.status).toBe(expected[role]);
        });
      }
    });
  }
});
