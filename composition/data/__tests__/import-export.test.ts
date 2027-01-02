/**
 * Unit tests for composition/data/import-export.ts
 *
 * Coverage targets:
 * - JSON roundtrip: export → import → identical payload
 * - Malformed JSON import returns null
 * - Invalid schema import returns null
 * - Empty arrays export and reimport cleanly
 */

import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { DATA_FORMAT } from '../data-format';
import { exportToJson, importFromJson, type ImportedData } from '../import-export';
import { readImportFile } from '../read-import-file';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { largePortfolio } from '@/composition/testing/fixtures/large-portfolio';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model';
import { calculatePs } from '@/modules/prism/model/prism-calculator';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { CustomerQualification } from '@/modules/projects/model';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { Objective, ScorecardRecord } from '@/modules/strategy/model';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import type { Scenario } from '@/modules/scenarios/model/scenario';

// ---------------------------------------------------------------------------
// Minimal fixture builders
// ---------------------------------------------------------------------------

function makeIdea(overrides: Partial<IdeaModel> = {}): IdeaModel {
  return {
    id: 'idea-1',
    title: 'Test Idea',
    description: 'A promising concept',
    submittedBy: 'Alice',
    submittedAt: '2025-01-01T00:00:00.000Z',
    status: 'submitted',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const objective: Objective = {
  id: 'okr-electrify',
  portfolioId: 'portfolio-1',
  title: 'Win in vehicle electrification',
  owner: 'VP Mobility',
  period: '2027',
  sortOrder: 0,
  keyResults: [{ id: 'okr-electrify-kr-1', title: 'Grades approved by Tier 1 suppliers', unit: 'grades', baseline: 0, target: 2, current: 1, dueDate: '2027-12-31' }],
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const scorecard: ScorecardRecord = {
  id: 'scorecard-1',
  projectId: 'proj-1',
  kind: 'vbs-2023',
  gateNumber: 3,
  raters: [{ id: 'gk-1', name: 'Ana Ruiz', role: 'gatekeeper', scores: { S1: 8, W1: 6 }, scoredAt: '2026-05-01T00:00:00.000Z' }],
  createdAt: '2026-05-01T00:00:00.000Z',
  updatedAt: '2026-05-01T00:00:00.000Z',
};

function makePortfolio(overrides: Partial<Portfolio> = {}): Portfolio {
  return {
    id: 'portfolio-1',
    name: 'Test Portfolio',
    description: 'A test portfolio',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    strategicBuckets: [
      { id: 'bucket-1', name: 'Incremental', targetAllocationPercent: 70 },
    ],
    settings: {
      defaultDiscountRate: 0.05,
      npviLookbackYears: 5,
      psModel: DEFAULT_PS_MODEL,
      strategicBuckets: [],
      gateTemplates: {
        '3': {
          mustMeet: ['Market research completed'],
          shouldMeet: ['Business case attractiveness'],
        },
      },
    },
    ...overrides,
  };
}

/** The parts since 1.0.0 that these older cases don't exercise. */
/** The data of a file that imports, or null for one that is refused. */
function imported(json: string): ImportedData | null {
  const result = importFromJson(json);
  return 'data' in result ? result.data : null;
}

/** Why a file is refused. */
function refusal(json: string): string | null {
  const result = importFromJson(json);
  return 'error' in result ? result.error : null;
}

const NOTHING_ELSE = {
  gateReviews: [],
  postLaunchReviews: [],
  scenarios: [],
  objectives: [],
  scorecards: [],
};

const gateReview: GateReviewRecord = {
  id: 'gr-1',
  projectId: 'proj-1',
  gateNumber: 3,
  reviewDate: '2026-04-10T00:00:00.000Z',
  attendees: [{ id: 'att-1', name: 'Alice', role: 'Director', signedOff: true }],
  deliverables: [{ id: 'del-1', label: 'Business case', required: true, complete: true }],
  mustMeet: [],
  shouldMeet: [],
  decision: 'go',
  rationale: 'Ready to proceed',
  supplyCheck: [
    { item: 'material-availability', answer: 'yes' },
    { item: 'regional-sourcing', answer: 'no', note: 'Single supplier in Asia' },
  ],
  ecoCheck: [{ item: 'impact-baseline', answer: 'no', note: 'No supplier data yet' }],
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const postLaunchReview: PostLaunchReview = {
  id: 'plr-1',
  projectId: 'proj-1',
  reviewType: 'final',
  actualRevenue12m: 1_200_000,
  projectedRevenue12m: 1_000_000,
  actualTotalCost: 450_000,
  projectedTotalCost: 400_000,
  actualLaunchDate: '2026-03-01',
  targetLaunchDate: '2026-02-15',
  metFinancialObjectives: true,
  lessonsLearned: 'Strong launch planning helped.',
  lessonTags: ['launch'],
  ecoCheck: [{ item: 'actual-impact', answer: 'yes' }],
  reviewedBy: 'Alice',
  reviewedAt: '2026-04-10T00:00:00.000Z',
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const scenario: Scenario = {
  id: 'scenario-1',
  name: 'Budget cut',
  includedProjectIds: ['proj-1'],
  optimizer: { budget: 4_539_999.99, method: 'exact' },
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

describe('envelope', () => {
  it('accepts the original 1.0.0 JSON import template', () => {
    const template = readFileSync('public/pippin-import-template.json', 'utf8');
    expect(imported(template)).toMatchObject({
      ...NOTHING_ELSE,
      projects: [{ name: 'Example Project', financials: { devCost: 800000, cashFlows: [{ year: 0, amount: 5000000 }] } }],
      ideas: [{ title: 'Example Idea' }],
    });
  });

  it('exports every part and imports it back unchanged', () => {
    const data = {
      projects: [makeProject({ okrIds: ['okr-circular'], keyResultIds: ['okr-circular-kr-1'] })],
      ideas: [makeIdea()],
      portfolio: makePortfolio(),
      gateReviews: [gateReview],
      postLaunchReviews: [postLaunchReview],
      scenarios: [scenario],
      objectives: [objective],
      scorecards: [scorecard],
    };

    const json = exportToJson(data);

    expect(JSON.parse(json)).toMatchObject({ _type: 'prismos-export', _version: DATA_FORMAT });
    expect(importFromJson(json)).toEqual({ data, exportedAt: JSON.parse(json).exportedAt, notes: [] });
  });

  it('still reads the analytics a file exported by an older version kept beside the portfolio', () => {
    const analytics = { portfolioRevenue: 250_000_000, gridlockThreshold: 12 };
    const exported: object = JSON.parse(exportToJson({ projects: [], ideas: [], portfolio: makePortfolio(), ...NOTHING_ELSE }));

    expect(imported(JSON.stringify({ ...exported, analytics }))?.analytics).toEqual(analytics);
  });

  it("turns a 1.1.0 file's settings OKRs into objectives, ids kept, and drops them from the settings", () => {
    const okrs = [{ id: 'okr-speed', objective: 'Qualify faster', keyResults: ['Median sample-to-first-order under 9 months'] }];
    const portfolio = makePortfolio();
    const json = JSON.stringify({
      _type: 'prismos-export',
      _version: '1.1.0',
      exportedAt: '2026-06-01T00:00:00.000Z',
      projects: [makeProject({ okrIds: ['okr-speed'] })],
      ideas: [],
      portfolio: { ...portfolio, settings: { ...portfolio.settings, okrs } },
      gateReviews: [],
      postLaunchReviews: [],
      scenarios: [],
    });

    const result = imported(json);

    expect(result?.objectives).toEqual([
      {
        id: 'okr-speed',
        portfolioId: 'portfolio-1',
        title: 'Qualify faster',
        owner: '',
        period: '',
        sortOrder: 0,
        keyResults: [{ id: 'okr-speed-kr-1', title: 'Median sample-to-first-order under 9 months', unit: '', baseline: null, target: null, current: null, dueDate: null }],
        createdAt: '2026-06-01T00:00:00.000Z',
        updatedAt: '2026-06-01T00:00:00.000Z',
      },
    ]);
    expect(result?.portfolio?.settings).not.toHaveProperty('okrs');
    expect(result?.projects[0]?.okrIds).toEqual(['okr-speed']);
  });

  it('imports a 1.0.0 file with the newer parts empty and no analytics', () => {
    const json = JSON.stringify({
      _type: 'prismos-export',
      _version: '1.0.0',
      exportedAt: '2026-01-01T00:00:00.000Z',
      projects: [makeProject()],
      ideas: [makeIdea()],
      portfolio: null,
    });

    const result = imported(json);

    expect(result).toEqual({
      projects: [makeProject()],
      ideas: [makeIdea()],
      portfolio: null,
      gateReviews: [],
      postLaunchReviews: [],
      scenarios: [],
      objectives: [],
      scorecards: [],
    });
    expect(result).not.toHaveProperty('analytics');
  });
});

describe('importFromJson: Ps model', () => {
  it('reads a Ps model named lookup without its table as the default table, not Ps 0', () => {
    const portfolio = makePortfolio();
    const json = JSON.stringify({
      _type: 'prismos-export',
      _version: '1.4.0',
      exportedAt: '2026-12-01T00:00:00.000Z',
      projects: [],
      ideas: [],
      portfolio: { ...portfolio, settings: { ...portfolio.settings, psModel: { type: 'lookup' } } },
      ...NOTHING_ELSE,
    });

    const psModel = imported(json)?.portfolio?.settings.psModel;

    expect(psModel).toEqual(DEFAULT_PS_MODEL);
    expect(psModel && calculatePs(74, psModel)).toBe(68);
  });
});

// ---------------------------------------------------------------------------
// JSON roundtrip
// ---------------------------------------------------------------------------

describe('exportToJson / importFromJson', () => {
  it('roundtrips projects, ideas, and portfolio with identical data', () => {
    const projects = [makeProject()];
    const ideas = [makeIdea()];
    const portfolio = makePortfolio();

    const json = exportToJson({ projects, ideas, portfolio, ...NOTHING_ELSE });
    const result = imported(json);

    expect(result).not.toBeNull();
    expect(result!.projects).toHaveLength(1);
    expect(result!.projects[0]!.id).toBe('proj-1');
    expect(result!.projects[0]!.financials.ecv).toBe(1112500);
    expect(result!.ideas).toHaveLength(1);
    expect(result!.ideas[0]!.id).toBe('idea-1');
    expect(result!.portfolio).not.toBeNull();
    expect(result!.portfolio!.id).toBe('portfolio-1');
  });

  it('roundtrips with null portfolio', () => {
    const json = exportToJson({ projects: [], ideas: [], portfolio: null, ...NOTHING_ELSE });
    const result = imported(json);

    expect(result).not.toBeNull();
    expect(result!.projects).toHaveLength(0);
    expect(result!.ideas).toHaveLength(0);
    expect(result!.portfolio).toBeNull();
  });

  it('roundtrips with empty arrays and real portfolio', () => {
    const portfolio = makePortfolio();
    const json = exportToJson({ projects: [], ideas: [], portfolio, ...NOTHING_ELSE });
    const result = imported(json);

    expect(result).not.toBeNull();
    expect(result!.projects).toEqual([]);
    expect(result!.ideas).toEqual([]);
    expect(result!.portfolio!.name).toBe('Test Portfolio');
  });

  it('roundtrips multiple projects preserving order', () => {
    const projects = [
      makeProject({ id: 'proj-1', name: 'Alpha' }),
      makeProject({ id: 'proj-2', name: 'Beta' }),
      makeProject({ id: 'proj-3', name: 'Gamma' }),
    ];
    const json = exportToJson({ projects, ideas: [], portfolio: null, ...NOTHING_ELSE });
    const result = imported(json);

    expect(result!.projects.map((p) => p.name)).toEqual(['Alpha', 'Beta', 'Gamma']);
  });

  it('produces valid JSON string', () => {
    const json = exportToJson({ projects: [makeProject()], ideas: [makeIdea()], portfolio: makePortfolio(), ...NOTHING_ELSE });
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it('output envelope contains _type and _version fields', () => {
    const json = exportToJson({ projects: [], ideas: [], portfolio: null, ...NOTHING_ELSE });
    const parsed = JSON.parse(json);
    expect(parsed._type).toBe('prismos-export');
    expect(typeof parsed._version).toBe('string');
    expect(typeof parsed.exportedAt).toBe('string');
  });

  it('preserves nested prismEvaluations inside projects', () => {
    const project = makeProject({
      prismEvaluations: [
        {
          id: 'eval-1',
          projectId: 'proj-1',
          name: 'Gate 3 Review',
          mode: 'individual',
          raters: [{ id: 'rater-1', name: 'Alice', type: 'human' }],
          raterScores: [],
          calculations: {
            mainScores: { PA: 7.5 },
            scoredCriteria: 7,
            totalScore: 62.3,
            ps: 54.1,
            psModel: 'lookup',
          },
          createdAt: '2025-01-10T00:00:00.000Z',
          updatedAt: '2025-01-10T00:00:00.000Z',
        },
      ],
    });
    const json = exportToJson({ projects: [project], ideas: [], portfolio: null, ...NOTHING_ELSE });
    const result = imported(json);

    expect(result!.projects[0]!.prismEvaluations).toHaveLength(1);
    expect(result!.projects[0]!.prismEvaluations[0]!.calculations.totalScore).toBe(62.3);
    expect(result!.projects[0]!.prismEvaluations[0]!.calculations.ps).toBe(54.1);
  });

  it("preserves a customer qualification's stage history", () => {
    const at = '2026-07-01T09:00:00.000Z';
    const customerQualifications: CustomerQualification[] = [
      {
        id: 'cq-1',
        customer: 'Film Extruder',
        stage: 'spec-approval',
        trials: [],
        stageHistory: [
          { stage: 'sample-request', skipped: false },
          { stage: 'lab-trial', at, skipped: true },
          { stage: 'plant-trial', at, skipped: true },
          { stage: 'spec-approval', at, skipped: false },
        ],
      },
    ];
    const json = exportToJson({ projects: [makeProject({ customerQualifications })], ideas: [], portfolio: null, ...NOTHING_ELSE });

    expect(imported(json)!.projects[0]!.customerQualifications).toEqual(customerQualifications);
  });

  it('turns gate decisions saved inside projects (in an older version) into gate reviews, once', () => {
    const legacyDecision = {
      id: 'gate-1',
      projectId: 'proj-1',
      gate: 3,
      date: '2025-01-05',
      decision: 'go',
      mustMeetCriteria: [{ criterion: 'Market research done', met: true }],
      shouldMeetCriteria: [{ criterion: 'Business case', score: 8 }],
      resourcesCommitted: true,
      committedFTEs: 2,
      committedBudget: 500000,
      notes: 'Strong gate review',
    };
    const envelope = JSON.parse(exportToJson({ projects: [makeProject()], ideas: [], portfolio: null, ...NOTHING_ELSE }));
    envelope.projects[0].gateDecisions = [legacyDecision];
    const result = imported(JSON.stringify(envelope))!;

    expect(result.projects[0]).not.toHaveProperty('gateDecisions');
    expect(result.gateReviews).toHaveLength(1);
    expect(result.gateReviews[0]).toMatchObject({
      id: 'gr-legacy-proj-1-gate-1',
      projectId: 'proj-1',
      gateNumber: 3,
      decision: 'go',
      rationale: 'Strong gate review',
      resourcesCommitted: true,
      committedFtes: 2,
    });

    // A file that already holds the converted review does not get it twice.
    envelope.gateReviews = result.gateReviews;
    expect(imported(JSON.stringify(envelope))!.gateReviews).toHaveLength(1);
  });

  it('keeps a requested gate review', () => {
    const projects = [makeProject({ gateReviewRequestedAt: '2026-12-10' })];
    const json = exportToJson({ projects, ideas: [], portfolio: null, ...NOTHING_ELSE });
    expect(imported(json)!.projects[0]?.gateReviewRequestedAt).toBe('2026-12-10');
  });

  it('keeps why a project was killed, and reads an older file that says nothing of it', () => {
    const projects = [makeProject({ id: 'sold', status: 'killed', killReason: 'licensed-out' }), makeProject({ id: 'old', status: 'killed' })];
    const after = { stage: 'development', gateNumber: 3, status: 'killed', killReason: 'market' } as const;
    const file = JSON.parse(exportToJson({ projects, ideas: [], portfolio: null, ...NOTHING_ELSE, gateReviews: [{ ...gateReview, projectId: 'sold', decision: 'kill', after }] }));

    const read = imported(JSON.stringify(file))!;
    expect(read.projects[0]?.killReason).toBe('licensed-out');
    // The project's reason was changed since: the review keeps what the meeting decided.
    expect(read.gateReviews[0]?.after).toEqual(after);

    delete file.projects[0].killReason;
    const older = imported(JSON.stringify({ ...file, _version: '1.5.0' }))!.projects;
    expect(older.map(({ status }) => status)).toEqual(['killed', 'killed']);
    for (const project of older) expect(project).not.toHaveProperty('killReason');
  });

  it('takes a killed project\'s kill date from archivedAt (in an older version), and drops archivedAt', () => {
    const projects = [
      makeProject({ id: 'killed-legacy', status: 'killed' }),
      makeProject({ id: 'killed-dated', status: 'killed', killedAt: '2025-03-01T00:00:00Z' }),
      makeProject({ id: 'completed-legacy', status: 'completed' }),
    ];
    const envelope = JSON.parse(exportToJson({ projects, ideas: [], portfolio: null, ...NOTHING_ELSE }));
    for (const project of envelope.projects) project.archivedAt = '2025-02-01T00:00:00Z';

    const [killedLegacy, killedDated, completedLegacy] = imported(JSON.stringify(envelope))!.projects;

    expect(killedLegacy).toMatchObject({ killedAt: '2025-02-01T00:00:00Z' });
    expect(killedDated).toMatchObject({ killedAt: '2025-03-01T00:00:00Z' });
    expect(completedLegacy).not.toHaveProperty('killedAt');
    for (const project of [killedLegacy, killedDated, completedLegacy]) expect(project).not.toHaveProperty('archivedAt');
  });

  it('reads a post-launch review saved by an older version as Final when its project is completed, else Initial', () => {
    const projects = [makeProject({ id: 'done', status: 'completed' }), makeProject({ id: 'open' })];
    const envelope = JSON.parse(exportToJson({ projects, ideas: [], portfolio: null, ...NOTHING_ELSE }));
    envelope.postLaunchReviews = ['done', 'open'].map((projectId) => ({
      id: `plr-${projectId}`,
      projectId,
      metFinancialObjectives: true,
      reviewedBy: 'R',
      reviewedAt: '2025-06-01',
      createdAt: '2025-06-01T00:00:00Z',
      updatedAt: '2025-06-01T00:00:00Z',
    }));

    expect(imported(JSON.stringify(envelope))!.postLaunchReviews.map((r) => r.reviewType)).toEqual(['final', 'initial']);
  });

  it('imports buckets saved with a color (in an older version) and drops the color', () => {
    const envelope = JSON.parse(exportToJson({ projects: [], ideas: [], portfolio: makePortfolio(), ...NOTHING_ELSE }));
    envelope.portfolio.strategicBuckets[0].color = '#6B7280';
    envelope.portfolio.settings.strategicBuckets = [
      { id: 'b1', name: 'Incremental', targetAllocationPercent: 100, color: '#2563EB' },
    ];

    const { portfolio } = imported(JSON.stringify(envelope))!;

    expect(portfolio?.strategicBuckets[0]).toEqual({ id: 'bucket-1', name: 'Incremental', targetAllocationPercent: 70 });
    expect(portfolio?.settings.strategicBuckets[0]).not.toHaveProperty('color');
  });

  it('rejects a file whose saved gate decisions do not parse', () => {
    const envelope = JSON.parse(exportToJson({ projects: [makeProject()], ideas: [], portfolio: null, ...NOTHING_ELSE }));
    envelope.projects[0].gateDecisions = [{ id: 'bad', gate: 9 }];
    expect(imported(JSON.stringify(envelope))).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Malformed / invalid input
// ---------------------------------------------------------------------------

describe('importFromJson — malformed input', () => {
  it('returns null for completely invalid JSON', () => {
    expect(imported('not json at all')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(imported('')).toBeNull();
  });

  it('returns null for valid JSON but wrong schema (missing _type)', () => {
    const badJson = JSON.stringify({ projects: [], ideas: [], portfolio: null });
    expect(imported(badJson)).toBeNull();
  });

  it('returns null for wrong _type value', () => {
    const badJson = JSON.stringify({
      _type: 'other-app-export',
      _version: '1.0.0',
      exportedAt: new Date().toISOString(),
      projects: [],
      ideas: [],
      portfolio: null,
    });
    expect(imported(badJson)).toBeNull();
  });

  it('returns null when projects array contains an invalid project', () => {
    const json = exportToJson({ projects: [makeProject()], ideas: [], portfolio: null, ...NOTHING_ELSE });
    // Corrupt the JSON by removing a required field
    const parsed = JSON.parse(json);
    delete parsed.projects[0].gateNumber;
    expect(imported(JSON.stringify(parsed))).toBeNull();
  });

  it('returns null for a plain JSON object (not an export envelope)', () => {
    expect(imported(JSON.stringify({ foo: 'bar' }))).toBeNull();
  });

  it('returns null for null JSON literal', () => {
    expect(imported('null')).toBeNull();
  });

  it('returns null for JSON array at root', () => {
    expect(imported('[]')).toBeNull();
  });
});

describe('importFromJson: why a file is refused', () => {
  const file = (change: (envelope: ReturnType<typeof JSON.parse>) => void) => {
    const envelope = JSON.parse(
      exportToJson({ projects: [makeProject({ name: 'First' }), makeProject({ id: 'proj-2', name: 'Second' })], ideas: [makeIdea()], portfolio: null, ...NOTHING_ELSE }),
    );
    change(envelope);
    return JSON.stringify(envelope);
  };

  it('names a file that is not an export', () => {
    expect(refusal('not json at all')).toBe('it is not a Pippin export.');
    expect(refusal(JSON.stringify({ foo: 'bar' }))).toBe('it is not a Pippin export.');
  });

  it.each(['', '2026-02-30T10:00:00Z'])('refuses an invalid backup timestamp %j', (value) => {
    expect(refusal(file((envelope) => { envelope.exportedAt = value; }))).toBe('exportedAt is not valid.');
  });

  it.each([
    ['gateReviews', '1.1.0'],
    ['postLaunchReviews', '1.1.0'],
    ['scenarios', '1.1.0'],
    ['objectives', '1.2.0'],
    ['scorecards', '1.4.0'],
  ])('refuses a missing %s list from format %s onwards', (field, version) => {
    for (const format of [version, DATA_FORMAT]) {
      const json = file((envelope) => {
        envelope._version = format;
        delete envelope[field];
      });
      expect(refusal(json)).toBe(`it is missing ${field}.`);
    }
  });

  it('keeps objectives and fills in scorecards for a file from before scorecards', () => {
    const json = file((envelope) => {
      envelope._version = '1.3.9';
      envelope.objectives = [objective];
      delete envelope.scorecards;
    });
    expect(imported(json)).toMatchObject({ objectives: [objective], scorecards: [] });
  });

  it('refuses a file from a newer version, whose new parts this one would drop', () => {
    for (const version of ['99.0.0', '1.15.0', '2.0.0']) {
      expect(refusal(file((envelope) => { envelope._version = version; }))).toBe(
        `it comes from a newer version of Pippin (export format ${version}). Reload this page to update, then try again.`,
      );
    }
    for (const version of [DATA_FORMAT, '1.9.0', '1.7.9', '1.6.0', '1.0.0']) {
      expect(refusal(file((envelope) => { envelope._version = version; }))).toBeNull();
    }
  });

  it('names the record and the field that is not valid', () => {
    expect(refusal(file((envelope) => { envelope.projects[1].trl = 12; }))).toBe('project “Second”: trl is not valid.');
    expect(refusal(file((envelope) => { envelope.projects[0].gateDecisions = [{ id: 'bad', gate: 9 }]; }))).toMatch(/^project “First”: gateDecisions\./);
    expect(refusal(file((envelope) => { envelope.ideas[0].status = 'odd'; envelope.projects[0].stage = 'odd'; }))).toBe(
      'project “First”: stage is not valid (and 1 more).',
    );
    expect(refusal(file((envelope) => { envelope.projects = 'none'; }))).toBe('projects is not valid.');
  });

  it.each([
    ['createdAt', 'yesterday'],
    ['updatedAt', ''],
    ['nextGateDate', '2026-13-45'],
    ['killedAt', 'Dec 24'],
  ])('a project whose %s is %j is refused, named', (field, value) => {
    expect(refusal(file((envelope) => { envelope.projects[1][field] = value; }))).toBe(`project “Second”: ${field} is not a date.`);
  });

  it('checks the dates of every kind of record, inside it too', () => {
    expect(refusal(file((envelope) => { envelope.ideas[0].submittedAt = 'soon'; }))).toBe(`idea “${makeIdea().title}”: submittedAt is not a date.`);
    expect(refusal(file((envelope) => { envelope.projects[0].projectedGateDates = { 4: 'spring' }; }))).toBe(
      'project “First”: projectedGateDates.4 is not a date.',
    );
    // An optional date left blank is one that is not set.
    expect(refusal(file((envelope) => { envelope.projects[0].nextGateDate = ''; }))).toBeNull();
  });

  it.each([
    ['projects', (envelope) => { envelope.projects[1].id = envelope.projects[0].id; }, /^project “Second” has the id of another one, .+\.$/],
    ['ideas', (envelope) => { envelope.ideas.push({ ...envelope.ideas[0], title: 'Twin' }); }, /^idea “Twin” has the id of another one, .+\.$/],
    ['projects', (envelope) => { envelope.projects[0].id = ' '; }, /^project “First” has no id\.$/],
  ] as [string, (envelope: ReturnType<typeof JSON.parse>) => void, RegExp][])('refuses %s whose ids no list can hold, named', (_kind, change, message) => {
    expect(refusal(file(change))).toMatch(message);
  });

  // An older version deleted a project and left its reviews, and its own backup holds them.
  it('leaves out what belongs to no project in the file, and says how many', () => {
    const json = file((envelope) => {
      const id = envelope.projects[0].id;
      envelope.gateReviews = [{ ...gateReview, projectId: id }, { ...gateReview, id: 'gr-2', projectId: 'deleted' }];
      envelope.scorecards = [{ ...scorecard, projectId: 'deleted' }];
      envelope.scenarios = [{ ...scenario, includedProjectIds: [id, 'deleted'] }];
    });
    const result = importFromJson(json);
    if ('error' in result) throw new Error(result.error);

    expect(result.data.gateReviews.map((review) => review.id)).toEqual(['gr-1']);
    expect(result.data.scorecards).toEqual([]);
    expect(result.data.scenarios[0]?.includedProjectIds).toHaveLength(1);
    expect(result.notes).toEqual(['2 reviews and scorecards are left out: their projects are not in the file.']);
  });

  it('keeps the objectives a file holds when its settings still carry older OKRs', () => {
    const [materials] = DEMO_SETS;
    const json = file((envelope) => {
      envelope.objectives = [materials.objectives[0]];
      envelope.portfolio = makePortfolio();
      envelope.portfolio.settings.okrs = [{ id: 'okr-old', objective: 'An older goal', keyResults: [] }];
    });

    expect(imported(json)?.objectives.map((objective) => objective.id)).toEqual([materials.objectives[0]!.id]);
  });
});

describe('a backup of a large portfolio', () => {
  it('100 fully documented projects export, pass the size limit and import the same', async () => {
    const data = largePortfolio(100);
    const json = exportToJson(data);

    expect(json.length).toBeGreaterThan(3_000_000);
    const read = await readImportFile(new File([json], 'pippin-export.json'), 'json');

    if ('error' in read) throw new Error(read.error);
    expect(imported(read.text)).toEqual(data);
  });
});
