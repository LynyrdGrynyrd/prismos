/**
 * Unit tests for composition/data/import-export.ts
 *
 * Coverage targets:
 * - JSON roundtrip: export → import → identical payload
 * - Malformed JSON import returns null
 * - Invalid schema import returns null
 * - Empty arrays export and reimport cleanly
 */

import { describe, it, expect } from 'vitest';
import { exportToJson, importFromJson } from '../import-export';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';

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
