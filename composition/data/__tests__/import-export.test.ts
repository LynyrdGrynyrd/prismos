/**
 * Unit tests for composition/data/import-export.ts
 *
 * Coverage targets:
 * - JSON roundtrip: export → import → identical payload
 * - CSV format: header row present, values correct, comma-quoting works
 * - Malformed JSON import returns null
 * - Invalid schema import returns null
 * - Empty arrays export and reimport cleanly
 */

import { describe, it, expect } from 'vitest';
import { exportToJson, importFromJson, exportProjectsToCsv } from '../import-export';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';

// ---------------------------------------------------------------------------
// Minimal fixture builders
// ---------------------------------------------------------------------------

function makeProject(overrides: Partial<PrismProject> = {}): PrismProject {
  return {
    id: 'proj-1',
    portfolioId: 'portfolio-1',
    name: 'Test Project',
    description: 'A test project',
    stage: 'development',
    gateNumber: 3,
    innovationType: 'adjacent',
    status: 'active',
    trl: 4,
    processVariant: 'full',
    trackType: 'commercial',
    sponsor: 'Jane Sponsor',
    lead: 'John Lead',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    financials: {
      devCost: 600000,
      commercializationCost: 500000,
      validationCost: 700000,
      feasibilityCost: 100000,
      discountRate: 0.05,
      cashFlows: [{ year: 1, amount: 8000000 }],
      probabilityFeasibilitySuccess: 0.8,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.8,
      probabilityCommercialSuccess: 0.6,
      resourcesRemaining: 1000000,
      resourcesRemainingUnit: 'dollars',
      pv: 8000000,
      ecv: 1112500,
      productivityIndex: 1.1125,
    },
    gateDecisions: [],
    tags: ['hardware', 'robotics'],
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-15T00:00:00.000Z',
    ...overrides,
  };
}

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

function makePortfolio(overrides: Partial<Portfolio> = {}): Portfolio {
  return {
    id: 'portfolio-1',
    name: 'Test Portfolio',
    description: 'A test portfolio',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    strategicBuckets: [
      { id: 'bucket-1', name: 'Incremental', targetAllocationPercent: 70, color: '#6B7280' },
    ],
    settings: {
      defaultDiscountRate: 0.05,
      npviLookbackYears: 5,
      psModel: { type: 'lookup' },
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

// ---------------------------------------------------------------------------
// JSON roundtrip
// ---------------------------------------------------------------------------

describe('exportToJson / importFromJson', () => {
  it('roundtrips projects, ideas, and portfolio with identical data', () => {
    const projects = [makeProject()];
    const ideas = [makeIdea()];
    const portfolio = makePortfolio();

    const json = exportToJson(projects, ideas, portfolio);
    const result = importFromJson(json);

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
    const json = exportToJson([], [], null);
    const result = importFromJson(json);

    expect(result).not.toBeNull();
    expect(result!.projects).toHaveLength(0);
    expect(result!.ideas).toHaveLength(0);
    expect(result!.portfolio).toBeNull();
  });

  it('roundtrips with empty arrays and real portfolio', () => {
    const portfolio = makePortfolio();
    const json = exportToJson([], [], portfolio);
    const result = importFromJson(json);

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
    const json = exportToJson(projects, [], null);
    const result = importFromJson(json);

    expect(result!.projects.map((p) => p.name)).toEqual(['Alpha', 'Beta', 'Gamma']);
  });

  it('produces valid JSON string', () => {
    const json = exportToJson([makeProject()], [makeIdea()], makePortfolio());
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it('output envelope contains _type and _version fields', () => {
    const json = exportToJson([], [], null);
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
            totalScore: 62.3,
            ps: 54.1,
            psModel: 'lookup',
          },
          createdAt: '2025-01-10T00:00:00.000Z',
          updatedAt: '2025-01-10T00:00:00.000Z',
        },
      ],
    });
    const json = exportToJson([project], [], null);
    const result = importFromJson(json);

    expect(result!.projects[0]!.prismEvaluations).toHaveLength(1);
    expect(result!.projects[0]!.prismEvaluations[0]!.calculations.totalScore).toBe(62.3);
    expect(result!.projects[0]!.prismEvaluations[0]!.calculations.ps).toBe(54.1);
  });

  it('preserves nested gateDecisions inside projects', () => {
    const project = makeProject({
      gateDecisions: [
        {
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
        },
      ],
    });
    const json = exportToJson([project], [], null);
    const result = importFromJson(json);

    expect(result!.projects[0]!.gateDecisions).toHaveLength(1);
    expect(result!.projects[0]!.gateDecisions[0]!.decision).toBe('go');
    expect(result!.projects[0]!.gateDecisions[0]!.resourcesCommitted).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Malformed / invalid input
// ---------------------------------------------------------------------------

describe('importFromJson — malformed input', () => {
  it('returns null for completely invalid JSON', () => {
    expect(importFromJson('not json at all')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(importFromJson('')).toBeNull();
  });

  it('returns null for valid JSON but wrong schema (missing _type)', () => {
    const badJson = JSON.stringify({ projects: [], ideas: [], portfolio: null });
    expect(importFromJson(badJson)).toBeNull();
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
    expect(importFromJson(badJson)).toBeNull();
  });

  it('returns null when projects array contains an invalid project', () => {
    const json = exportToJson([makeProject()], [], null);
    // Corrupt the JSON by removing a required field
    const parsed = JSON.parse(json);
    delete parsed.projects[0].gateNumber;
    expect(importFromJson(JSON.stringify(parsed))).toBeNull();
  });

  it('returns null for a plain JSON object (not an export envelope)', () => {
    expect(importFromJson(JSON.stringify({ foo: 'bar' }))).toBeNull();
  });

  it('returns null for null JSON literal', () => {
    expect(importFromJson('null')).toBeNull();
  });

  it('returns null for JSON array at root', () => {
    expect(importFromJson('[]')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

describe('exportProjectsToCsv', () => {
  it('returns header row as first line', () => {
    const csv = exportProjectsToCsv([]);
    const firstLine = csv.split('\n')[0];
    expect(firstLine).toContain('id');
    expect(firstLine).toContain('name');
    expect(firstLine).toContain('ecv');
    expect(firstLine).toContain('latestPrismScore');
    expect(firstLine).toContain('latestPs');
    expect(firstLine).toContain('productivityIndex');
  });

  it('returns only the header line for empty array', () => {
    const csv = exportProjectsToCsv([]);
    const lines = csv.split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(1);
  });

  it('produces one data row per project plus header', () => {
    const projects = [makeProject({ id: 'p1' }), makeProject({ id: 'p2' }), makeProject({ id: 'p3' })];
    const lines = exportProjectsToCsv(projects).split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(4); // 1 header + 3 data rows
  });

  it('includes correct project field values in data row', () => {
    const project = makeProject({
      name: 'Robo-Picker',
      stage: 'development',
      gateNumber: 3,
      status: 'active',
      trl: 5,
      lead: 'Bob Cooper',
    });
    const csv = exportProjectsToCsv([project]);
    const dataRow = csv.split('\n')[1];

    expect(dataRow).toContain('proj-1');
    expect(dataRow).toContain('Robo-Picker');
    expect(dataRow).toContain('development');
    expect(dataRow).toContain('3');
    expect(dataRow).toContain('active');
    expect(dataRow).toContain('5');
    expect(dataRow).toContain('Bob Cooper');
  });

  it('includes ECV value from financials', () => {
    const project = makeProject();
    const csv = exportProjectsToCsv([project]);
    expect(csv).toContain('1112500');
  });

  it('includes tags as semicolon-separated values', () => {
    const project = makeProject({ tags: ['hardware', 'robotics', 'automation'] });
    const csv = exportProjectsToCsv([project]);
    expect(csv).toContain('hardware;robotics;automation');
  });

  it('uses empty string when productivityIndex is undefined', () => {
    const project = makeProject({
      financials: {
        ...makeProject().financials,
        productivityIndex: undefined,
      },
    });
    const csv = exportProjectsToCsv([project]);
    const lines = csv.split('\n');
    // Column positions: productivityIndex is index 14 (0-based)
    const headers = lines[0]!.split(',');
    const piIndex = headers.indexOf('productivityIndex');
    expect(piIndex).toBeGreaterThan(-1);
    const dataRow = lines[1]!.split(',');
    expect(dataRow[piIndex]).toBe('');
  });

  it('uses empty string for latestPrismScore and latestPs when no evaluations', () => {
    const project = makeProject({ prismEvaluations: [] });
    const csv = exportProjectsToCsv([project]);
    const headers = csv.split('\n')[0]!.split(',');
    const scoreIdx = headers.indexOf('latestPrismScore');
    const psIdx = headers.indexOf('latestPs');
    const dataRow = csv.split('\n')[1]!.split(',');
    expect(dataRow[scoreIdx]).toBe('');
    expect(dataRow[psIdx]).toBe('');
  });

  it('picks the most recent evaluation when multiple exist', () => {
    const project = makeProject({
      prismEvaluations: [
        {
          id: 'eval-old',
          projectId: 'proj-1',
          name: 'Old Review',
          mode: 'individual',
          raters: [],
          raterScores: [],
          calculations: { mainScores: {}, totalScore: 40.0, ps: 30.0, psModel: 'lookup' },
          createdAt: '2025-01-01T00:00:00.000Z',
          updatedAt: '2025-01-01T00:00:00.000Z',
        },
        {
          id: 'eval-new',
          projectId: 'proj-1',
          name: 'New Review',
          mode: 'individual',
          raters: [],
          raterScores: [],
          calculations: { mainScores: {}, totalScore: 72.5, ps: 66.0, psModel: 'lookup' },
          createdAt: '2025-06-01T00:00:00.000Z',
          updatedAt: '2025-06-01T00:00:00.000Z',
        },
      ],
    });
    const csv = exportProjectsToCsv([project]);
    // Most recent evaluation (72.5 / 66.0) should appear, not the old one (40.0 / 30.0)
    expect(csv).toContain('72.5');
    expect(csv).toContain('66');
    expect(csv).not.toContain('40');
    expect(csv).not.toContain('30');
  });

  it('wraps cell values containing commas in double-quotes', () => {
    const project = makeProject({ name: 'Project, With Comma' });
    const csv = exportProjectsToCsv([project]);
    expect(csv).toContain('"Project, With Comma"');
  });

  it('escapes double-quotes inside cell values', () => {
    const project = makeProject({ name: 'Project "Alpha"' });
    const csv = exportProjectsToCsv([project]);
    expect(csv).toContain('"Project ""Alpha"""');
  });

  it('still quotes a formula-guarded cell that holds a comma', () => {
    const csv = exportProjectsToCsv([makeProject({ name: '-20C impact, cold' })]);
    expect(csv.split('\n')[1]).toContain(`,"'-20C impact, cold",`);
  });

  it('guards cells that start with a tab or carriage return', () => {
    const row = exportProjectsToCsv([makeProject({ name: '\tcmd', lead: '\rcmd' })]).split('\n').slice(1).join('\n');
    expect(row).toContain(",'\tcmd,");
    expect(row).toContain(`,"'\rcmd",`);
  });
});

describe('exportProjectsToCsv commercialization columns', () => {
  const header = () => exportProjectsToCsv([]).split('\n')[0]!.split(',');
  const cells = (project: PrismProject) => {
    const names = header();
    const values = exportProjectsToCsv([project]).split('\n')[1]!.split(',');
    return Object.fromEntries(names.map((n, i) => [n, values[i]]));
  };

  it('keeps the original columns first and appends the new ones', () => {
    expect(header().slice(0, 2)).toEqual(['id', 'name']);
    expect(header().slice(18, 20)).toEqual(['createdAt', 'updatedAt']);
    expect(header().slice(20)).toEqual([
      'mrl',
      'scaleUpStage',
      'endMarkets',
      'sustainability',
      'okrIds',
      'qualificationCustomers',
      'qualificationFurthestStage',
      'trialsLogged',
      'trialsPassed',
      'nextGateDate',
      'targetLaunchDate',
      'actualLaunchDate',
    ]);
  });

  it('writes raw codes, counts and ISO dates', () => {
    const row = cells(
      makeProject({
        mrl: 4,
        scaleUpStage: 'pilot',
        endMarkets: ['packaging', 'healthcare'],
        sustainability: ['recycled-content'],
        okrIds: ['okr-a', 'okr-b'],
        nextGateDate: '2027-03-10',
        targetLaunchDate: '2027-09-15',
        customerQualifications: [
          {
            id: 'q1',
            customer: 'Acme',
            stage: 'lab-trial',
            trials: [
              { id: 't1', date: '2026-10-01', grade: 'A', result: 'pass' },
              { id: 't2', date: '2026-11-01', grade: 'B', result: 'fail' },
            ],
          },
          { id: 'q2', customer: 'Beta', stage: 'plant-trial', trials: [{ id: 't3', date: '2026-11-02', grade: 'A', result: 'pass' }] },
        ],
      }),
    );
    expect(row).toMatchObject({
      mrl: '4',
      scaleUpStage: 'pilot',
      endMarkets: 'packaging;healthcare',
      sustainability: 'recycled-content',
      okrIds: 'okr-a;okr-b',
      qualificationCustomers: '2',
      qualificationFurthestStage: 'plant-trial',
      trialsLogged: '3',
      trialsPassed: '2',
      nextGateDate: '2027-03-10',
      targetLaunchDate: '2027-09-15',
      actualLaunchDate: '',
    });
  });

  it('leaves unset fields empty and counts zero customers as 0', () => {
    expect(cells(makeProject())).toMatchObject({
      mrl: '',
      scaleUpStage: '',
      endMarkets: '',
      okrIds: '',
      qualificationCustomers: '0',
      qualificationFurthestStage: '',
      trialsLogged: '0',
      trialsPassed: '0',
    });
  });
});

describe('exportProjectsToCsv with no ECV (Gate 1)', () => {
  it('writes an empty ECV cell, not "null"', () => {
    const project = makeProject({
      gateNumber: 1,
      financials: { ...makeProject().financials, ecv: null, productivityIndex: undefined },
    });
    const csv = exportProjectsToCsv([project]);
    expect(csv).not.toContain('null');
  });
});
